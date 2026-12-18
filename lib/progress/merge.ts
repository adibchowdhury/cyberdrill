import type { LastVisited, LessonRecord } from "@/lib/progress/lessons";

export type ProgressData = {
  lessons: Record<string, LessonRecord>;
  projects: Record<string, string>;
  lastVisited: LastVisited | null;
};

function earlier(a: string, b: string) {
  return Date.parse(a) <= Date.parse(b) ? a : b;
}

/**
 * Union of two progress copies (this browser and the account).
 * A lesson finished on either side stays finished; start times keep the earliest;
 * the most recent visit wins. Merging is symmetric, so every device converges.
 */
export function mergeProgress(a: ProgressData, b: ProgressData): ProgressData {
  const lessons: Record<string, LessonRecord> = {};
  for (const key of new Set([...Object.keys(a.lessons), ...Object.keys(b.lessons)])) {
    const x = a.lessons[key];
    const y = b.lessons[key];
    if (!x || !y) {
      lessons[key] = { ...(x ?? y) };
      continue;
    }
    lessons[key] = {
      firstViewedAt: earlier(x.firstViewedAt, y.firstViewedAt),
      completedAt: x.completedAt && y.completedAt ? earlier(x.completedAt, y.completedAt) : (x.completedAt ?? y.completedAt),
    };
  }
  const projects: Record<string, string> = { ...a.projects };
  for (const [key, at] of Object.entries(b.projects)) projects[key] = projects[key] ? earlier(projects[key], at) : at;

  let lastVisited = a.lastVisited ?? b.lastVisited;
  if (a.lastVisited && b.lastVisited) lastVisited = Date.parse(a.lastVisited.at) >= Date.parse(b.lastVisited.at) ? a.lastVisited : b.lastVisited;
  return { lessons, projects, lastVisited };
}

export function sameProgress(a: ProgressData, b: ProgressData) {
  return JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));
}

function sortKeys(data: ProgressData) {
  const sort = <T,>(record: Record<string, T>) => Object.fromEntries(Object.entries(record).sort(([x], [y]) => (x < y ? -1 : 1)));
  return { lessons: sort(data.lessons), projects: sort(data.projects), lastVisited: data.lastVisited };
}
