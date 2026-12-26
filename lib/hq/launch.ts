import { HQ_REPO, HQ_TIME_ZONE, agentInfo, isAgentId, type AgentId } from "@/lib/hq/agents";
import { getJson, getText, parseBacklog } from "@/lib/hq/data";

/**
 * How far the first paid version is from done, measured from the repository itself:
 * - each learning path: its launch modules (marked `"launch": true` in its curriculum JSON), each counted three times:
 *   once when its lesson file is on main, once when that file embeds a diagram, and once when its project
 *   simulation is built (the project's `"status"` is `"available"`);
 * - website work and security: ticked items in their backlog sections;
 * - the owner's launch work (decisions, payments, accounts, legal): ticked items in the backlog's "Owner launch work" section;
 * - in each path, while docs/agents/content-sprint.md exists: each of its sprint items (a lesson or a diagram, with an id
 *   such as "W-M24") counts once, done when a merged pull request has its id in the title.
 * A new curriculum file, a new launch flag or a new backlog section shows up here on the next load.
 */

const API = `https://api.github.com/repos/${HQ_REPO}`;
const RAW = `https://raw.githubusercontent.com/${HQ_REPO}/main`;
const DAY = 86_400_000;

/** Who writes each path's lessons. A path not listed here has no curriculum developer yet. */
const PATH_WRITERS: Record<string, AgentId> = {
  "windows-administration": "lesson-writer",
  "network-engineering": "lesson-writer",
  "linux-administration": "lesson-writer",
  cybersecurity: "lesson-writer",
  "cloud-administration": "lesson-writer",
};

/** Who builds each path's project simulations. */
const PATH_SIMS: Record<string, AgentId> = {
  "windows-administration": "sim-engineer",
  "network-engineering": "sim-engineer",
  "linux-administration": "sim-engineer",
  cybersecurity: "sim-engineer",
  "cloud-administration": "sim-engineer",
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

/** When the owner's launch tasks are done: forecast from their pace, and no later than the release date. */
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

/**
 * When the site launches: once everything is done (the owner's launch tasks, the agents' launch work and the
 * content sprint), and never later than the release date.
 */
export type LaunchDate = {
  at: number;
  /** "forecast": the latest of the forecasts below; "release": something cannot be forecast, or would finish late; "ready": all done. */
  basis: "forecast" | "release" | "ready";
  /** What finishes last and so sets the date, or what has no forecast. */
  setBy: string[];
  /** Each part and when it is forecast to finish (null when there is nothing to measure it by). */
  parts: { title: string; at: number | null; left: number }[];
};

export type LaunchProgress = {
  fetchedAt: number;
  release: Milestone | null;
  launch: LaunchForecast | null;
  /** The launch date the countdown counts down to. */
  launchDate: LaunchDate | null;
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

/** One item of the content sprint: a lesson item ("W-M24") or a diagram item ("W-D05"). */
export type SprintItem = { id: string; kind: "lesson" | "diagram"; text: string; agent: AgentId | null };
export type SprintPath = { title: string; agents: AgentId[]; items: SprintItem[] };
export type Sprint = { start: number | null; end: number | null; paths: SprintPath[] };

const LONG_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** A time written like "Sunday 20 December 2026, 11:59 PM", in the HQ's time zone. */
function parseLongTime(match: RegExpExecArray | null) {
  if (!match || !LONG_MONTHS.includes(match[2])) return null;
  const hour = (Number(match[4]) % 12) + (match[6] === "PM" ? 12 : 0);
  return zonedMidnight(Number(match[3]), LONG_MONTHS.indexOf(match[2]), Number(match[1])) + hour * 3_600_000 + Number(match[5]) * 60_000;
}

const LONG_TIME = String.raw`[A-Z][a-z]+\s+(\d{1,2})\s+([A-Z][a-z]+)\s+(\d{4}),\s*(\d{1,2}):(\d{2})\s*(AM|PM)`;

/** The content sprint's work list: when it started and ends, and its items by path, each under the agent it is assigned to. */
export function parseSprint(text: string): Sprint {
  const end = parseLongTime(new RegExp(String.raw`by \*\*${LONG_TIME}`).exec(text));
  const start = parseLongTime(new RegExp(String.raw`Started:\s*${LONG_TIME}`).exec(text));
  const paths: SprintPath[] = [];
  let agent: AgentId | null = null;
  for (const line of text.split(/\r?\n/)) {
    const path = /^##\s+(.+?)\s*$/.exec(line);
    if (path) {
      paths.push({ title: path[1], agents: [], items: [] });
      agent = null;
      continue;
    }
    const current = paths[paths.length - 1];
    if (!current) continue;
    const heading = /^###\s+`([a-z-]+)`/.exec(line);
    if (heading) {
      agent = isAgentId(heading[1]) ? heading[1] : null;
      if (agent && !current.agents.includes(agent)) current.agents.push(agent);
      continue;
    }
    const item = /^\s*-\s+\*\*([A-Z]-([MD])\d+)\*\*\s+(.+)$/.exec(line);
    if (item) current.items.push({ id: item[1], kind: item[2] === "M" ? "lesson" : "diagram", text: item[3].trim(), agent });
  }
  return { start, end, paths: paths.filter((path) => path.items.length) };
}

/** The sprint ids (such as "W-M24") named in a pull request title. */
export const sprintIds = (title: string) => [...title.matchAll(/\b([A-Z]-[MD]\d+)\b/g)].map((match) => match[1]);

/**
 * The launch date: the latest of each part's forecast, never later than the release date. A part with work left and
 * no forecast means the date cannot be forecast, so it is the release date.
 */
export function combineLaunch(parts: LaunchDate["parts"], releaseAt: number | null, now: number): LaunchDate | null {
  const open = parts.filter((part) => part.left > 0);
  if (!open.length) return { at: now, basis: "ready", setBy: [], parts };
  const unknown = open.filter((part) => part.at === null);
  if (unknown.length) return releaseAt === null ? null : { at: releaseAt, basis: "release", setBy: unknown.map((part) => part.title), parts };
  const last = Math.max(...open.map((part) => part.at!));
  const setBy = open.filter((part) => part.at === last).map((part) => part.title);
  if (releaseAt !== null && last > releaseAt) return { at: releaseAt, basis: "release", setBy, parts };
  return { at: last, basis: "forecast", setBy, parts };
}

type Module = { number: number; title: string; launch?: boolean; project?: { status?: string } };
type Curriculum = { domain?: { slug?: string; title?: string }; phases?: { number: number; title: string; modules?: Module[] }[] };
type Tree = { tree: { path: string; type: string }[] };
type Pull = { title: string; merged_at?: string | null };
type Search = { total_count: number; items: { title: string; created_at: string; pull_request?: { merged_at?: string | null } }[] };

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
  const [tree, backlogText, page1, page2, sprintText] = await Promise.all([
    getJson<Tree>(`${API}/git/trees/main?recursive=1`).catch(fail),
    getText(`${RAW}/docs/agents/backlog.md`),
    getJson<Pull[]>(`${API}/pulls?state=closed&sort=updated&direction=desc&per_page=100&page=1`).catch(fail),
    getJson<Pull[]>(`${API}/pulls?state=closed&sort=updated&direction=desc&per_page=100&page=2`).catch(fail),
    getText(`${RAW}/docs/agents/content-sprint.md`),
  ]);
  if (!backlogText) errors.push("Could not read the backlog from GitHub");
  const backlog = backlogText ? parseBacklog(backlogText) : {};
  const { release, milestones } = backlogText ? parseLaunchDates(backlogText) : { release: null, milestones: [] };
  const sprint = sprintText ? parseSprint(sprintText) : null;
  if (sprint?.end && !milestones.some((milestone) => milestone.at === sprint.end)) {
    milestones.push({ at: sprint.end, text: "Content sprint ends: every new lesson and diagram merged" });
    milestones.sort((a, b) => a.at - b.at);
  }

  // Sprint items done: merged pull requests with a sprint id in the title. The search API has its own rate limit.
  const sprintMerges = new Map<string, number>();
  /** Items whose pull request was opened during the sprint: older work given a sprint id does not count toward the pace. */
  const sprintNew = new Set<string>();
  if (sprint) {
    const query = encodeURIComponent(`repo:${HQ_REPO} is:pr is:merged merged:>=2026-12-17`);
    for (let page = 1; page <= 10; page++) {
      const result = await getJson<Search>(`${API.replace(/\/repos\/.*$/, "")}/search/issues?q=${query}&sort=updated&order=desc&per_page=100&page=${page}`).catch(fail);
      if (!result) break;
      for (const item of result.items) {
        const at = item.pull_request?.merged_at ? Date.parse(item.pull_request.merged_at) : null;
        if (!at) continue;
        const fresh = sprint.start !== null && Date.parse(item.created_at) >= sprint.start;
        for (const id of sprintIds(item.title)) {
          if (!sprintMerges.has(id) || at < sprintMerges.get(id)!) sprintMerges.set(id, at);
          if (fresh) sprintNew.add(id);
        }
      }
      if (page * 100 >= result.total_count || result.items.length < 100) break;
    }
  }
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
  const securityPace = paceOf("site-health");

  const websiteParts = Object.entries(backlog)
    .filter(([name, items]) => items.length && !NOT_WEBSITE.has(name) && !isSimulatorSection(name) && !/writer$/i.test(name))
    .map(([name, items]) => ({ title: name === "Web engineer" ? "Features" : name, ...count(items) }));
  const website = websiteParts.reduce((sum, part) => ({ done: sum.done + part.done, total: sum.total + part.total }), { done: 0, total: 0 });
  const webPace = paceOf("product-engineer");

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

  // The content sprint, one area per path. The pace is the whole sprint's (items opened and merged during the sprint, over
  // the last day or since it started, at least six hours), and every path finishes together: agents who finish their own
  // items help on any path.
  const sprintItems = (sprint?.paths ?? []).flatMap((path) => path.items);
  const sprintLeft = sprintItems.filter((item) => !sprintMerges.has(item.id)).length;
  const sprintWindowStart = Math.min(Math.max(now - DAY, sprint?.start ?? now), now - DAY / 4);
  const sprintRecent = sprintItems.filter((item) => sprintNew.has(item.id) && sprintMerges.get(item.id)! >= sprintWindowStart).length;
  const sprintPace = sprintRecent / ((now - sprintWindowStart) / DAY) || null;
  // Each path's sprint items join that path's row: its total, its parts, and its estimate (the later of the launch work's
  // and the sprint items' finish).
  const learningAreas: LaunchArea[] = pathAreas.map((area) => {
    const path = sprint?.paths.find((candidate) => candidate.title.toLowerCase() === area.title.toLowerCase());
    if (!path) return area;
    const done = path.items.filter((item) => sprintMerges.has(item.id)).length;
    const left = path.items.length - done;
    const sprintPathPace = sprintPace && sprintLeft ? (sprintPace * left) / sprintLeft : null;
    const sprintEta = etaOf(left, sprintPathPace);
    const launchLeft = area.total - area.done;
    const eta = launchLeft > 0 && !area.eta ? null : left > 0 && !sprintEta ? null : Math.max(area.eta ?? now, sprintEta ?? now);
    const kinds = (["lesson", "diagram"] as const).map((kind) => {
      const items = path.items.filter((item) => item.kind === kind);
      return { title: kind === "lesson" ? "New lessons added in the curriculum review" : "New diagrams added in the curriculum review", done: items.filter((item) => sprintMerges.has(item.id)).length, total: items.length };
    });
    const names = path.agents.map((agent) => agentInfo(agent).first).join(", ");
    return {
      ...area,
      done: area.done + done,
      total: area.total + path.items.length,
      pace: (area.pace ?? 0) + (sprintPathPace ?? 0) || null,
      eta,
      note:
        (area.note ?? "") +
        ` Also counted: the ${path.items.length} new lessons and diagrams from the curriculum review (docs/agents/content-sprint.md), each done when a merged pull request has its id in the title. During the content sprint they are written by ${names || "nobody"}, and agents who finish their own items help on any path; their estimate uses the whole sprint's pace.`,
      parts: [...(area.parts ?? []), ...kinds.filter((kind) => kind.total)],
    };
  });

  const allAreas: LaunchArea[] = [
    ...learningAreas,
    { key: "website", group: "Website and features", title: "Website and features", unit: "tasks", owner: "product-engineer", deadline: finalChecks, ...website, pace: webPace, eta: etaOf(website.total - website.done, webPace), parts: websiteParts },
    { key: "security", group: "Security", title: "Security reviews and fixes", unit: "tasks", owner: "site-health", deadline: finalChecks, ...security, pace: securityPace, eta: etaOf(security.total - security.done, securityPace) },
    ...agentAreas,
    ...ownerAreas,
  ];
  const areas = allAreas.filter((area) => area.total > 0);

  const launch = forecastLaunch(ownerGroups, release?.at ?? null, now);
  const left = (list: LaunchArea[]) => list.reduce((sum, area) => sum + Math.max(0, area.total - area.done), 0);
  const latest = (list: LaunchArea[]) => {
    const open = list.filter((area) => area.total > area.done);
    return open.some((area) => !area.eta) ? null : Math.max(now, ...open.map((area) => area.eta!));
  };
  const agentWork = areas.filter((area) => area.owner !== "owner");
  const ownerLeft = launch ? launch.total - launch.done : 0;
  const launchDate = combineLaunch(
    [
      { title: "Your launch tasks", at: launch && launch.basis !== "deadline" && !launch.late ? launch.at : null, left: ownerLeft },
      { title: "The agents' work", at: latest(agentWork), left: left(agentWork) },
    ],
    release?.at ?? null,
    now,
  );

  return {
    fetchedAt: now,
    release,
    launch,
    launchDate,
    milestones,
    areas,
    done: areas.reduce((sum, area) => sum + area.done, 0),
    total: areas.reduce((sum, area) => sum + area.total, 0),
    paceDays,
    errors: [...new Set(errors)],
  };
}
