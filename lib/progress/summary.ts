import { lessonCompletedAt, type PathProgress } from "@/lib/path/progress";
import type { PublishedLesson } from "@/lib/progress/lesson-types";
import { catalogProjects } from "@/lib/projects/catalog";

export type ActivityEvent = {
  id: string;
  href: string;
  label: string;
  at: string;
};

export function lessonProgressSummary(pathSlug: string, lessons: PublishedLesson[], progress: PathProgress) {
  const completedKeys = new Set(
    lessons.filter((lesson) => lessonCompletedAt(progress, pathSlug, lesson.moduleNumber, lesson.lessonNumber)).map((lesson) => lesson.key),
  );
  const modules = new Map<number, PublishedLesson[]>();
  for (const lesson of lessons) {
    const group = modules.get(lesson.moduleNumber) ?? [];
    group.push(lesson);
    modules.set(lesson.moduleNumber, group);
  }
  let modulesCompleted = 0;
  for (const group of modules.values()) {
    if (group.every((lesson) => completedKeys.has(lesson.key))) modulesCompleted += 1;
  }
  const next = lessons.find((lesson) => !completedKeys.has(lesson.key)) ?? null;
  const phase = next ?? lessons[lessons.length - 1] ?? null;
  return {
    completed: completedKeys.size,
    published: lessons.length,
    modulesCompleted,
    modulesWithContent: modules.size,
    next,
    phase,
  };
}

export function projectProgressSummary(progress: PathProgress) {
  const available = catalogProjects.filter((project) => project.status === "available" && project.href);
  const inProgress = available.filter((project) => progress.projects[project.slug] === "in-progress");
  const completed = available.filter((project) => progress.projects[project.slug] === "completed");
  const notStarted = available.filter((project) => (progress.projects[project.slug] ?? "not-started") === "not-started");
  return { inProgress, completed, availableToStart: notStarted.length };
}

export function recentActivity(lessons: PublishedLesson[], progress: PathProgress): ActivityEvent[] {
  const events: ActivityEvent[] = [];
  for (const lesson of lessons) {
    const at = lessonCompletedAt(progress, lesson.pathSlug, lesson.moduleNumber, lesson.lessonNumber);
    if (!at) continue;
    events.push({ id: `lesson:${lesson.key}`, href: lesson.href, label: `Completed ${lesson.label}`, at });
  }
  for (const project of catalogProjects) {
    if (!project.href) continue;
    const state = progress.projects[project.slug];
    if (state !== "in-progress" && state !== "completed") continue;
    const startedAt = progress.projectStarts[project.slug];
    if (startedAt) {
      events.push({
        id: `project-started:${project.slug}`,
        href: project.href,
        label: `Started ${project.title}`,
        at: startedAt,
      });
    }
    const completedAt = progress.projectCompleted[project.slug];
    if (state === "completed" && completedAt) {
      events.push({
        id: `project-completed:${project.slug}`,
        href: project.href,
        label: `Completed ${project.title}`,
        at: completedAt,
      });
    }
  }
  return events.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).slice(0, 8);
}

export function relativeTime(iso: string, now: number) {
  const delta = Math.max(0, now - Date.parse(iso));
  const minutes = Math.floor(delta / 60000);
  if (!Number.isFinite(delta) || minutes < 1) return "just now";
  if (minutes < 60) return minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "1 day ago" : `${days} days ago`;
}
