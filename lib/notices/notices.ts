import type { PathProgress } from "@/lib/path/progress";
import type { TaskCount } from "@/lib/progress/projects";
import { finishedModules, finishedProjects, type PathLessons } from "@/lib/progress/summary";
import { catalogProjects } from "@/lib/projects/catalog";
import type { NewsItem } from "./news";

// What the notifications bell shows, worked out from saved progress and the news list. Nothing is made up:
// every notice is something that happened. Pure, so lib/notices/run-tests.ts covers it.

export type Notice = { id: string; kind: "module" | "project" | "unfinished" | "news"; title: string; text: string; href: string; at: string };
export type NoticePrefs = { progress: boolean; news: boolean };
/** Everything up to `before` has been read, and after that the ones in `ids`. */
export type NoticesRead = { before: string; ids: string[] };

const DAY = 86_400_000;
const KEEP_DAYS = 30;
const LIMIT = 20;
/** How long a started project waits before the bell mentions it. */
const UNFINISHED_DAYS = 3;
/** Until the learner first uses the bell, only the last week counts as unread. */
const FIRST_UNREAD_DAYS = 7;

export function buildNotices({ paths, progress, tasks, prefs, news, now }: { paths: PathLessons[]; progress: PathProgress; tasks: Record<string, TaskCount>; prefs: NoticePrefs; news: NewsItem[]; now: Date }): Notice[] {
  const notices: Notice[] = [];
  if (prefs.progress) {
    for (const { id, title, href, at } of finishedModules(paths, progress)) notices.push({ id: `module:${id}`, kind: "module", title: "You finished a module", text: title, href, at });
    for (const { project, at } of finishedProjects(progress)) {
      if (project.href) notices.push({ id: `project:${project.slug}`, kind: "project", title: "You finished a project", text: project.title, href: project.href, at });
    }
    for (const project of catalogProjects) {
      const started = Date.parse(progress.projectStarts[project.slug] ?? "");
      if (!project.href || project.status !== "available" || !Number.isFinite(started) || progress.projectCompleted[project.slug] || progress.projects[project.slug] === "completed") continue;
      const count = tasks[project.slug];
      notices.push({
        id: `unfinished:${project.slug}`,
        kind: "unfinished",
        title: "Not finished yet",
        text: count?.done ? `${project.title}, ${count.done} of ${count.total} tasks done` : project.title,
        href: project.href,
        at: new Date(started + UNFINISHED_DAYS * DAY).toISOString(),
      });
    }
  }
  if (prefs.news) for (const item of news) notices.push({ id: `news:${item.id}`, kind: "news", title: "New on HackLynx", text: item.text, href: item.href, at: item.at });
  const latest = now.toISOString();
  const oldest = new Date(now.getTime() - KEEP_DAYS * DAY).toISOString();
  return notices
    .filter((notice) => notice.at <= latest && notice.at >= oldest)
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, LIMIT);
}

export function isUnread(notice: Notice, read: NoticesRead | null, now: Date) {
  const before = read?.before ?? new Date(now.getTime() - FIRST_UNREAD_DAYS * DAY).toISOString();
  return notice.at > before && !read?.ids.includes(notice.id);
}

export function withRead(notice: Notice, read: NoticesRead | null, now: Date): NoticesRead {
  const before = read?.before ?? new Date(now.getTime() - FIRST_UNREAD_DAYS * DAY).toISOString();
  return { before, ids: [...new Set([...(read?.ids ?? []), notice.id])].slice(-100) };
}

export function parsePrefs(raw: string | null): NoticePrefs {
  try {
    const value = JSON.parse(raw ?? "null") as Partial<NoticePrefs> | null;
    return { progress: value?.progress !== false, news: value?.news !== false };
  } catch {
    return { progress: true, news: true };
  }
}

export function parseRead(raw: string | null): NoticesRead | null {
  try {
    const value = JSON.parse(raw ?? "null") as Partial<NoticesRead> | null;
    if (typeof value?.before !== "string" || !Number.isFinite(Date.parse(value.before))) return null;
    return { before: value.before, ids: Array.isArray(value.ids) ? value.ids.filter((id): id is string => typeof id === "string") : [] };
  } catch {
    return null;
  }
}
