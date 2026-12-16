export type LessonRecord = {
  firstViewedAt: string;
  completedAt: string | null;
};

export type LastVisited = {
  href: string;
  label: string;
  at: string;
};

type LessonStore = {
  lessons: Record<string, LessonRecord>;
  lastVisited: LastVisited | null;
  projects: Record<string, string>;
};

const listeners = new Set<() => void>();

function emptyStore(): LessonStore {
  return { lessons: {}, lastVisited: null, projects: {} };
}

function browserUserId() {
  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index) ?? "";
      if (!/^sb-.+-auth-token$/.test(key)) continue;
      const parsed = JSON.parse(localStorage.getItem(key) || "null") as { user?: { id?: string } };
      if (typeof parsed?.user?.id === "string" && parsed.user.id) return parsed.user.id;
    }
  } catch {
    return "guest";
  }
  return "guest";
}

function storageKey() {
  return `cyberdrill:lessons:${browserUserId()}:v1`;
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

export function readLessonStore(): LessonStore {
  if (typeof localStorage === "undefined") return emptyStore();
  try {
    return parseStore(localStorage.getItem(storageKey()));
  } catch {
    return emptyStore();
  }
}

/** Replace this browser's progress with a merged copy (used by account sync). */
export function replaceLessonStore(store: LessonStore) {
  writeStore(parseStore(JSON.stringify(store)));
}

export function currentBrowserUserId() {
  const id = browserUserId();
  return id === "guest" ? null : id;
}

function writeStore(store: LessonStore) {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(store));
  } catch {
    return;
  }
  for (const listener of listeners) listener();
}

export function subscribeLessons(listener: () => void) {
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
