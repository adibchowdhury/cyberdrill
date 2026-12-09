import { locateProject } from "@/lib/path/data";
import { legacyLessonStorageKey, lessonStorageKey } from "@/lib/path/keys";
import { readLessonStore, type LastVisited } from "@/lib/progress/lessons";
import { createIndexedDbStore } from "@/lib/sim/persistence";
import { MACHINE_ID } from "@/lib/sim/types";

export type ProjectState = "not-started" | "in-progress" | "completed";

export type LessonProgress = {
  firstViewedAt: string | null;
  completedAt: string | null;
};

export type PathProgress = {
  projects: Record<string, ProjectState>;
  lessons: Record<string, LessonProgress>;
  lastVisited: LastVisited | null;
  projectStarts: Record<string, string>;
  projectCompleted: Record<string, string>;
};

/**
 * Progress from the two browser stores.
 * Lessons, last visit, and project start times come from the lesson store.
 * The Build a Windows Server project comes from the SimStore.
 * A saved machine is in progress. completedAt marks it completed.
 */
export async function getPathProgress(): Promise<PathProgress> {
  const stored = readLessonStore();
  const progress: PathProgress = {
    projects: {},
    lessons: stored.lessons,
    lastVisited: stored.lastVisited,
    projectStarts: stored.projects,
    projectCompleted: {},
  };
  if (typeof indexedDB === "undefined") return progress;

  const tracked = locateProject("build-a-windows-server");
  if (!tracked || tracked.project.status !== "available") return progress;

  try {
    const saved = await createIndexedDbStore().load(MACHINE_ID);
    if (!saved) return progress;
    const completedAt = saved.workspace.ticket.completedAt;
    progress.projects[tracked.project.slug] = completedAt ? "completed" : "in-progress";
    if (completedAt) progress.projectCompleted[tracked.project.slug] = completedAt;
  } catch {
    return progress;
  }

  return progress;
}

export function lessonCompletedAt(progress: PathProgress, pathSlug: string, moduleNumber: number, lessonNumber: number) {
  const current = progress.lessons[lessonStorageKey(pathSlug, moduleNumber, lessonNumber)]?.completedAt;
  if (current) return current;
  if (pathSlug !== "windows-administration") return null;
  return progress.lessons[legacyLessonStorageKey(moduleNumber, lessonNumber)]?.completedAt ?? null;
}

export function lessonCompleted(progress: PathProgress, pathSlug: string, moduleNumber: number, lessonNumber: number) {
  return Boolean(lessonCompletedAt(progress, pathSlug, moduleNumber, lessonNumber));
}

export function projectAction(state: ProjectState) {
  if (state === "completed") return "View results";
  if (state === "in-progress") return "Continue project";
  return "Start project";
}

export function projectStatusLabel(state: ProjectState) {
  if (state === "completed") return "Completed";
  if (state === "in-progress") return "In progress";
  return "Not started";
}
