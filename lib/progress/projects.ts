import { currentOwner, subscribeLocalChanges, writeLocal } from "@/lib/progress/account";

/**
 * How far the learner is in each project, and the projects they saved for later.
 * Both use a `cyberdrill:sims:` key, so account sync carries them to the learner's other devices
 * (lib/progress/state-plan.ts).
 */

/** `completedAt` stays once a project has been finished, even when the learner starts it over. */
export type TaskCount = { done: number; total: number; completedAt: string | null };

type Part = "tasks" | "saved";

const PREFIX = "cyberdrill:sims:projects:";

function storageKey(part: Part) {
  return `${PREFIX}${currentOwner()}:${part}:v1`;
}

function readRecord(raw: string | null): Record<string, unknown> {
  try {
    const value: unknown = raw ? JSON.parse(raw) : null;
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function parseTaskCounts(raw: string | null): Record<string, TaskCount> {
  const counts: Record<string, TaskCount> = {};
  for (const [slug, value] of Object.entries(readRecord(raw))) {
    const { done, total, completedAt } = (value ?? {}) as Partial<TaskCount>;
    if (!Number.isInteger(done) || !Number.isInteger(total) || total! < 1 || done! < 0 || done! > total!) continue;
    counts[slug] = { done: done!, total: total!, completedAt: typeof completedAt === "string" ? completedAt : null };
  }
  return counts;
}

export function parseSavedProjects(raw: string | null): Record<string, string> {
  return Object.fromEntries(Object.entries(readRecord(raw)).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
}

export function withTaskCount(counts: Record<string, TaskCount>, slug: string, done: number, total: number, complete: boolean, now: string): Record<string, TaskCount> {
  return { ...counts, [slug]: { done, total, completedAt: counts[slug]?.completedAt ?? (complete ? now : null) } };
}

function read(part: Part) {
  try {
    return localStorage.getItem(storageKey(part));
  } catch {
    return null;
  }
}

export function readTaskCounts() {
  return parseTaskCounts(read("tasks"));
}

export function readSavedProjects() {
  return parseSavedProjects(read("saved"));
}

export function recordTaskCount(slug: string, done: number, total: number, complete: boolean) {
  if (total < 1) return;
  writeLocal(storageKey("tasks"), JSON.stringify(withTaskCount(readTaskCounts(), slug, done, total, complete, new Date().toISOString())));
}

export function setProjectSaved(slug: string, saved: boolean) {
  const projects = readSavedProjects();
  if (saved) projects[slug] = new Date().toISOString();
  else delete projects[slug];
  writeLocal(storageKey("saved"), JSON.stringify(projects));
}

export function subscribeProjectRecords(listener: () => void) {
  return subscribeLocalChanges((_area, key) => {
    if (key.startsWith(PREFIX)) listener();
  });
}
