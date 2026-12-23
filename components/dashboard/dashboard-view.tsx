"use client";

import { ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { pathHref } from "@/lib/path/data";
import type { PathIllustration } from "@/lib/path/paths";
import { getPathProgress, type PathProgress } from "@/lib/path/progress";
import { currentOwner } from "@/lib/progress/account";
import { curriculumLessons } from "@/lib/progress/curriculum-lessons";
import { subscribeLessons } from "@/lib/progress/lessons";
import {
  activeProject,
  continueLesson,
  lastLesson,
  lessonsCompleted,
  pathActivityAt,
  recentActivity,
  relativeTime,
  weekActivity,
  withSavedCompletions,
  type ActivityEvent,
} from "@/lib/progress/summary";
import { CubeArt, DoneArt, FlameArt, PathArt } from "./dashboard-icons";
import styles from "./dashboard.module.css";
import { LynxScene } from "./lynx-scene";
import { ProjectRoom } from "./project-room";

const focusRing = "outline-none focus-visible:ring-2 focus-visible:ring-[#8cc0ff]";
const eyebrow = "text-xs font-semibold tracking-[0.09em] text-[#7cb8ff] uppercase";
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const ACTIVITY_LABEL: Record<ActivityEvent["kind"], string> = {
  "lesson-completed": "Lesson completed",
  "project-started": "Project started",
  "project-completed": "Project completed",
};

export type DashboardPath = {
  slug: string;
  title: string;
  illustration: PathIllustration;
  /** Keys of lessons that have no text yet, so they are not counted. */
  unpublished: string[];
};

/** This browser's saves for a project, whichever simulator made them. */
function readProjectSaves(projectSlug: string): string[] {
  const owner = `:${currentOwner()}:`;
  const ending = new RegExp(`:${projectSlug}:v\\d+$`);
  try {
    return Object.keys(localStorage)
      .filter((key) => key.startsWith("cyberdrill:sim") && key.includes(owner) && ending.test(key))
      .map((key) => localStorage.getItem(key) ?? "");
  } catch {
    return [];
  }
}

function useProgress() {
  const [loaded, setLoaded] = useState<{ progress: PathProgress; now: Date } | null>(null);
  useEffect(() => {
    let current = true;
    const load = () => {
      void getPathProgress().then((progress) => {
        if (current) setLoaded({ progress: withSavedCompletions(progress, readProjectSaves), now: new Date() });
      });
    };
    load();
    const unsubscribe = subscribeLessons(load);
    // Coming back to an open tab: new day, new "ago" times, and work done in another tab.
    const onShow = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => {
      current = false;
      unsubscribe();
      document.removeEventListener("visibilitychange", onShow);
    };
  }, []);
  return loaded;
}

function Skeleton({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-lg bg-[#1a2c5e] motion-reduce:animate-none ${className}`} aria-hidden="true" />;
}

export function DashboardView({ name, paths }: { name: string | null; paths: DashboardPath[] }) {
  const loaded = useProgress();
  const lists = useMemo(() => paths.map((path) => ({ ...path, lessons: curriculumLessons(path.slug, new Set(path.unpublished)) })), [paths]);

  const view = useMemo(() => {
    if (!loaded) return null;
    const { progress, now } = loaded;
    const last = lastLesson(lists, progress);
    return {
      now,
      last,
      next: continueLesson(lists, progress),
      project: activeProject(progress),
      startedAny: Object.keys(progress.projectStarts).length > 0,
      activity: recentActivity(lists, progress),
      week: weekActivity(progress, now),
      rows: lists
        .map((path) => ({ ...path, done: lessonsCompleted(path.lessons, progress), at: pathActivityAt(path, progress) }))
        .sort((a, b) => b.at.localeCompare(a.at)),
    };
  }, [lists, loaded]);

  const isNew = view !== null && !view.last && view.week.count === 0 && !view.startedAny;
  const rows = view?.rows ?? lists.map((path) => ({ ...path, done: null }));

  return (
    <div className={styles.dashboard}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <h1 className="min-w-0 text-2xl font-bold tracking-tight break-words text-white sm:text-[1.75rem]">
          {isNew ? "Welcome" : "Welcome back"}
          {name ? `, ${name}` : ""}!{" "}
          <span className={styles.hand} aria-hidden="true">
            👋
          </span>
        </h1>
        <p className="flex min-h-6 items-center gap-2 text-sm text-[#c5d3f2]">
          {view ? (
            <>
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              {view.now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
            </>
          ) : null}
        </p>
      </div>

      <div className={styles.board}>
        <Hero view={view} firstPath={lists[0]} />
        <Project view={view} />

        <section className={`${styles.card} ${styles.paths}`} aria-labelledby="dash-paths">
          <div className="mb-2 flex items-center justify-between gap-4">
            <h2 id="dash-paths" className="text-lg font-bold text-white">
              Your learning paths
            </h2>
            <Link href="/path" className={`inline-flex items-center gap-1 rounded-md text-sm font-semibold text-[#7cb8ff] hover:text-white ${focusRing}`}>
              View all <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <ul className={styles.pathList}>
            {rows.map((path) => (
              <li key={path.slug}>
                <Link href={pathHref(path.slug)} className={`${styles.pathRow} hover:bg-[#13235a] ${focusRing}`}>
                  <PathArt name={path.illustration} className={styles.pathIcon} />
                  <span className="min-w-0 flex-1 text-[0.95rem] font-semibold text-white">{path.title}</span>
                  {path.done === null ? (
                    <Skeleton className="h-4 w-24" />
                  ) : (
                    <span className="shrink-0 text-sm text-[#c5d3f2] tabular-nums">
                      {path.done} / {path.lessons.length}
                      <span className="max-[420px]:sr-only"> lessons</span>
                    </span>
                  )}
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#c5d3f2]" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <div className={styles.side}>
          <Week view={view} />
          <Recent view={view} />
        </div>
      </div>
    </div>
  );
}

type View = {
  now: Date;
  last: ReturnType<typeof lastLesson>;
  next: ReturnType<typeof continueLesson>;
  project: ReturnType<typeof activeProject>;
  startedAny: boolean;
  activity: ActivityEvent[];
  week: ReturnType<typeof weekActivity>;
} | null;

function Hero({ view, firstPath }: { view: View; firstPath: { slug: string; title: string } }) {
  let label = "Continue learning";
  let title: string;
  let detail: string;
  let action: { href: string; label: string };
  if (view?.next) {
    const { lesson, kind } = view.next;
    if (kind === "next") label = "Up next";
    title = lesson.title;
    detail = `${lesson.phaseTitle}  •  Module ${lesson.moduleNumber}, lesson ${lesson.lessonNumber}`;
    action = { href: lesson.href, label: kind === "resume" ? "Resume lesson" : "Start lesson" };
  } else if (view?.last) {
    label = "Path complete";
    title = "You finished every lesson in this path";
    detail = "Pick another path and keep going.";
    action = { href: "/path", label: "Choose a path" };
  } else {
    label = "Start here";
    title = "Pick a path and open your first lesson";
    detail = "Your place is saved here as soon as you do.";
    action = { href: "/path", label: "Choose a path" };
  }

  return (
    <section className={`${styles.card} ${styles.hero}`} aria-labelledby="dash-continue">
      <div className={styles.heroText}>
        {view ? (
          <>
            <p className="text-xs font-semibold tracking-[0.09em] text-[#a9d2ff] uppercase">{label}</p>
            <h2 id="dash-continue" className={`mt-1.5 text-white ${styles.heroTitle} ${title.length > 36 ? styles.heroTitleLong : ""}`} title={title}>
              {title}
            </h2>
            <p className="mt-2 text-sm text-[#dbe8ff]">{detail}</p>
            <Link
              href={action.href}
              className="mt-4 inline-flex h-11 items-center gap-2.5 rounded-xl bg-white px-5 text-[0.95rem] font-bold text-[#0a2f9c] outline-none hover:bg-[#dcebff] focus-visible:ring-4 focus-visible:ring-[#8cc0ff] motion-safe:transition-colors"
            >
              {action.label} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </>
        ) : (
          <>
            <h2 id="dash-continue" className="sr-only">
              Continue learning
            </h2>
            <Skeleton className="h-4 w-32" />
            <Skeleton className="mt-3 h-9 w-full" />
            <Skeleton className="mt-3 h-4 w-3/4" />
            <Skeleton className="mt-5 h-11 w-40" />
          </>
        )}
      </div>
      <LynxScene theme={view?.last?.pathSlug ?? (view ? "welcome" : firstPath.slug)} className={`${styles.lynx} ${view ? "" : "invisible"}`} />
    </section>
  );
}

function Project({ view }: { view: View }) {
  const project = view?.project;
  return (
    <section className={`${styles.card} ${styles.project}`} aria-labelledby="dash-project">
      {view ? (
        <>
          <ProjectRoom pathSlug={project?.pathSlug ?? view.last?.pathSlug ?? "windows-administration"} />
          <div className="relative flex h-full flex-col">
            <p className={eyebrow}>{project ? "Active project" : "Projects"}</p>
            <h2 id="dash-project" className="mt-1 line-clamp-2 text-lg leading-snug font-bold text-white" title={project?.title}>
              {project ? project.title : view.startedAny ? "Pick your next project" : "No project started yet"}
            </h2>
            <p className="mt-0.5 truncate text-sm text-[#c5d3f2]">
              {project ? `Module ${project.moduleNumber}  •  ${project.moduleTitle}` : "Practice on realistic IT tickets."}
            </p>
            <Link
              href={project?.href ?? "/projects?available=1"}
              className={`static mt-auto inline-flex items-center gap-1.5 self-start text-sm font-semibold text-[#8cc4ff] [text-shadow:0_1px_6px_#081028] hover:text-white ${styles.cover}`}
            >
              {project ? "Continue project" : "Browse projects"} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </>
      ) : (
        <>
          <h2 id="dash-project" className="sr-only">
            Active project
          </h2>
          <Skeleton className="h-4 w-28" />
          <Skeleton className="mt-3 h-6 w-3/4" />
        </>
      )}
    </section>
  );
}

function Week({ view }: { view: View }) {
  const week = view?.week;
  return (
    <section className={styles.card} aria-labelledby="dash-week">
      <div className="flex items-center justify-between gap-3">
        <h2 id="dash-week" className="text-lg font-bold text-white">
          This week
        </h2>
        {week ? (
          <p className="flex items-center gap-2 text-sm text-[#c5d3f2]">
            <FlameArt className={`h-5 w-4 ${week.count ? "" : "opacity-40 grayscale"}`} />
            <span>
              <strong className="text-white">{week.count}</strong> {week.count === 1 ? "day" : "days"} active
            </span>
          </p>
        ) : (
          <Skeleton className="h-5 w-24" />
        )}
      </div>
      <ol className="mt-3 grid grid-cols-7 justify-items-center gap-1.5 text-white">
        {DAYS.map((day, index) => {
          const active = week?.active[index] ?? false;
          return (
            <li key={day} className="flex w-full justify-center" aria-current={week?.today === index ? "date" : undefined}>
              <span className={`${styles.day} ${active ? styles.dayActive : ""} ${week?.today === index ? styles.dayToday : ""}`}>
                <span aria-hidden="true">{day[0]}</span>
                {active ? <Check className="-mb-1 h-3 w-3" strokeWidth={3.5} aria-hidden="true" /> : null}
                <span className="sr-only">
                  {day}
                  {active ? ", active" : ""}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Recent({ view }: { view: View }) {
  return (
    <section className={`${styles.card} ${styles.recent}`} aria-labelledby="dash-recent">
      <h2 id="dash-recent" className="text-lg font-bold text-white">
        Recent activity
      </h2>
      {!view ? (
        <Skeleton className="mt-3 h-16 w-full" />
      ) : view.activity.length === 0 ? (
        <p className="mt-2 text-sm leading-6 text-[#c5d3f2]">Lessons you finish and projects you start show up here.</p>
      ) : (
        <ul className="mt-1.5">
          {view.activity.map((event) => (
            <li key={event.id} className="border-t border-[#223a78]">
              <Link href={event.href} className={`flex items-center gap-3 rounded-lg px-1 py-1.5 hover:bg-[#13235a] ${focusRing}`}>
                {event.kind === "project-started" ? <CubeArt className="h-8 w-8 shrink-0" /> : <DoneArt className="h-8 w-8 shrink-0" />}
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-white">{event.title}</span>
                  <span className="block text-xs text-[#c5d3f2]">
                    {ACTIVITY_LABEL[event.kind]} · {relativeTime(event.at, view.now.getTime())}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
