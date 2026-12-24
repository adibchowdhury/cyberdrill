import { legacyLessonStorageKey } from "@/lib/path/keys";
import { lessonCompletedAt, type PathProgress } from "@/lib/path/progress";
import type { PublishedLesson } from "@/lib/progress/lesson-types";
import { catalogProjects, type CatalogProject } from "@/lib/projects/catalog";

// What the dashboard shows, worked out from saved progress. Pure, so lib/progress/run-dashboard-tests.ts covers it.

export type ActivityEvent = {
  id: string;
  href: string;
  title: string;
  kind: "lesson-completed" | "project-started" | "project-completed";
  at: string;
};

export type PathLessons = { slug: string; lessons: PublishedLesson[] };

function lessonViewedAt(progress: PathProgress, lesson: PublishedLesson) {
  const viewed = progress.lessons[lesson.key]?.firstViewedAt ?? "";
  if (lesson.pathSlug !== "windows-administration") return viewed;
  return viewed || (progress.lessons[legacyLessonStorageKey(lesson.moduleNumber, lesson.lessonNumber)]?.firstViewedAt ?? "");
}

function completed(progress: PathProgress, lesson: PublishedLesson) {
  return Boolean(lessonCompletedAt(progress, lesson.pathSlug, lesson.moduleNumber, lesson.lessonNumber));
}

export function lessonsCompleted(lessons: PublishedLesson[], progress: PathProgress) {
  return lessons.filter((lesson) => completed(progress, lesson)).length;
}

/**
 * The lesson to offer next. The last lesson opened, if it is unfinished ("resume"); otherwise the next
 * unfinished lesson after it in the same path ("next"). Null when no lesson has been opened, or that path is done.
 */
export function continueLesson(paths: PathLessons[], progress: PathProgress): { lesson: PublishedLesson; kind: "resume" | "next" } | null {
  const last = lastLesson(paths, progress);
  if (!last) return null;
  if (!completed(progress, last)) return { lesson: last, kind: "resume" };
  const lessons = paths.find((path) => path.slug === last.pathSlug)?.lessons ?? [];
  const at = lessons.indexOf(last);
  const next = [...lessons.slice(at + 1), ...lessons.slice(0, at)].find((lesson) => !completed(progress, lesson));
  return next ? { lesson: next, kind: "next" } : null;
}

/** The lesson the learner was last in: the page they last visited, or else the lesson with the newest record. */
export function lastLesson(paths: PathLessons[], progress: PathProgress): PublishedLesson | null {
  const visited = progress.lastVisited?.href.split(/[?#]/)[0];
  let latest: PublishedLesson | null = null;
  let latestAt = "";
  for (const { lessons } of paths) {
    for (const lesson of lessons) {
      if (lesson.href === visited) return lesson;
      const finished = lessonCompletedAt(progress, lesson.pathSlug, lesson.moduleNumber, lesson.lessonNumber) ?? "";
      const viewed = lessonViewedAt(progress, lesson);
      const at = finished > viewed ? finished : viewed;
      if (at > latestAt) {
        latest = lesson;
        latestAt = at;
      }
    }
  }
  return latest;
}

/** The started, unfinished project the learner is on: the page they last visited, or else the newest one started. */
export function activeProject(progress: PathProgress): CatalogProject | null {
  const open = catalogProjects.filter(
    (project) =>
      project.status === "available" &&
      project.href &&
      progress.projects[project.slug] !== "completed" &&
      !progress.projectCompleted[project.slug] &&
      (progress.projectStarts[project.slug] || progress.projects[project.slug] === "in-progress"),
  );
  const visited = progress.lastVisited?.href.split(/[?#]/)[0];
  const started = (project: CatalogProject) => progress.projectStarts[project.slug] ?? "";
  return open.find((project) => project.href === visited) ?? open.sort((a, b) => started(b).localeCompare(started(a)))[0] ?? null;
}

/** What to offer first: the project or the lesson, whichever the learner was on last. Null for a new learner or a finished path. */
export function continueItem(
  paths: PathLessons[],
  progress: PathProgress,
): { kind: "project"; project: CatalogProject } | { kind: "resume" | "next"; lesson: PublishedLesson } | null {
  const project = activeProject(progress);
  const lesson = continueLesson(paths, progress);
  if (!project || !lesson) return project ? { kind: "project", project } : lesson;
  const visited = progress.lastVisited?.href.split(/[?#]/)[0];
  const last = lastLesson(paths, progress);
  if (visited === project.href) return { kind: "project", project };
  if (!last || visited === last.href) return lesson;
  const finished = lessonCompletedAt(progress, last.pathSlug, last.moduleNumber, last.lessonNumber) ?? "";
  const viewed = lessonViewedAt(progress, last);
  return (progress.projectStarts[project.slug] ?? "") > (finished > viewed ? finished : viewed) ? { kind: "project", project } : lesson;
}

/** A share of the lessons as a percentage. It only says 100% when all are done, and never 0% once one is. */
export function percentComplete(done: number, total: number): { value: number; label: string } {
  const value = total > 0 ? (done / total) * 100 : 0;
  return { value, label: value > 0 && value < 1 ? "Less than 1%" : `${Math.floor(value)}%` };
}

export function recentActivity(paths: PathLessons[], progress: PathProgress, limit = 5): ActivityEvent[] {
  const events: ActivityEvent[] = [];
  for (const { lessons } of paths) {
    for (const lesson of lessons) {
      const at = lessonCompletedAt(progress, lesson.pathSlug, lesson.moduleNumber, lesson.lessonNumber);
      if (at) events.push({ id: `lesson:${lesson.key}`, href: lesson.href, title: lesson.title, kind: "lesson-completed", at });
    }
  }
  for (const project of catalogProjects) {
    if (!project.href || project.status !== "available") continue;
    const { slug, href, title } = project;
    const startedAt = progress.projectStarts[slug];
    if (startedAt) events.push({ id: `project-started:${slug}`, href, title, kind: "project-started", at: startedAt });
    const completedAt = progress.projectCompleted[slug];
    if (completedAt) events.push({ id: `project-completed:${slug}`, href, title, kind: "project-completed", at: completedAt });
  }
  return events.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}

export type FinishedModule = { id: string; href: string; title: string; pathSlug: string; at: string };

/** Modules with every lesson done, newest first. A module is finished when its last lesson was. */
export function finishedModules(paths: PathLessons[], progress: PathProgress): FinishedModule[] {
  const finished: FinishedModule[] = [];
  for (const { slug, lessons } of paths) {
    const modules = new Map<number, PublishedLesson[]>();
    for (const lesson of lessons) modules.set(lesson.moduleNumber, [...(modules.get(lesson.moduleNumber) ?? []), lesson]);
    for (const [number, group] of modules) {
      const times = group.map((lesson) => lessonCompletedAt(progress, slug, number, lesson.lessonNumber) ?? "");
      if (times.includes("")) continue;
      finished.push({ id: `${slug}:${number}`, href: group[0].href.split("/lessons/")[0], title: group[0].moduleTitle, pathSlug: slug, at: times.reduce((a, b) => (a > b ? a : b)) });
    }
  }
  return finished.sort((a, b) => b.at.localeCompare(a.at));
}

export type FinishedProject = { project: CatalogProject; at: string };

/** Finished projects, newest first. */
export function finishedProjects(progress: PathProgress): FinishedProject[] {
  return catalogProjects
    .flatMap((project) => (progress.projectCompleted[project.slug] && project.status === "available" ? [{ project, at: progress.projectCompleted[project.slug] }] : []))
    .sort((a, b) => b.at.localeCompare(a.at));
}

/** Monday to Sunday of the week `now` is in, on the learner's own clock, and the days with saved lesson or project activity. */
export function weekActivity(progress: PathProgress, now: Date): { active: boolean[]; today: number; count: number } {
  const today = (now.getDay() + 6) % 7;
  const days = Array.from({ length: 7 }, (_, index) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - today + index).toDateString());
  const seen = new Set<string>();
  const stamps = [
    ...Object.values(progress.lessons).flatMap((lesson) => [lesson.firstViewedAt, lesson.completedAt]),
    ...Object.values(progress.projectStarts),
    ...Object.values(progress.projectCompleted),
    progress.lastVisited?.at,
  ];
  for (const stamp of stamps) if (stamp) seen.add(new Date(stamp).toDateString());
  const active = days.map((day) => seen.has(day));
  return { active, today, count: active.filter(Boolean).length };
}

/**
 * Adds the completion times that simulators keep inside their own saves. `read` returns a project's saves as
 * JSON text. Simulators that do not record a completion time leave the project in progress.
 */
export function withSavedCompletions(progress: PathProgress, read: (projectSlug: string) => string[]): PathProgress {
  const projectCompleted = { ...progress.projectCompleted };
  for (const slug of Object.keys(progress.projectStarts)) {
    if (projectCompleted[slug]) continue;
    for (const raw of read(slug)) {
      try {
        const at = (JSON.parse(raw) as { completedAt?: unknown } | null)?.completedAt;
        if (typeof at === "string" && at > (projectCompleted[slug] ?? "")) projectCompleted[slug] = at;
      } catch {
        continue;
      }
    }
  }
  return { ...progress, projectCompleted };
}

/** The newest thing saved for a path, or "" when nothing has been. */
export function pathActivityAt({ slug, lessons }: PathLessons, progress: PathProgress) {
  let latest = "";
  for (const lesson of lessons) {
    const finished = lessonCompletedAt(progress, slug, lesson.moduleNumber, lesson.lessonNumber) ?? "";
    for (const at of [lessonViewedAt(progress, lesson), finished]) if (at > latest) latest = at;
  }
  for (const project of catalogProjects) {
    if (project.pathSlug !== slug) continue;
    for (const at of [progress.projectStarts[project.slug], progress.projectCompleted[project.slug]]) if (at && at > latest) latest = at;
  }
  const visited = progress.lastVisited;
  if (visited && visited.at > latest && new RegExp(`^/path/${slug}(?:[/?#]|$)`).test(visited.href)) latest = visited.at;
  return latest;
}

/** Short, for example "14h ago". */
export function relativeTime(iso: string, now: number) {
  const minutes = Math.floor((now - Date.parse(iso)) / 60000);
  if (!Number.isFinite(minutes) || minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
