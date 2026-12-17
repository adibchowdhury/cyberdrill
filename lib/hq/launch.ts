import { HQ_REPO, HQ_TIME_ZONE, agentInfo, isAgentId, type AgentId } from "@/lib/hq/agents";
import { getJson, getText, parseBacklog } from "@/lib/hq/data";

/**
 * How far the first paid version is from done, measured from the repository itself:
 * - each learning path: its launch modules (marked `"launch": true` in its curriculum JSON), each counted three times:
 *   once when its lesson file is on main, once when that file embeds a diagram, and once when its project
 *   simulation is built (the project's `"status"` is `"available"`);
 * - website work and security: ticked items in their backlog sections;
 * - the owner's launch work (decisions, payments, accounts, legal): ticked items in the backlog's "Owner launch work" section.
 * A new curriculum file, a new launch flag or a new backlog section shows up here on the next load.
 */

const API = `https://api.github.com/repos/${HQ_REPO}`;
const RAW = `https://raw.githubusercontent.com/${HQ_REPO}/main`;
const DAY = 86_400_000;

/** Who writes each path's lessons. A path not listed here has no curriculum developer yet. */
const PATH_WRITERS: Record<string, AgentId> = {
  "windows-administration": "lesson-writer",
  "network-engineering": "network-writer",
  "linux-administration": "linux-writer",
  cybersecurity: "cyber-writer",
  "cloud-administration": "cloud-writer",
};

/** Who builds each path's project simulations. */
const PATH_SIMS: Record<string, AgentId> = {
  "windows-administration": "sim-engineer",
  "network-engineering": "network-sim",
  "linux-administration": "linux-sim",
  cybersecurity: "cyber-sim",
  "cloud-administration": "cloud-sim",
};

/** Backlog sections that are not website work: they are counted elsewhere or are ongoing upkeep, not launch work. */
const NOT_WEBSITE = new Set(["Launch", "Owner launch work", "Ideas", "Simulator", "Security", "Visuals", "Content editing", "Site health", "Maintenance"]);
const OWNER_SECTION = "Owner launch work";
/** Backlog sections for simulators ("Simulator", "Network simulator", ...): counted in each path, from the curriculum. */
const isSimulatorSection = (name: string) => /simulator$/i.test(name);

export type Milestone = { at: number; text: string };

export type LaunchArea = {
  key: string;
  group: "Learning paths" | "Website and features" | "Security" | "Your launch work";
  title: string;
  done: number;
  total: number;
  unit: string;
  /** Who does the remaining work: an agent, the owner, or nobody yet. */
  owner: AgentId | "owner" | null;
  deadline: Milestone | null;
  /** Finished items a day over the pace window; null when there is no one to measure. */
  pace: number | null;
  /** The pace is the team's average, because nobody works on this yet. */
  paceAssumed?: boolean;
  /** When the remaining work is done at that pace. */
  eta: number | null;
  /** The size is a guess, because the curriculum is not designed yet. */
  estimated?: boolean;
  note?: string;
  parts?: { title: string; done: number; total: number; items?: { text: string; done: boolean }[] }[];
};

/** When the site launches: as soon as the owner's launch tasks are done, and no later than the release date. */
export type LaunchForecast = {
  at: number;
  /** "pace": forecast from dated, finished tasks; "deadline": too few to measure, so the release date; "ready": all done. */
  basis: "pace" | "deadline" | "ready";
  done: number;
  total: number;
  /** Tasks finished a day over the measured window, when basis is "pace". */
  perDay: number | null;
  /** The pace finishes after the release date, so the release date is shown. */
  late: boolean;
};

export type LaunchProgress = {
  fetchedAt: number;
  release: Milestone | null;
  launch: LaunchForecast | null;
  milestones: Milestone[];
  areas: LaunchArea[];
  done: number;
  total: number;
  /** How many days of merged pull requests the pace is measured over. */
  paceDays: number;
  errors: string[];
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Midnight at the start of a calendar day in the HQ's time zone, as a timestamp. */
export function zonedMidnight(year: number, month: number, day: number) {
  const guess = Date.UTC(year, month, day);
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: HQ_TIME_ZONE, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(guess));
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  const shown = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  return guess - (shown - guess);
}

/** The release date and milestone table from the backlog's Launch section. */
export function parseLaunchDates(backlogText: string): { release: Milestone | null; milestones: Milestone[] } {
  const section = /^## Launch\s*$([\s\S]*?)(?=^## )/m.exec(backlogText)?.[1] ?? "";
  const releaseMatch = /Release date:\s*(?:[A-Za-z]+,\s*)?([A-Z][a-z]+)\s+(\d{1,2}),\s*(\d{4})/.exec(section);
  if (!releaseMatch) return { release: null, milestones: [] };
  const releaseMonth = MONTHS.indexOf(releaseMatch[1].slice(0, 3));
  const releaseYear = Number(releaseMatch[3]);
  const releaseAt = zonedMidnight(releaseYear, releaseMonth, Number(releaseMatch[2]));
  const milestones: Milestone[] = [];
  for (const line of section.split(/\r?\n/)) {
    const row = /^\|\s*(?:[A-Z][a-z]{2}\s+)?([A-Z][a-z]{2})[a-z]*\s+(\d{1,2})\s*\|\s*(.+?)\s*\|\s*$/.exec(line);
    if (!row) continue;
    const month = MONTHS.indexOf(row[1]);
    if (month < 0) continue;
    // The table leaves out the year: a month far after the release's belongs to the year before.
    const year = month - releaseMonth > 6 ? releaseYear - 1 : releaseYear;
    milestones.push({ at: zonedMidnight(year, month, Number(row[2])), text: row[3].replace(/\*\*/g, "").trim() });
  }
  milestones.sort((a, b) => a.at - b.at);
  const release = milestones.find((milestone) => milestone.at === releaseAt) ?? { at: releaseAt, text: "Public release" };
  if (!milestones.includes(release)) milestones.push(release);
  return { release, milestones };
}

/** A launch task; `agent` is set when the item is tagged with an agent id, like "[accounts-ux]", and is that agent's work. */
export type OwnerItem = { text: string; done: boolean; doneAt: number | null; agent: AgentId | null };
export type OwnerGroup = { title: string; due: number | null; items: OwnerItem[] };

/** The owner's launch work: the "Owner launch work" section, in groups headed by bold lines such as "**Accounts (by Fri Jan 15)**". */
export function parseOwnerWork(backlogText: string, releaseAt: number | null): OwnerGroup[] {
  const section = new RegExp(`^## ${OWNER_SECTION}\\s*$([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "m").exec(backlogText)?.[1] ?? "";
  const releaseDate = releaseAt === null ? null : new Date(releaseAt);
  const groups: OwnerGroup[] = [];
  for (const line of section.split(/\r?\n/)) {
    const heading = /^\*\*(.+?)\*\*\s*$/.exec(line.trim());
    if (heading) {
      const by = /\(by\s+(?:[A-Z][a-z]{2}\s+)?([A-Z][a-z]{2})[a-z]*\s+(\d{1,2})\)/.exec(heading[1]);
      let due: number | null = null;
      if (by && releaseDate) {
        const month = MONTHS.indexOf(by[1]);
        const releaseMonth = releaseDate.getUTCMonth();
        const year = month - releaseMonth > 6 ? releaseDate.getUTCFullYear() - 1 : releaseDate.getUTCFullYear();
        if (month >= 0) due = zonedMidnight(year, month, Number(by[2]));
      }
      groups.push({ title: heading[1].replace(/\s*\(by[^)]*\)\s*$/, "").trim(), due, items: [] });
      continue;
    }
    const item = /^\s*-\s+\[( |x|X)\]\s+(.+)$/.exec(line);
    if (!item) continue;
    if (!groups.length) groups.push({ title: "Launch tasks", due: null, items: [] });
    const done = item[1] !== " ";
    const date = /\((?:done|decided) (\d{4})-(\d{2})-(\d{2})\)/.exec(item[2]);
    const doneAt = done && date ? zonedMidnight(Number(date[1]), Number(date[2]) - 1, Number(date[3])) : null;
    const tag = /^\[([a-z-]+)\]\s*/.exec(item[2]);
    const agent = tag && isAgentId(tag[1]) ? tag[1] : null;
    groups[groups.length - 1].items.push({ text: (agent ? item[2].slice(tag![0].length) : item[2]).trim(), done, doneAt, agent });
  }
  return groups.filter((group) => group.items.length);
}

const FORECAST_WINDOW_DAYS = 7;

/**
 * Forecasts launch from the owner's launch tasks: the tasks left, at the pace
 * of dated tasks finished over the last week (or since the first one, if longer
 * ago). Never later than the release date.
 */
export function forecastLaunch(groups: OwnerGroup[], releaseAt: number | null, now: number): LaunchForecast | null {
  const items = groups.flatMap((group) => group.items);
  if (!items.length) return releaseAt === null ? null : { at: releaseAt, basis: "deadline", done: 0, total: 0, perDay: null, late: false };
  const done = items.filter((item) => item.done).length;
  const total = items.length;
  if (done === total) return { at: now, basis: "ready", done, total, perDay: null, late: false };
  const dated = items.map((item) => item.doneAt).filter((at): at is number => at !== null && at <= now);
  const fallback = releaseAt === null ? null : { at: releaseAt, basis: "deadline" as const, done, total, perDay: null, late: false };
  if (dated.length < 2) return fallback;
  const windowDays = Math.max(FORECAST_WINDOW_DAYS, (now - Math.min(...dated)) / DAY);
  const recent = dated.filter((at) => at >= now - windowDays * DAY).length;
  const perDay = recent / windowDays;
  if (!perDay) return fallback;
  const at = now + ((total - done) / perDay) * DAY;
  if (releaseAt !== null && at > releaseAt) return { at: releaseAt, basis: "pace", done, total, perDay, late: true };
  return { at, basis: "pace", done, total, perDay, late: false };
}

type Module = { number: number; title: string; launch?: boolean; project?: { status?: string } };
type Curriculum = { domain?: { slug?: string; title?: string }; phases?: { number: number; title: string; modules?: Module[] }[] };
type Tree = { tree: { path: string; type: string }[] };
type Pull = { title: string; merged_at?: string | null };

type Merge = { author: AgentId; title: string; at: number };

/** A sim engineer's pull request for a project simulation (not upkeep such as rebases or docs). */
const isSimWork = (title: string) => /\bmodule \d+|project|simulat/i.test(title);

/** A curriculum developer's pull request for a module's lesson or its diagram (not the curriculum design). */
const isPathWork = (title: string) => /\bmodule \d+/i.test(title) && !/curriculum|design/i.test(title);

export async function loadLaunchProgress(): Promise<LaunchProgress> {
  const errors: string[] = [];
  const now = Date.now();
  const fail = (error: Error) => {
    errors.push(error.message);
    return null;
  };
  const [tree, backlogText, page1, page2] = await Promise.all([
    getJson<Tree>(`${API}/git/trees/main?recursive=1`).catch(fail),
    getText(`${RAW}/docs/agents/backlog.md`),
    getJson<Pull[]>(`${API}/pulls?state=closed&sort=updated&direction=desc&per_page=100&page=1`).catch(fail),
    getJson<Pull[]>(`${API}/pulls?state=closed&sort=updated&direction=desc&per_page=100&page=2`).catch(fail),
  ]);
  if (!backlogText) errors.push("Could not read the backlog from GitHub");
  const backlog = backlogText ? parseBacklog(backlogText) : {};
  const { release, milestones } = backlogText ? parseLaunchDates(backlogText) : { release: null, milestones: [] };
  const milestoneLike = (pattern: RegExp) => milestones.find((milestone) => pattern.test(milestone.text)) ?? release;
  const freeze = milestoneLike(/content freeze/i);
  const finalChecks = milestoneLike(/subscriptions|final checks/i);

  // Pace: agent pull requests merged over the last three days (or since the first one, if that is sooner).
  const merges: Merge[] = [...(page1 ?? []), ...(page2 ?? [])].flatMap((pull) => {
    const author = /^\[([a-z-]+)\]/.exec(pull.title.trim())?.[1];
    return author && isAgentId(author) && pull.merged_at ? [{ author, title: pull.title, at: Date.parse(pull.merged_at) }] : [];
  });
  const earliest = merges.length ? Math.min(...merges.map((merge) => merge.at)) : now;
  const paceStart = Math.min(Math.max(now - 3 * DAY, earliest), now - DAY / 4);
  const paceDays = (now - paceStart) / DAY;
  const paceOf = (agent: AgentId, counts: (title: string) => boolean = () => true) =>
    merges.filter((merge) => merge.author === agent && merge.at >= paceStart && counts(merge.title)).length / paceDays;
  const etaOf = (remaining: number, pace: number | null) => (remaining <= 0 ? now : pace && pace > 0 ? now + (remaining / pace) * DAY : null);

  // Learning paths, from every curriculum file on main.
  const files = (tree?.tree ?? []).filter((item) => item.type === "blob").map((item) => item.path);
  const curriculumPaths = files.filter((path) => /^lib\/path\/curricula\/[a-z0-9-]+\.json$/.test(path) && !path.endsWith("/interview-academy.json")).sort();
  const curricula = await Promise.all(
    curriculumPaths.map(async (path) => {
      const text = await getText(`${RAW}/${path}`);
      try {
        return text ? (JSON.parse(text) as Curriculum) : null;
      } catch {
        errors.push(`${path} is not valid JSON`);
        return null;
      }
    }),
  );
  const lessonFiles = new Set(files.filter((path) => path.startsWith("content/lessons/") && path.endsWith(".md")));
  const lessonFile = (slug: string, number: number) => {
    const prefix = `content/lessons/${slug}/${String(number).padStart(2, "0")}-`;
    for (const path of lessonFiles) if (path.startsWith(prefix)) return path;
    return null;
  };

  const writerPaces = Object.values(PATH_WRITERS).map((agent) => paceOf(agent, isPathWork));
  const averageWriterPace = writerPaces.length ? writerPaces.reduce((sum, pace) => sum + pace, 0) / writerPaces.length : 0;
  const simPaces = Object.values(PATH_SIMS).map((agent) => paceOf(agent, isSimWork));
  const averageSimPace = simPaces.length ? simPaces.reduce((sum, pace) => sum + pace, 0) / simPaces.length : 0;

  const designed = curricula.map((curriculum, index) => ({ curriculum, path: curriculumPaths[index] }));
  const phaseOneSizes = designed.map(({ curriculum }) => curriculum?.phases?.[0]?.modules?.length ?? 0).filter((size) => size > 0);
  const typicalPhaseOne = phaseOneSizes.length ? Math.round(phaseOneSizes.reduce((sum, size) => sum + size, 0) / phaseOneSizes.length) : 8;

  const pathAreas: LaunchArea[] = await Promise.all(designed.map(async ({ curriculum, path }) => {
    const slug = curriculum?.domain?.slug ?? path.replace(/^.*\/(.+)\.json$/, "$1");
    const title = curriculum?.domain?.title ?? slug;
    const modules = (curriculum?.phases ?? []).flatMap((phase) => phase.modules ?? []);
    const writer = PATH_WRITERS[slug] ?? null;
    const simEngineer = PATH_SIMS[slug] ?? null;
    // Lessons and simulations are built side by side, so the path's pace is both agents' together.
    const writerPace = writer ? paceOf(writer, isPathWork) : averageWriterPace;
    const simPace = simEngineer ? paceOf(simEngineer, isSimWork) : averageSimPace;
    const pace = writerPace + simPace || null;
    const builders = [writer, simEngineer].filter((agent): agent is AgentId => agent !== null).map((agent) => `${agentInfo(agent).first} (${agentInfo(agent).name.toLowerCase()})`);
    const who = builders.length ? ` Built by ${builders.join(" and ")}.` : "";
    const base = { key: `path-${slug}`, group: "Learning paths" as const, title, unit: "tasks", owner: writer, deadline: freeze, paceAssumed: !writer };
    if (!modules.length) {
      // Not designed yet: assume a phase 1 the size of the other paths' (each module written, illustrated and simulated), plus the design itself.
      const total = typicalPhaseOne * 3 + 1;
      return { ...base, done: 0, total, pace, eta: etaOf(total, pace), estimated: true, note: `Curriculum not designed yet; size guessed from the other paths: the design, then a phase 1 of about ${typicalPhaseOne} modules, each written, given a diagram and a project simulation.` };
    }
    const marked = modules.some((module) => typeof module.launch === "boolean");
    const scope = marked ? modules.filter((module) => module.launch === true) : (curriculum?.phases?.[0]?.modules ?? []);
    const files = scope.map((module) => lessonFile(slug, module.number));
    const texts = await Promise.all(files.map((file) => (file ? getText(`${RAW}/${file}`) : Promise.resolve(null))));
    const written = files.filter(Boolean).length;
    const illustrated = texts.filter((text) => text && /\{\{visual:[a-z0-9-]+\}\}/.test(text)).length;
    const simulated = scope.filter((module) => module.project?.status === "available").length;
    const missing = scope.filter((_, index) => files[index] && !(texts[index] && /\{\{visual:/.test(texts[index]!))).map((module) => module.number);
    const numbers = scope.map((module) => module.number);
    const range = numbers.length ? `modules ${Math.min(...numbers)} to ${Math.max(...numbers)}` : "no modules";
    const done = written + illustrated + simulated;
    const total = scope.length * 3;
    return {
      ...base,
      done,
      total,
      pace,
      eta: etaOf(total - done, pace),
      note:
        (marked ? `Launch scope: ${range} (marked in the curriculum).` : `Launch scope: phase 1, ${range} (no modules marked for launch yet).`) +
        " Each module counts three times: its lessons written, at least one diagram in them, and its project simulation built." +
        (missing.length ? ` Written but no diagram yet: module${missing.length === 1 ? "" : "s"} ${missing.join(", ")}.` : "") +
        who,
      parts: [
        { title: "Lessons written", done: written, total: scope.length },
        { title: "Diagrams (one or more per module)", done: illustrated, total: scope.length },
        { title: "Project simulations", done: simulated, total: scope.length },
      ],
    };
  }));

  const section = (name: string) => backlog[name] ?? [];
  const count = (items: { done: boolean }[]) => ({ done: items.filter((item) => item.done).length, total: items.length });

  const security = count(section("Security"));
  const securityPace = paceOf("security");

  const websiteParts = Object.entries(backlog)
    .filter(([name, items]) => items.length && !NOT_WEBSITE.has(name) && !isSimulatorSection(name) && !/writer$/i.test(name))
    .map(([name, items]) => ({ title: name === "Web engineer" ? "Features" : name, ...count(items) }));
  const website = websiteParts.reduce((sum, part) => ({ done: sum.done + part.done, total: sum.total + part.total }), { done: 0, total: 0 });
  const webPace = paceOf("web-engineer");

  const launchGroups = backlogText ? parseOwnerWork(backlogText, release?.at ?? null) : [];
  // Untagged items are the owner's manual setup; tagged ones are the agents' and count under their name.
  const ownerGroups = launchGroups.map((group) => ({ ...group, items: group.items.filter((item) => !item.agent) })).filter((group) => group.items.length);
  const agentItems = launchGroups.flatMap((group) => group.items.filter((item) => item.agent).map((item) => ({ ...item, due: group.due })));
  const agentAreas: LaunchArea[] = [...new Set(agentItems.map((item) => item.agent!))].map((agent) => {
    const items = agentItems.filter((item) => item.agent === agent);
    const tally = count(items);
    const due = Math.min(...items.map((item) => item.due ?? Infinity));
    const pace = paceOf(agent);
    return {
      key: `launch-${agent}`,
      group: "Website and features" as const,
      title: `${agentInfo(agent).name} launch work`,
      unit: "tasks",
      owner: agent,
      deadline: Number.isFinite(due) ? (milestones.find((milestone) => milestone.at === due) ?? { at: due, text: "Launch work" }) : finalChecks,
      ...tally,
      pace,
      eta: etaOf(tally.total - tally.done, pace),
      parts: items.map((item) => ({ title: item.text, done: item.done ? 1 : 0, total: 1 })),
    };
  });
  const ownerAreas: LaunchArea[] = ownerGroups.map((group) => {
    const tally = count(group.items);
    const deadline = group.due ? (milestones.find((milestone) => milestone.at === group.due) ?? { at: group.due, text: group.title }) : finalChecks;
    return {
      key: `owner-${group.title}`,
      group: "Your launch work" as const,
      title: group.title,
      unit: "tasks",
      owner: "owner" as const,
      deadline,
      ...tally,
      pace: null,
      eta: tally.done === tally.total ? now : null,
      parts: group.items.map((item) => ({ title: item.text, done: item.done ? 1 : 0, total: 1 })),
    };
  });

  const allAreas: LaunchArea[] = [
    ...pathAreas,
    { key: "website", group: "Website and features", title: "Website and features", unit: "tasks", owner: "web-engineer", deadline: finalChecks, ...website, pace: webPace, eta: etaOf(website.total - website.done, webPace), parts: websiteParts },
    { key: "security", group: "Security", title: "Security reviews and fixes", unit: "tasks", owner: "security", deadline: finalChecks, ...security, pace: securityPace, eta: etaOf(security.total - security.done, securityPace) },
    ...agentAreas,
    ...ownerAreas,
  ];
  const areas = allAreas.filter((area) => area.total > 0);

  return {
    fetchedAt: now,
    release,
    launch: forecastLaunch(ownerGroups, release?.at ?? null, now),
    milestones,
    areas,
    done: areas.reduce((sum, area) => sum + area.done, 0),
    total: areas.reduce((sum, area) => sum + area.total, 0),
    paceDays,
    errors: [...new Set(errors)],
  };
}
