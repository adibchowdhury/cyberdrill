import { HQ_REPO, HQ_TIME_ZONE, isAgentId, type AgentId } from "@/lib/hq/agents";
import { getJson, getText, parseBacklog, type Backlog } from "@/lib/hq/data";

/**
 * How far the first paid version is from done, measured from the repository itself:
 * - each learning path: its launch modules (marked `"launch": true` in its curriculum JSON) that have a lesson file on main;
 * - simulations, website work and security: ticked items in their backlog sections;
 * - the owner's launch tasks: ticked items under "Only the owner" in the backlog's Launch section.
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

/** Backlog sections that are not website work: they are counted elsewhere or are ongoing upkeep, not launch work. */
const NOT_WEBSITE = new Set(["Launch", "Ideas", "Simulator", "Security", "Content editing", "Site health", "Maintenance"]);

export type Milestone = { at: number; text: string };

export type LaunchArea = {
  key: string;
  group: "Learning paths" | "Simulations" | "Website and features" | "Security" | "Business setup";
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
  parts?: { title: string; done: number; total: number }[];
};

export type LaunchProgress = {
  fetchedAt: number;
  release: Milestone | null;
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

/** The owner's own launch tasks: the checklist under "Only the owner" in the Launch section. */
function ownerTasks(backlog: Backlog) {
  return backlog.Launch ?? [];
}

type Module = { number: number; title: string; launch?: boolean };
type Curriculum = { domain?: { slug?: string; title?: string }; phases?: { number: number; title: string; modules?: Module[] }[] };
type Tree = { tree: { path: string; type: string }[] };
type Pull = { title: string; merged_at?: string | null };

type Merge = { author: AgentId; title: string; at: number };

const isModule = (title: string) => /\bmodule \d+:/i.test(title) && !/diagram|curriculum|design/i.test(title);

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
  const hasLesson = (slug: string, number: number) => {
    const prefix = `content/lessons/${slug}/${String(number).padStart(2, "0")}-`;
    for (const path of lessonFiles) if (path.startsWith(prefix)) return true;
    return false;
  };

  const writerPaces = Object.values(PATH_WRITERS).map((agent) => paceOf(agent, isModule));
  const averageWriterPace = writerPaces.length ? writerPaces.reduce((sum, pace) => sum + pace, 0) / writerPaces.length : 0;

  const designed = curricula.map((curriculum, index) => ({ curriculum, path: curriculumPaths[index] }));
  const phaseOneSizes = designed.map(({ curriculum }) => curriculum?.phases?.[0]?.modules?.length ?? 0).filter((size) => size > 0);
  const typicalPhaseOne = phaseOneSizes.length ? Math.round(phaseOneSizes.reduce((sum, size) => sum + size, 0) / phaseOneSizes.length) : 8;

  const pathAreas: LaunchArea[] = designed.map(({ curriculum, path }) => {
    const slug = curriculum?.domain?.slug ?? path.replace(/^.*\/(.+)\.json$/, "$1");
    const title = curriculum?.domain?.title ?? slug;
    const modules = (curriculum?.phases ?? []).flatMap((phase) => phase.modules ?? []);
    const writer = PATH_WRITERS[slug] ?? null;
    const pace = writer ? paceOf(writer, isModule) : averageWriterPace || null;
    const base = { key: `path-${slug}`, group: "Learning paths" as const, title, unit: "modules", owner: writer, deadline: freeze, paceAssumed: !writer };
    if (!modules.length) {
      // Not designed yet: assume a phase 1 the size of the other paths', plus the design itself.
      const total = typicalPhaseOne + 1;
      return { ...base, done: 0, total, pace, eta: etaOf(total, pace), estimated: true, note: `Curriculum not designed yet; size guessed from the other paths (phase 1 of about ${typicalPhaseOne} modules, plus the design).` };
    }
    const marked = modules.some((module) => typeof module.launch === "boolean");
    const scope = marked ? modules.filter((module) => module.launch === true) : (curriculum?.phases?.[0]?.modules ?? []);
    const done = scope.filter((module) => hasLesson(slug, module.number)).length;
    const numbers = scope.map((module) => module.number);
    const range = numbers.length ? `modules ${Math.min(...numbers)} to ${Math.max(...numbers)}` : "no modules";
    return {
      ...base,
      done,
      total: scope.length,
      pace,
      eta: etaOf(scope.length - done, pace),
      note: marked ? `Launch scope: ${range} (marked in the curriculum).` : `Launch scope: phase 1, ${range} (no modules marked for launch yet).`,
    };
  });

  const section = (name: string) => backlog[name] ?? [];
  const count = (items: { done: boolean }[]) => ({ done: items.filter((item) => item.done).length, total: items.length });

  const simulator = count(section("Simulator"));
  const simPace = paceOf("sim-engineer", (title) => /project/i.test(title));
  const security = count(section("Security"));
  const securityPace = paceOf("security");

  const websiteParts = Object.entries(backlog)
    .filter(([name, items]) => items.length && !NOT_WEBSITE.has(name) && !/writer$/i.test(name))
    .map(([name, items]) => ({ title: name === "Web engineer" ? "Features" : name, ...count(items) }));
  const website = websiteParts.reduce((sum, part) => ({ done: sum.done + part.done, total: sum.total + part.total }), { done: 0, total: 0 });
  const webPace = paceOf("web-engineer");

  const owner = ownerTasks(backlog);
  const ownerCount = count(owner);

  const allAreas: LaunchArea[] = [
    ...pathAreas,
    { key: "simulations", group: "Simulations", title: "Windows simulations", unit: "simulations", owner: "sim-engineer", deadline: freeze, ...simulator, pace: simPace, eta: etaOf(simulator.total - simulator.done, simPace) },
    { key: "website", group: "Website and features", title: "Website and features", unit: "tasks", owner: "web-engineer", deadline: finalChecks, ...website, pace: webPace, eta: etaOf(website.total - website.done, webPace), parts: websiteParts },
    { key: "security", group: "Security", title: "Security reviews and fixes", unit: "tasks", owner: "security", deadline: finalChecks, ...security, pace: securityPace, eta: etaOf(security.total - security.done, securityPace) },
    {
      key: "business",
      group: "Business setup",
      title: "Business setup (yours)",
      unit: "tasks",
      owner: "owner",
      deadline: finalChecks,
      ...ownerCount,
      pace: null,
      eta: ownerCount.done === ownerCount.total ? now : null,
      note: "Prices, payments, subscriptions, saved progress and terms. Only you can do these, with Claude; agents do not take them.",
      parts: owner.map((item) => ({ title: item.text.replace(/\*\*/g, ""), done: item.done ? 1 : 0, total: 1 })),
    },
  ];
  const areas = allAreas.filter((area) => area.total > 0);

  return {
    fetchedAt: now,
    release,
    milestones,
    areas,
    done: areas.reduce((sum, area) => sum + area.done, 0),
    total: areas.reduce((sum, area) => sum + area.total, 0),
    paceDays,
    errors: [...new Set(errors)],
  };
}
