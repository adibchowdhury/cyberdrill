import { currentOwner, currentUserId, subscribeUser } from "./account";

export type LessonRecord = {
  firstViewedAt: string;
  completedAt: string | null;
};

export type LastVisited = {
  href: string;
  label: string;
  at: string;
};

export type LessonStore = {
  lessons: Record<string, LessonRecord>;
  lastVisited: LastVisited | null;
  projects: Record<string, string>;
};

const listeners = new Set<() => void>();

function emptyStore(): LessonStore {
  return { lessons: {}, lastVisited: null, projects: {} };
}

function storageKey(owner = currentOwner()) {
  return `cyberdrill:lessons:${owner}:v1`;
}

function isRecord(value: unknown): value is LessonRecord {
  if (!value || typeof value !== "object") return false;
  const record = value as LessonRecord;
  return typeof record.firstViewedAt === "string" && (record.completedAt === null || typeof record.completedAt === "string");
}

function parseStore(raw: string | null): LessonStore {
  if (!raw) return emptyStore();
  try {
    const value = JSON.parse(raw) as Partial<LessonStore>;
    const lessons: Record<string, LessonRecord> = {};
    if (value.lessons && typeof value.lessons === "object") {
      for (const [key, record] of Object.entries(value.lessons)) {
        if (isRecord(record)) lessons[key] = { firstViewedAt: record.firstViewedAt, completedAt: record.completedAt };
      }
    }
    const projects: Record<string, string> = {};
    if (value.projects && typeof value.projects === "object") {
      for (const [key, startedAt] of Object.entries(value.projects)) {
        if (typeof startedAt === "string" && startedAt) projects[key] = startedAt;
      }
    }
    const visited = value.lastVisited;
    const lastVisited =
      visited &&
      typeof visited === "object" &&
      typeof visited.href === "string" &&
      visited.href.startsWith("/") &&
      typeof visited.label === "string" &&
      typeof visited.at === "string"
        ? { href: visited.href, label: visited.label, at: visited.at }
        : null;
    return { lessons, lastVisited, projects };
  } catch {
    return emptyStore();
  }
}

export function readLessonStore(owner = currentOwner()): LessonStore {
  if (typeof localStorage === "undefined") return emptyStore();
  try {
    return parseStore(localStorage.getItem(storageKey(owner)));
  } catch {
    return emptyStore();
  }
}

export function isEmptyLessonStore(store: LessonStore) {
  return !Object.keys(store.lessons).length && !Object.keys(store.projects).length && !store.lastVisited;
}

/** Remove a signed-out visitor's progress once an account has adopted it. */
export function clearLessonStore(owner: string) {
  try {
    localStorage.removeItem(storageKey(owner));
  } catch {
    return;
  }
}

/** Replace this browser's progress with a merged copy (used by account sync). */
export function replaceLessonStore(store: LessonStore, owner = currentOwner()) {
  writeStore(parseStore(JSON.stringify(store)), owner);
}

export function currentBrowserUserId() {
  return currentUserId();
}

function writeStore(store: LessonStore, owner = currentOwner()) {
  try {
    localStorage.setItem(storageKey(owner), JSON.stringify(store));
  } catch {
    return;
  }
  notify();
}

function notify() {
  for (const listener of listeners) listener();
}

let watchingUser = false;

/** Listeners also run when the learner signs in or out, so pages show the right person's progress. */
export function subscribeLessons(listener: () => void) {
  if (!watchingUser) {
    watchingUser = true;
    subscribeUser(notify);
  }
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function recordLessonView(lessonKey: string) {
  const store = readLessonStore();
  if (store.lessons[lessonKey]?.firstViewedAt) return;
  const now = new Date().toISOString();
  store.lessons[lessonKey] = { firstViewedAt: now, completedAt: store.lessons[lessonKey]?.completedAt ?? null };
  writeStore(store);
}

export function completeLesson(lessonKey: string) {
  const store = readLessonStore();
  const current = store.lessons[lessonKey];
  if (current?.completedAt) return;
  const now = new Date().toISOString();
  store.lessons[lessonKey] = { firstViewedAt: current?.firstViewedAt ?? now, completedAt: now };
  writeStore(store);
}

export function undoLesson(lessonKey: string) {
  const store = readLessonStore();
  const current = store.lessons[lessonKey];
  if (!current?.completedAt) return;
  store.lessons[lessonKey] = { firstViewedAt: current.firstViewedAt, completedAt: null };
  writeStore(store);
}

export function recordVisit(href: string, label: string) {
  const store = readLessonStore();
  store.lastVisited = { href, label, at: new Date().toISOString() };
  writeStore(store);
}

export function recordProjectStart(projectSlug: string) {
  const store = readLessonStore();
  if (store.projects[projectSlug]) return;
  store.projects[projectSlug] = new Date().toISOString();
  writeStore(store);
}
