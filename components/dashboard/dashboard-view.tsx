"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { phasePath } from "@/lib/path/data";
import { legacyLessonStorageKey } from "@/lib/path/keys";
import { getPathProgress, lessonCompletedAt, type PathProgress } from "@/lib/path/progress";
import { subscribeLessons } from "@/lib/progress/lessons";
import { firstModuleLesson } from "@/lib/progress/first-lesson";
import type { PublishedLesson } from "@/lib/progress/lesson-types";
import { lessonProgressSummary, projectProgressSummary, recentActivity, relativeTime } from "@/lib/progress/summary";
import { catalogProjects } from "@/lib/projects/catalog";
import { Mascot } from "@/components/brand/mascot";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const primaryButton = `inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-on-accent hover:bg-primary-hover ${focusRing}`;

const card = "min-w-0 rounded-xl border border-line bg-surface p-5";

function subscribeClock() {
  return () => {};
}

function todayLabel() {
  return new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

export type DashboardPath = {
  slug: string;
  title: string;
  href: string;
  lessons: PublishedLesson[];
};

function displayName(email: string | null) {
  const local = email?.split("@")[0]?.trim();
  return local || "Guest";
}

function activityAt(path: DashboardPath, progress: PathProgress) {
  let latest = "";
  for (const lesson of path.lessons) {
    const viewed = progress.lessons[lesson.key]?.firstViewedAt;
    const legacyViewed =
      path.slug === "windows-administration"
        ? progress.lessons[legacyLessonStorageKey(lesson.moduleNumber, lesson.lessonNumber)]?.firstViewedAt
        : null;
    for (const stamp of [lessonCompletedAt(progress, path.slug, lesson.moduleNumber, lesson.lessonNumber), viewed, legacyViewed]) {
      if (stamp && stamp > latest) latest = stamp;
    }
  }
  for (const project of catalogProjects) {
    if (project.pathSlug !== path.slug) continue;
    for (const stamp of [progress.projectStarts[project.slug], progress.projectCompleted[project.slug]]) {
      if (stamp && stamp > latest) latest = stamp;
    }
  }
  const visited = progress.lastVisited;
  if (visited && (visited.href === path.href || visited.href.startsWith(`${path.href}/`) || visited.href.startsWith(`${path.href}?`))) {
    if (visited.at > latest) latest = visited.at;
  }
  return latest;
}

function orderedPaths(paths: DashboardPath[], progress: PathProgress | null) {
  if (!progress) return paths;
  return paths
    .map((path, index) => ({ path, index, at: activityAt(path, progress) }))
    .sort((a, b) => {
      if (a.at && b.at && a.at !== b.at) return a.at < b.at ? 1 : -1;
      if (Boolean(a.at) !== Boolean(b.at)) return a.at ? -1 : 1;
      return a.index - b.index;
    })
    .map((item) => item.path);
}

export function DashboardView({ email, paths }: { email: string | null; paths: DashboardPath[] }) {
  const today = useSyncExternalStore(subscribeClock, todayLabel, () => null);
  const [progress, setProgress] = useState<PathProgress | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const firstLesson = firstModuleLesson();

  useEffect(() => {
    let current = true;
    const load = () => {
      void getPathProgress().then((next) => {
        if (!current) return;
        setProgress(next);
        setNow(Date.now());
      });
    };
    load();
    const unsubscribe = subscribeLessons(load);
    return () => {
      current = false;
      unsubscribe();
    };
  }, []);

  const ordered = orderedPaths(paths, progress);
  const lessons = ordered.flatMap((path) => path.lessons);
  const summaries = progress ? ordered.map((path) => ({ path, summary: lessonProgressSummary(path.slug, path.lessons, progress) })) : null;
  const projects = progress ? projectProgressSummary(progress) : null;
  const activity = progress ? recentActivity(lessons, progress) : null;
  const current = summaries?.[0];
  const started = Boolean(projects && (projects.inProgress.length > 0 || projects.completed.length > 0));

  return (
    <div>
      <div className="flex items-center gap-4">
        <Mascot mood="wave" size={56} />
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">Welcome back, {displayName(email)}</h1>
      </div>
      {today ? (
        <p className="mt-2 text-sm text-muted">{today}</p>
      ) : (
        <p className="mt-2 h-5 w-56 animate-pulse rounded bg-raised motion-reduce:animate-none" aria-hidden="true" />
      )}
      {email ? null : <p className="mt-3 text-sm text-muted">Your progress is saved in this browser.</p>}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <section className={card}>
            <h2 className="text-lg font-semibold text-foreground">Continue where you left off</h2>
            {progress === null ? (
              <div className="mt-4 h-16 animate-pulse rounded-lg bg-raised motion-reduce:animate-none" aria-hidden="true" />
            ) : progress.lastVisited ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="min-w-0 text-sm break-words text-foreground">{progress.lastVisited.label}</p>
                <Link href={progress.lastVisited.href} className={`shrink-0 ${primaryButton}`}>
                  Resume
                </Link>
              </div>
            ) : (
              <div className="mt-4">
                <p className="text-sm text-muted">You have not opened a lesson yet. Your place is saved here as soon as you do.</p>
                {firstLesson ? (
                  <Link href={firstLesson.href} className={`mt-4 ${primaryButton}`}>
                    Start your first lesson
                  </Link>
                ) : null}
              </div>
            )}
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">Your learning path</h2>
            <ul className="mt-4 flex flex-col gap-4">
              {(summaries ?? ordered.map((path) => ({ path, summary: null }))).map(({ path, summary }) => {
                const bar = summary && summary.published > 0 ? Math.round((summary.completed / summary.published) * 100) : 0;
                return (
                  <li key={path.slug} className={card}>
                    <p className="text-sm font-medium text-foreground">{path.title}</p>
                    {summary === null ? (
                      <div className="mt-4 h-24 animate-pulse rounded-lg bg-raised motion-reduce:animate-none" aria-hidden="true" />
                    ) : (
                      <>
                        <p className="mt-3 text-sm text-foreground">
                          {summary.completed} of {summary.published} lessons
                        </p>
                        <div
                          className="mt-3 h-1.5 overflow-hidden rounded-full bg-raised"
                          role="progressbar"
                          aria-valuemin={0}
                          aria-valuemax={summary.published}
                          aria-valuenow={summary.completed}
                          aria-label={`${path.title} lessons completed`}
                        >
                          <div className="h-full rounded-full bg-accent" style={{ width: `${bar}%` }} />
                        </div>
                        <p className="mt-3 text-sm text-foreground">
                          {summary.modulesCompleted} of {summary.modulesWithContent} modules
                        </p>
                        {summary.phase ? <p className="mt-2 text-sm text-muted">Current phase: {summary.phase.phaseTitle}</p> : null}
                        {summary.next ? (
                          <p className="mt-2 text-sm text-foreground">
                            Next up:{" "}
                            <Link href={summary.next.href} className={`text-accent underline-offset-2 hover:underline ${focusRing}`}>
                              {summary.next.label}
                            </Link>
                          </p>
                        ) : summary.published > 0 ? (
                          <p className="mt-2 text-sm text-muted">You&apos;ve completed every published lesson.</p>
                        ) : null}
                      </>
                    )}
                    <Link href={path.href} className={`mt-5 ${primaryButton}`}>
                      Open path
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className={card}>
            <h2 className="text-lg font-semibold text-foreground">Projects</h2>
            {projects === null ? (
              <div className="mt-4 h-24 animate-pulse rounded-lg bg-raised motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <>
                <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-foreground">
                  <li>{projects.inProgress.length} in progress</li>
                  <li>{projects.completed.length} completed</li>
                  <li>{projects.availableToStart} available to start</li>
                </ul>
                {projects.inProgress.length > 0 ? (
                  <ul className="mt-4 flex flex-col gap-3">
                    {projects.inProgress.map((project) => (
                      <li key={project.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-raised px-3 py-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground">{project.title}</p>
                          <p className="mt-1 text-sm text-muted">
                            Module {project.moduleNumber}: {project.moduleTitle}
                          </p>
                        </div>
                        {project.href ? (
                          <Link href={project.href} className={primaryButton}>
                            Continue
                          </Link>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : started ? null : (
                  <p className="mt-4 flex items-center gap-3 text-sm text-muted">
                    <Mascot mood="puzzled" size={36} />
                    <span>
                    No projects started yet.{" "}
                    <Link href="/projects?available=1" className={`text-accent underline-offset-2 hover:underline ${focusRing}`}>
                      Available projects
                    </Link>
                    </span>
                  </p>
                )}
              </>
            )}
            <Link href="/projects" className={`mt-5 ${primaryButton}`}>
              View all projects
            </Link>
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <section className={card}>
            <h2 className="text-lg font-semibold text-foreground">Recent activity</h2>
            {activity === null || now === null ? (
              <div className="mt-4 h-24 animate-pulse rounded-lg bg-raised motion-reduce:animate-none" aria-hidden="true" />
            ) : activity.length === 0 ? (
              <p className="mt-4 text-sm text-muted">Your activity will show up here.</p>
            ) : (
              <ul className="mt-4 flex flex-col gap-3">
                {activity.map((event) => (
                  <li key={event.id}>
                    <Link href={event.href} className={`block rounded-lg px-1 py-1 hover:bg-hover ${focusRing}`}>
                      <span className="block text-sm text-foreground">{event.label}</span>
                      <span className="mt-1 block text-xs text-muted">{relativeTime(event.at, now)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={card}>
            <h2 className="text-lg font-semibold text-foreground">Quick links</h2>
            <ul className="mt-4 flex flex-col gap-2">
              <li>
                <Link href="/path" className={`text-sm text-accent underline-offset-2 hover:underline ${focusRing}`}>
                  Learning paths
                </Link>
              </li>
              <li>
                <Link href="/projects" className={`text-sm text-accent underline-offset-2 hover:underline ${focusRing}`}>
                  Projects
                </Link>
              </li>
              <li>
                {progress === null ? (
                  <span className="inline-block h-5 w-40 animate-pulse rounded bg-raised motion-reduce:animate-none" aria-hidden="true" />
                ) : (
                  <Link
                    href={current?.summary.phase ? phasePath(current.path.slug, current.summary.phase.phaseSlug) : (current?.path.href ?? "/path")}
                    className={`text-sm text-accent underline-offset-2 hover:underline ${focusRing}`}
                  >
                    {current?.summary.phase?.phaseTitle ?? current?.path.title ?? "Learning paths"}
                  </Link>
                )}
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
