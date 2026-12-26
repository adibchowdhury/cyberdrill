import { parseApproval, type Approval } from "@/lib/hq/approvals";
import { AGENTS, HQ_REPO, HQ_REPORTS_BRANCH, HQ_TIME_ZONE, agentInfo, isAgentId, type AgentId } from "@/lib/hq/agents";

export type Outcome = "did work" | "nothing to do" | "failed" | "unknown";
export type Verdict = "PASS" | "CHANGES NEEDED" | "unknown";

export type RunLog = {
  agent: AgentId;
  date: string;
  outcome: Outcome;
  text: string;
  path: string;
  /** When the run started and finished, if the log records it. */
  started?: number;
  finished?: number;
  /** When the log was pushed to GitHub: the fallback time for older logs. */
  loggedAt?: number;
};

/** An agent's live status file, which it keeps current while it works. */
export type LiveStatus = {
  agent: AgentId;
  state: "working" | "finished" | "failed";
  started?: number;
  updated?: number;
  finished?: number;
  task: string;
  steps: { at: number | null; text: string }[];
};

export type Review = { pr: number; agent: AgentId; verdict: Verdict; commit: string; text: string };

export type AgentPr = {
  number: number;
  title: string;
  url: string;
  branch: string;
  headSha: string;
  createdAt: string;
  author: AgentId | null;
  reviews: { agent: AgentId; verdict: Verdict; current: boolean; text: string }[];
  missing: AgentId[];
  /** Every required review passed on the current head commit. */
  ready: boolean;
  /** Ready, but it conflicts with main: the manager rebases it (or its author does). */
  conflicting: boolean;
  /** Ready, but it changes files only the owner may merge, so it waits for the owner. */
  ownerOnly: boolean;
};

/** Files the manager may not merge (see "Merging" in the conventions); account files only from accounts-ux. */
export function isOwnerOnlyFile(path: string, author: AgentId | null) {
  const owner = [".github/", ".claude/", "scripts/agents/", ".env", "AGENTS.md", "docs/agents/conventions.md", "next.config.ts", "vercel.json", "package.json", "package-lock.json", "lib/access.ts", "lib/access-rules.ts"];
  const accounts = ["proxy.ts", "lib/supabase/", "app/auth/"];
  return owner.some((prefix) => path.startsWith(prefix)) || (author !== "accounts-ux" && accounts.some((prefix) => path.startsWith(prefix)));
}

export type MergedPr = { number: number; title: string; url: string; author: AgentId; mergedAt: number };

export type BacklogItem = { text: string; done: boolean };
export type Backlog = Record<string, BacklogItem[]>;

/** A request from one agent to another, filed on the agent-reports branch (see the conventions). */
export type AgentRequest = {
  title: string;
  to: AgentId;
  from: AgentId | null;
  status: "open" | "taken" | "done" | "declined";
  pr: number | null;
  /** UTC date it was filed, from its file name. */
  filed: string;
  url: string;
};

export function parseRequest(path: string, text: string): AgentRequest | null {
  const field = (name: string) => new RegExp(`^${name}:\\s*(.+)$`, "im").exec(text)?.[1].trim() ?? "";
  const to = field("to");
  const from = field("from");
  const status = field("status").toLowerCase();
  if (!isAgentId(to) || !["open", "taken", "done", "declined"].includes(status)) return null;
  return {
    title: /^#\s*(.+)$/m.exec(text)?.[1].trim() ?? path,
    to,
    from: isAgentId(from) ? from : null,
    status: status as AgentRequest["status"],
    pr: Number(/#?(\d+)/.exec(field("pr"))?.[1]) || null,
    filed: /(\d{4}-\d{2}-\d{2})/.exec(path)?.[1] ?? "",
    url: `${repoUrl}/blob/${HQ_REPORTS_BRANCH}/${path}`,
  };
}

/** Mail from an agent to the owner, filed on the agent-reports branch (see "Mail to the owner" in the conventions). */
export type OwnerMail = {
  subject: string;
  from: AgentId;
  urgent: boolean;
  open: boolean;
  due: string | null;
  /** UTC date it was sent, from its file name. */
  sent: string;
  text: string;
  url: string;
};

export function parseMail(path: string, text: string): OwnerMail | null {
  const field = (name: string) => new RegExp(`^${name}:\\s*(.+)$`, "im").exec(text)?.[1].trim() ?? "";
  const from = field("from");
  if (!isAgentId(from)) return null;
  const due = /^\d{4}-\d{2}-\d{2}$/.exec(field("due"))?.[0] ?? null;
  return {
    subject: /^#\s*(.+)$/m.exec(text)?.[1].trim() ?? path,
    from,
    urgent: field("priority").toLowerCase() === "urgent",
    open: field("status").toLowerCase() !== "done",
    due,
    sent: /(\d{4}-\d{2}-\d{2})/.exec(path)?.[1] ?? "",
    text,
    url: `${repoUrl}/blob/${HQ_REPORTS_BRANCH}/${path}`,
  };
}

/** An idea an agent proposed, for the owner to approve or decline in Agent HQ (see "Ideas" in the conventions). */
export type Idea = {
  title: string;
  from: AgentId | null;
  for: AgentId | null;
  status: "proposed" | "approved" | "declined" | "added";
  /** Whether it goes ahead by itself after 48 hours or waits for a yes, and when the owner was told. */
  approval: Approval;
  /** Its path on the agent-reports branch. */
  path: string;
  text: string;
  url: string;
};

export function parseIdea(path: string, text: string): Idea | null {
  const field = (name: string) => new RegExp(`^${name}:\\s*(.+)$`, "im").exec(text)?.[1].trim() ?? "";
  const status = field("status").toLowerCase();
  if (!["proposed", "approved", "declined", "added"].includes(status)) return null;
  const from = field("from");
  const forAgent = field("for");
  return {
    title: /^#\s*(.+)$/m.exec(text)?.[1].trim() ?? path,
    from: isAgentId(from) ? from : null,
    for: isAgentId(forAgent) ? forAgent : null,
    status: status as Idea["status"],
    approval: parseApproval(text),
    path,
    text,
    url: `${repoUrl}/blob/${HQ_REPORTS_BRANCH}/${path}`,
  };
}

export type HqData = {
  fetchedAt: string;
  runs: RunLog[];
  prs: AgentPr[];
  backlog: Backlog;
  report: { date: string; text: string; url: string } | null;
  live: Partial<Record<AgentId, LiveStatus>>;
  /** Agent pull requests merged recently (from the last 50 closed), newest first. */
  merged: MergedPr[];
  /** Requests between agents filed in the last 30 days, oldest first. */
  requests: AgentRequest[];
  /** Mail from agents to the owner, sent in the last 60 days. */
  mail: OwnerMail[];
  /** Grace's to-do list for the owner (agent-reports/owner/todo.md). */
  ownerTodo: { text: string; url: string } | null;
  /** Ideas proposed in the last 60 days. */
  ideas: Idea[];
  errors: string[];
};

/** A live status counts as live only if it was updated this recently; older ones are runs that died. */
const LIVE_STALE_MS = 90 * 60 * 1000;

export function isLive(live: LiveStatus | undefined, now: number): live is LiveStatus {
  return Boolean(live && live.state === "working" && now - (live.updated ?? live.started ?? 0) < LIVE_STALE_MS);
}

const API = `https://api.github.com/repos/${HQ_REPO}`;
const RAW = `https://raw.githubusercontent.com/${HQ_REPO}`;

export const repoUrl = `https://github.com/${HQ_REPO}`;
export const reportsUrl = `${repoUrl}/tree/${HQ_REPORTS_BRANCH}/agent-reports`;

type Cached = { etag: string | null; body: unknown };

function readCache(url: string): Cached | null {
  try {
    const text = window.localStorage.getItem(`hq-cache:${url}`);
    return text ? (JSON.parse(text) as Cached) : null;
  } catch {
    return null;
  }
}

function writeCache(url: string, value: Cached) {
  try {
    window.localStorage.setItem(`hq-cache:${url}`, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the next load simply asks GitHub again.
  }
}

/**
 * GitHub allows 60 unauthenticated calls an hour per browser. Each answer is kept with its ETag and
 * the next request asks "changed since?": an unchanged answer (304) does not count against the limit.
 * If GitHub refuses anyway, the last saved answer is used.
 */
export async function getJson<T>(url: string): Promise<T | null> {
  const cached = typeof window === "undefined" ? null : readCache(url);
  const headers: Record<string, string> = { Accept: "application/vnd.github+json" };
  if (cached?.etag) headers["If-None-Match"] = cached.etag;
  let response: Response;
  try {
    response = await fetch(url, { headers, cache: "no-store" });
  } catch (error) {
    if (cached) return cached.body as T;
    throw error;
  }
  if (response.status === 304 && cached) return cached.body as T;
  if (response.status === 404) return null;
  if (!response.ok) {
    if (cached) return cached.body as T;
    if (response.status === 403 || response.status === 429) {
      throw new Error("GitHub's hourly limit for this browser was reached; some live data will appear after it resets (within the hour)");
    }
    throw new Error(`GitHub returned ${response.status} for ${url.replace(API, "")}`);
  }
  const body = (await response.json()) as T;
  if (typeof window !== "undefined") writeCache(url, { etag: response.headers.get("ETag"), body });
  return body;
}

export async function getText(url: string) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) return null;
  return response.text();
}

export function parseRunLog(path: string, text: string): RunLog | null {
  const match = /runs\/(\d{4}-\d{2}-\d{2})-([a-z-]+)\.md$/.exec(path);
  if (!match || !isAgentId(match[2])) return null;
  const heading = text.split(/\r?\n/).find((line) => line.startsWith("#")) ?? "";
  const lower = heading.toLowerCase();
  const outcome: Outcome = lower.includes("failed")
    ? "failed"
    : lower.includes("nothing to do")
      ? "nothing to do"
      : lower.includes("did work")
        ? "did work"
        : "unknown";
  return {
    agent: match[2],
    date: match[1],
    outcome,
    text: text
      .split(/\r?\n/)
      .filter((line) => !/^(started|finished):/i.test(line.trim()))
      .join("\n"),
    path,
    started: field(text, "started"),
    finished: field(text, "finished"),
  };
}

function field(text: string, name: string) {
  const match = new RegExp(`^${name}:\\s*(\\S+)`, "im").exec(text);
  const time = match ? Date.parse(match[1]) : NaN;
  return Number.isNaN(time) ? undefined : time;
}

export function parseStatus(path: string, text: string): LiveStatus | null {
  const match = /status\/([a-z-]+)\.md$/.exec(path);
  if (!match || !isAgentId(match[1])) return null;
  const heading = (text.split(/\r?\n/).find((line) => line.startsWith("#")) ?? "").toLowerCase();
  const state = heading.includes("failed") ? "failed" : heading.includes("finished") ? "finished" : "working";
  const steps = text
    .split(/\r?\n/)
    .filter((line) => line.trim().startsWith("- "))
    .map((line) => {
      const step = /^-\s+(\d{4}-\d{2}-\d{2}T[\d:.]+Z)\s+(.*)$/.exec(line.trim());
      return step ? { at: Date.parse(step[1]), text: step[2] } : { at: null, text: line.trim().slice(2) };
    });
  return {
    agent: match[1],
    state,
    started: field(text, "started"),
    updated: field(text, "updated"),
    finished: field(text, "finished"),
    task: /^task:\s*(.+)$/im.exec(text)?.[1].trim() ?? "",
    steps,
  };
}

export function parseReview(path: string, text: string): Review | null {
  const match = /reviews\/pr-(\d+)-([a-z-]+)\.md$/.exec(path);
  if (!match || !isAgentId(match[2])) return null;
  const verdictLine = /verdict:\s*(PASS|CHANGES NEEDED)/i.exec(text);
  const commitLine = /commit:\s*([0-9a-f]{7,40})/i.exec(text);
  const verdict: Verdict = verdictLine ? (verdictLine[1].toUpperCase() as Verdict) : "unknown";
  return { pr: Number(match[1]), agent: match[2], verdict, commit: commitLine?.[1] ?? "", text };
}

export function parseBacklog(text: string): Backlog {
  const backlog: Backlog = {};
  let section = "";
  for (const line of text.split(/\r?\n/)) {
    const heading = /^##\s+(.+)$/.exec(line);
    if (heading) {
      section = heading[1].trim();
      backlog[section] = [];
      continue;
    }
    const item = /^\s*-\s+\[( |x|X)\]\s+(.+)$/.exec(line);
    if (item && section) backlog[section].push({ text: item[2].replace(/\s*\(`[^)]*`\)\s*$/, ""), done: item[1] !== " " });
  }
  return backlog;
}

function agentFromTitle(title: string): AgentId | null {
  const match = /^\[([a-z-]+)\]/.exec(title.trim());
  return match && isAgentId(match[1]) ? match[1] : null;
}

type TreeResponse = { tree: { path: string; type: string }[] };
type CommitResponse = { commit: { message: string; committer: { date: string } } }[];

type PullResponse = {
  number: number;
  title: string;
  html_url: string;
  created_at: string;
  merged_at?: string | null;
  head: { ref: string; sha: string };
}[];

export async function loadHqData(): Promise<HqData> {
  const errors: string[] = [];
  const [tree, pulls, backlogText, commits, closed] = await Promise.all([
    getJson<TreeResponse>(`${API}/git/trees/${HQ_REPORTS_BRANCH}?recursive=1`).catch((error: Error) => {
      errors.push(error.message);
      return null;
    }),
    getJson<PullResponse>(`${API}/pulls?state=open&per_page=50`).catch((error: Error) => {
      errors.push(error.message);
      return null;
    }),
    getText(`${RAW}/main/docs/agents/backlog.md`),
    // Recent pushes to the records branch: the time each record was saved.
    getJson<CommitResponse>(`${API}/commits?sha=${HQ_REPORTS_BRANCH}&per_page=100`).catch(() => null),
    // Recently closed pull requests: merges are celebrated in the office and count as trophies.
    getJson<PullResponse>(`${API}/pulls?state=closed&sort=updated&direction=desc&per_page=50`).catch(() => null),
  ]);
  const merged: MergedPr[] = (closed ?? []).flatMap((pull) => {
    const author = agentFromTitle(pull.title);
    return author && pull.merged_at ? [{ number: pull.number, title: pull.title, url: pull.html_url, author, mergedAt: Date.parse(pull.merged_at) }] : [];
  });

  const files = (tree?.tree ?? []).filter((item) => item.type === "blob").map((item) => item.path);
  const raw = (path: string) => getText(`${RAW}/${HQ_REPORTS_BRANCH}/${path}`);

  const latestRunPaths = AGENTS.map((agent) =>
    files
      .filter((path) => path.startsWith("agent-reports/runs/") && path.endsWith(`-${agent.id}.md`))
      .sort()
      .slice(-7),
  ).flat();

  const openPrs = (pulls ?? []).filter((pull) => agentFromTitle(pull.title));
  const openNumbers = new Set(openPrs.map((pull) => pull.number));
  const reviewPaths = files.filter((path) => {
    const match = /^agent-reports\/reviews\/pr-(\d+)-/.exec(path);
    return match && openNumbers.has(Number(match[1]));
  });
  const reportPath = files.filter((path) => path.startsWith("agent-reports/daily/")).sort().at(-1) ?? null;

  const statusPaths = files.filter((path) => /^agent-reports\/status\/[a-z-]+\.md$/.test(path));
  const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const requestPaths = files
    .filter((path) => /^agent-reports\/requests\/\d{4}-\d{2}-\d{2}-.+\.md$/.test(path) && path.slice(23, 33) >= monthAgo)
    .sort()
    .slice(-60);
  const twoMonthsAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const mailPaths = files
    .filter((path) => /^agent-reports\/mail\/\d{4}-\d{2}-\d{2}-.+\.md$/.test(path) && path.slice(19, 29) >= twoMonthsAgo)
    .sort()
    .slice(-40);
  const ideaPaths = files
    .filter((path) => /^agent-reports\/ideas\/\d{4}-\d{2}-\d{2}-.+\.md$/.test(path) && path.slice(20, 30) >= twoMonthsAgo)
    .sort()
    .slice(-40);
  const todoPath = files.includes("agent-reports/owner/todo.md") ? "agent-reports/owner/todo.md" : null;
  const [runTexts, reviewTexts, reportText, statusTexts, requestTexts, mailTexts, ideaTexts, todoText] = await Promise.all([
    Promise.all(latestRunPaths.map(raw)),
    Promise.all(reviewPaths.map(raw)),
    reportPath ? raw(reportPath) : Promise.resolve(null),
    Promise.all(statusPaths.map(raw)),
    Promise.all(requestPaths.map(raw)),
    Promise.all(mailPaths.map(raw)),
    Promise.all(ideaPaths.map(raw)),
    todoPath ? raw(todoPath) : Promise.resolve(null),
  ]);

  const pushes = (commits ?? []).map((entry) => ({ message: entry.commit.message, at: Date.parse(entry.commit.committer.date) }));
  const live: Partial<Record<AgentId, LiveStatus>> = {};
  statusPaths.forEach((path, index) => {
    const parsed = statusTexts[index] ? parseStatus(path, statusTexts[index]!) : null;
    if (parsed) live[parsed.agent] = parsed;
  });

  const runs = latestRunPaths
    .map((path, index) => (runTexts[index] ? parseRunLog(path, runTexts[index]!) : null))
    .filter((run): run is RunLog => run !== null)
    .map((run) => {
      // The latest push by this agent on the log's UTC date.
      const pushed = pushes.filter((push) => push.message.startsWith(`[${run.agent}]`) && new Date(push.at).toISOString().startsWith(run.date));
      return pushed.length ? { ...run, loggedAt: Math.max(...pushed.map((push) => push.at)) } : run;
    });
  const reviews = reviewPaths
    .map((path, index) => (reviewTexts[index] ? parseReview(path, reviewTexts[index]!) : null))
    .filter((review): review is Review => review !== null);

  const drafts = openPrs.map((pull) => {
    const author = agentFromTitle(pull.title);
    // No review is required before merging: the manager merges on green CI.
    const required: AgentId[] = [];
    const prReviews = reviews
      .filter((review) => review.pr === pull.number)
      .map((review) => ({
        agent: review.agent,
        verdict: review.verdict,
        current: Boolean(review.commit) && pull.head.sha.startsWith(review.commit),
        text: review.text,
      }));
    const missing = required.filter((agent) => !prReviews.some((review) => review.agent === agent && review.current));
    const ready = missing.length === 0 && prReviews.every((review) => !review.current || review.verdict === "PASS");
    return {
      number: pull.number,
      title: pull.title,
      url: pull.html_url,
      branch: pull.head.ref,
      headSha: pull.head.sha,
      createdAt: pull.created_at,
      author,
      reviews: prReviews,
      missing,
      ready,
    };
  });
  // Only for pull requests that passed every review: whether they conflict, and whether they touch owner-only files.
  const details = await Promise.all(
    drafts.map((pr) =>
      pr.ready
        ? Promise.all([
            getJson<{ mergeable: boolean | null }>(`${API}/pulls/${pr.number}`).catch(() => null),
            getJson<{ filename: string }[]>(`${API}/pulls/${pr.number}/files?per_page=100`).catch(() => null),
          ])
        : Promise.resolve([null, null] as const),
    ),
  );
  const prs: AgentPr[] = drafts.map((pr, index) => {
    const [pull, changed] = details[index];
    return {
      ...pr,
      conflicting: pr.ready && pull?.mergeable === false,
      ownerOnly: pr.ready && (changed ?? []).some((file) => isOwnerOnlyFile(file.filename, pr.author)),
    };
  });

  return {
    fetchedAt: new Date().toISOString(),
    errors: [...new Set(errors)],
    runs,
    prs,
    backlog: backlogText ? parseBacklog(backlogText) : {},
    report:
      reportPath && reportText
        ? {
            date: reportPath.replace(/^.*\/(\d{4}-\d{2}-\d{2})\.md$/, "$1"),
            text: reportText,
            url: `${repoUrl}/blob/${HQ_REPORTS_BRANCH}/${reportPath}`,
          }
        : null,
    live,
    merged,
    requests: requestPaths
      .map((path, index) => (requestTexts[index] ? parseRequest(path, requestTexts[index]!) : null))
      .filter((request): request is AgentRequest => request !== null),
    mail: mailPaths
      .map((path, index) => (mailTexts[index] ? parseMail(path, mailTexts[index]!) : null))
      .filter((mail): mail is OwnerMail => mail !== null),
    ownerTodo: todoPath && todoText ? { text: todoText, url: `${repoUrl}/blob/${HQ_REPORTS_BRANCH}/${todoPath}` } : null,
    ideas: ideaPaths
      .map((path, index) => (ideaTexts[index] ? parseIdea(path, ideaTexts[index]!) : null))
      .filter((idea): idea is Idea => idea !== null),
  };
}

/* ---------- schedule and status ---------- */

function zoneOffset(instant: number) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: HQ_TIME_ZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(instant));
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  const wall = Date.UTC(value("year"), value("month") - 1, value("day"), value("hour"), value("minute"), value("second"));
  return wall - instant;
}

function zoneDate(instant: number) {
  const shifted = new Date(instant + zoneOffset(instant));
  return { y: shifted.getUTCFullYear(), m: shifted.getUTCMonth(), d: shifted.getUTCDate() };
}

/** The instant a given wall-clock hour happens on a given day in HQ_TIME_ZONE. */
function zoned(y: number, m: number, d: number, hour: number, minute = 0) {
  let instant = Date.UTC(y, m, d, hour, minute);
  instant -= zoneOffset(instant);
  instant = Date.UTC(y, m, d, hour, minute) - zoneOffset(instant);
  return instant;
}

function runsOn(days: number[] | undefined, y: number, m: number, d: number) {
  return !days || days.includes(new Date(Date.UTC(y, m, d)).getUTCDay());
}

/** The hours of the day an agent runs: `hour`, then every `every` hours after it. */
export function runHours(hour: number, every = 24) {
  const hours: number[] = [];
  for (let h = hour % every; h < 24; h += every) hours.push(h);
  return hours;
}

/** The most recent scheduled run at or before now (looking back up to a week). */
export function lastScheduled(hour: number, now: number, days?: number[], every?: number, minute = 0) {
  const today = zoneDate(now);
  const hours = runHours(hour, every).reverse();
  for (let back = 0; back <= 7; back += 1) {
    if (!runsOn(days, today.y, today.m, today.d - back)) continue;
    for (const h of hours) {
      const run = zoned(today.y, today.m, today.d - back, h, minute);
      if (run <= now) return run;
    }
  }
  return zoned(today.y, today.m, today.d - 7, hour);
}

/** The next scheduled run after now. */
export function nextScheduled(hour: number, now: number, days?: number[], every?: number, minute = 0) {
  const today = zoneDate(now);
  const hours = runHours(hour, every);
  for (let ahead = 0; ahead <= 7; ahead += 1) {
    if (!runsOn(days, today.y, today.m, today.d + ahead)) continue;
    for (const h of hours) {
      const run = zoned(today.y, today.m, today.d + ahead, h, minute);
      if (run > now) return run;
    }
  }
  return zoned(today.y, today.m, today.d + 7, hour);
}

const RUN_WINDOW_MS = 45 * 60 * 1000;

export type AgentState = "working" | "done" | "idle" | "failed" | "missed" | "waiting" | "paused" | "retired";

export type AgentStatus = {
  state: AgentState;
  lastRun: RunLog | null;
  nextRun: number;
};

export function agentStatus(agent: AgentId, runs: RunLog[], now: number, live?: LiveStatus): AgentStatus {
  const { hour, minute, days, since, every, retired, paused } = agentInfo(agent);
  const mine = runs.filter((run) => run.agent === agent).sort((a, b) => a.date.localeCompare(b.date));
  const lastRun = mine.at(-1) ?? null;
  if (retired !== undefined && now >= retired) return { state: "retired", lastRun, nextRun: Number.POSITIVE_INFINITY };
  if (paused) return { state: "paused", lastRun, nextRun: Number.POSITIVE_INFINITY };
  const scheduled = lastScheduled(hour, now, days, every, minute);
  const nextRun = nextScheduled(hour, now, days, every, minute);
  const cycleDate = new Date(scheduled).toISOString().slice(0, 10);
  const thisCycle = mine.filter((run) => run.date >= cycleDate).at(-1) ?? null;

  // Kept apart from `live`, which isLive narrows away below.
  const ended: LiveStatus | undefined = live;
  let state: AgentState;
  if (isLive(live, now)) {
    state = "working";
  } else if (thisCycle) {
    state = thisCycle.outcome === "failed" ? "failed" : thisCycle.outcome === "did work" ? "done" : "idle";
  } else if (ended && ended.state !== "working" && (ended.finished ?? ended.updated ?? 0) >= scheduled) {
    // A run that did no work writes no run log, only its status file.
    state = ended.state === "failed" ? "failed" : "idle";
  } else if (now - scheduled < RUN_WINDOW_MS && scheduled >= since) {
    state = "working";
  } else if (scheduled < since) {
    state = lastRun ? (lastRun.outcome === "failed" ? "failed" : "idle") : "waiting";
  } else {
    state = "missed";
  }
  return { state, lastRun, nextRun };
}

export const STATE_LABEL: Record<AgentState, string> = {
  working: "Working now",
  done: "Finished its run",
  idle: "Nothing to do",
  failed: "Last run failed",
  missed: "Missed its run",
  waiting: "Waiting for first run",
  paused: "Paused",
  retired: "Retired",
};

export function formatClock(instant: number) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: HQ_TIME_ZONE,
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(instant));
}

/** When a shift is, relative to now: "today at 2 AM", "tomorrow at 1 AM", "Thu at 3 AM", "Mon, Dec 21 at 1 AM". */
export function formatShift(instant: number, now: number) {
  if (!Number.isFinite(instant)) return "never: retired";
  const day = (value: number) => new Intl.DateTimeFormat("en-CA", { timeZone: HQ_TIME_ZONE }).format(new Date(value));
  const time = new Intl.DateTimeFormat("en-US", { timeZone: HQ_TIME_ZONE, hour: "numeric", minute: "2-digit" }).format(new Date(instant)).replace(":00", "");
  const days = Math.round((Date.parse(day(instant)) - Date.parse(day(now))) / 86_400_000);
  if (days === 0) return `today at ${time}`;
  if (days === 1) return `tomorrow at ${time}`;
  const options: Intl.DateTimeFormatOptions = days < 7 ? { timeZone: HQ_TIME_ZONE, weekday: "long" } : { timeZone: HQ_TIME_ZONE, weekday: "short", month: "short", day: "numeric" };
  return `${new Intl.DateTimeFormat("en-US", options).format(new Date(instant))} at ${time}`;
}

/** A date and time in HQ_TIME_ZONE, like "Mon, Dec 14, 2:03 AM". */
export function formatStamp(instant: number) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: HQ_TIME_ZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(instant));
}

/** A time of day in HQ_TIME_ZONE, like "2:03 AM". */
export function formatTime(instant: number) {
  return new Intl.DateTimeFormat("en-US", { timeZone: HQ_TIME_ZONE, hour: "numeric", minute: "2-digit" }).format(new Date(instant));
}

/** Minutes since midnight in HQ_TIME_ZONE at an instant. */
export function minuteOfDay(instant: number) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: HQ_TIME_ZONE, hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(
    new Date(instant),
  );
  const part = (type: string) => Number(parts.find((entry) => entry.type === type)?.value ?? 0);
  return part("hour") * 60 + part("minute");
}

/** A minute of the day as a clock time, like "6:30 AM". */
export function formatMinutes(minutes: number) {
  const hour = Math.floor(minutes / 60) % 24;
  const minute = String(minutes % 60).padStart(2, "0");
  return `${hour % 12 || 12}:${minute} ${hour < 12 ? "AM" : "PM"}`;
}

/** Arlington, Texas: where the owner is, and where the HQ's sun is placed. */
const HQ_LATITUDE = 32.7357;
const HQ_LONGITUDE = -97.1081;

/**
 * Where the sun is in the sky over HQ at an instant (a low-precision solar position, good to
 * well under a degree). Altitude is above the horizon and azimuth is clockwise from north, both
 * in radians.
 */
export function sunPosition(instant: number) {
  const rad = Math.PI / 180;
  const days = instant / 86_400_000 - 10_957.5; // days since 2000-01-01 12:00 UTC
  const anomaly = (357.529 + 0.98560028 * days) * rad;
  const meanLongitude = 280.459 + 0.98564736 * days;
  const longitude = (meanLongitude + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * rad;
  const obliquity = (23.439 - 0.00000036 * days) * rad;
  const rightAscension = Math.atan2(Math.cos(obliquity) * Math.sin(longitude), Math.cos(longitude));
  const declination = Math.asin(Math.sin(obliquity) * Math.sin(longitude));
  const siderealHours = (18.697374558 + 24.06570982441908 * days) % 24;
  const hourAngle = (siderealHours * 15 + HQ_LONGITUDE) * rad - rightAscension;
  const latitude = HQ_LATITUDE * rad;
  const altitude = Math.asin(
    Math.sin(latitude) * Math.sin(declination) + Math.cos(latitude) * Math.cos(declination) * Math.cos(hourAngle),
  );
  const azimuth = Math.atan2(
    -Math.sin(hourAngle),
    Math.tan(declination) * Math.cos(latitude) - Math.sin(latitude) * Math.cos(hourAngle),
  );
  return { altitude, azimuth: (azimuth + 2 * Math.PI) % (2 * Math.PI) };
}

/** The lines of a markdown section (by its "## " heading), or an empty list. */
export function markdownSection(text: string, heading: string) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim().toLowerCase() === `## ${heading.toLowerCase()}`);
  if (start < 0) return [];
  const end = lines.findIndex((line, index) => index > start && line.startsWith("## "));
  return lines.slice(start + 1, end < 0 ? undefined : end).filter((line) => line.trim());
}

/** The owner's to-do items from the daily report: unchecked list items under "Your to-do". */
export function reportTodos(text: string) {
  return markdownSection(text, "Your to-do")
    .map((line) => /^\s*-\s+(?:\[( |x|X)\]\s+)?(.+)$/.exec(line))
    .filter((match): match is RegExpExecArray => Boolean(match) && match![1] !== "x" && match![1] !== "X")
    .map((match) => match[2].trim());
}

/** The site health verdict from a site health run log, if it has one. */
export function healthVerdict(text: string): "green" | "amber" | "red" | null {
  const match = /health:\s*(green|amber|red)/i.exec(text);
  return match ? (match[1].toLowerCase() as "green" | "amber" | "red") : null;
}
