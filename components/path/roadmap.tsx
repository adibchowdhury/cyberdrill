"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { PathIcon } from "@/components/path/icons";
import type { IconName } from "@/lib/path/data";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const primaryButton = `inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-primary px-3 text-sm font-semibold text-on-accent hover:bg-primary-hover ${focusRing}`;
const secondaryButton = `inline-flex h-9 shrink-0 items-center justify-center rounded-lg border border-foreground/30 px-3 text-sm font-semibold text-foreground hover:bg-hover ${focusRing}`;

export type RoadmapLesson = {
  number: number;
  title: string;
  slug: string;
  walkthroughDone: boolean;
  diyDone: boolean;
  current: boolean;
  href: string;
};

export type RoadmapProject = {
  number: string;
  name: string;
  slug: string;
  icon: IconName;
  scenario: string;
  href: string;
  completed: boolean;
  currentMilestone: boolean;
  inProgress: boolean;
  lessons: RoadmapLesson[];
};

type Tone = "before" | "current" | "after";

function StepLine({ tone, first, last }: { tone: Tone; first: boolean; last: boolean }) {
  const green = "bg-success";
  const gray = "bg-line";
  if (tone === "current") {
    return (
      <>
        {first ? null : <span className={`absolute top-0 left-7 h-1/2 w-0.5 -translate-x-1/2 ${green}`} aria-hidden="true" />}
        {last ? null : <span className={`absolute bottom-0 left-7 h-1/2 w-0.5 -translate-x-1/2 ${gray}`} aria-hidden="true" />}
      </>
    );
  }
  const color = tone === "before" ? green : gray;
  return (
    <span
      className={`absolute left-7 w-0.5 -translate-x-1/2 ${color} ${first ? "top-1/2" : "top-0"} ${last ? "bottom-1/2" : "bottom-0"}`}
      aria-hidden="true"
    />
  );
}

function LessonNode({ lesson }: { lesson: RoadmapLesson }) {
  if (lesson.diyDone) {
    return (
      <span aria-hidden="true" className="relative z-10 grid h-7 w-7 place-items-center rounded-full bg-success text-background">
        <Check className="h-3.5 w-3.5" strokeWidth={3} />
      </span>
    );
  }
  if (lesson.current) {
    return (
      <span
        aria-hidden="true"
        className="relative z-10 h-7 w-7 rounded-full border-2 border-primary bg-background motion-safe:shadow-[0_0_16px_rgb(37_99_235/0.7)]"
      />
    );
  }
  if (lesson.walkthroughDone) {
    return (
      <span
        aria-hidden="true"
        className="relative z-10 h-7 w-7 rounded-full border-2 border-primary"
        style={{ backgroundImage: "linear-gradient(to right, #2563EB 50%, #18181B 50%)" }}
      />
    );
  }
  return <span aria-hidden="true" className="relative z-10 h-7 w-7 rounded-full border-2 border-muted bg-background" />;
}

function lessonSubtitle(lesson: RoadmapLesson) {
  if (lesson.current) return lesson.walkthroughDone ? "Do it yourself" : "Walkthrough";
  if (lesson.walkthroughDone && !lesson.diyDone) return "Do it yourself next";
  return null;
}

function lessonStatus(lesson: RoadmapLesson) {
  if (lesson.diyDone) return "Completed";
  if (lesson.current) return null;
  if (lesson.walkthroughDone) return "Walkthrough done";
  return "Not started";
}

function MilestoneNode({ project }: { project: RoadmapProject }) {
  const done = project.completed;
  const active = project.currentMilestone || project.inProgress;
  const className = done
    ? "bg-success text-background"
    : active
      ? "bg-primary text-on-accent"
      : "border border-line bg-surface text-muted";
  return (
    <span aria-hidden="true" className={`relative z-10 grid h-14 w-14 place-items-center rounded-xl ${className}`}>
      {done ? <Check className="h-6 w-6" strokeWidth={2.5} /> : <PathIcon name={project.icon} className="h-6 w-6" />}
    </span>
  );
}

function milestoneLabel(project: RoadmapProject, comingSoon: boolean) {
  if (comingSoon) return "Coming soon";
  if (project.completed) return "View document";
  if (project.inProgress) return "Continue project";
  return "Start project";
}

export function Roadmap({
  domainSlug,
  comingSoon,
  projects,
}: {
  domainSlug: string;
  comingSoon: boolean;
  projects: RoadmapProject[];
}) {
  const [open, setOpen] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const node = document.getElementById("current-step");
    if (!node) return;
    if (node.getBoundingClientRect().top < window.innerHeight) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    node.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
  }, [domainSlug]);

  const rows: Array<{ key: string; project: RoadmapProject; lesson?: RoadmapLesson; kind: "summary" | "lesson" | "milestone" }> = [];
  for (const project of projects) {
    const expanded = Boolean(open[project.number]);
    if (project.completed) {
      rows.push({ key: `${project.number}-summary`, project, kind: "summary" });
      if (expanded) {
        for (const lesson of project.lessons) {
          rows.push({ key: `${project.number}-${lesson.slug}`, project, lesson, kind: "lesson" });
        }
      }
    } else {
      for (const lesson of project.lessons) {
        rows.push({ key: `${project.number}-${lesson.slug}`, project, lesson, kind: "lesson" });
      }
    }
    rows.push({ key: `${project.number}-milestone`, project, kind: "milestone" });
  }

  let seenCurrent = false;
  const tones = rows.map((row) => {
    const isCurrent = row.kind === "lesson" ? Boolean(row.lesson?.current) : row.kind === "milestone" ? row.project.currentMilestone : false;
    if (isCurrent) {
      seenCurrent = true;
      return "current" as const;
    }
    return (seenCurrent ? "after" : "before") as Tone;
  });

  const items: ReactNode[] = [];
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const tone = tones[index] ?? "after";
    const first = index === 0;
    const last = index === rows.length - 1;
    if (row.kind === "summary") {
      const lessons = [];
      let next = index + 1;
      while (next < rows.length && rows[next]?.kind === "lesson" && rows[next]?.project.number === row.project.number) {
        lessons.push(next);
        next += 1;
      }
      items.push(
        <li key={row.key} className="list-none">
          <SummaryRow
            project={row.project}
            expanded={lessons.length > 0}
            first={first}
            last={last && lessons.length === 0}
            tone={tone}
            onToggle={() => setOpen((current) => ({ ...current, [row.project.number]: !current[row.project.number] }))}
          />
          {lessons.length > 0 ? (
            <ol id={`lessons-${row.project.number}`} className="m-0 list-none p-0">
              {lessons.map((lessonIndex) => {
                const lesson = rows[lessonIndex]?.lesson;
                if (!lesson) return null;
                return (
                  <li key={lesson.slug} aria-current={lesson.current ? "step" : undefined} id={lesson.current ? "current-step" : undefined}>
                    <LessonRow
                      lesson={lesson}
                      comingSoon={comingSoon}
                      first={lessonIndex === 0}
                      last={lessonIndex === rows.length - 1}
                      tone={tones[lessonIndex] ?? "before"}
                    />
                  </li>
                );
              })}
            </ol>
          ) : null}
        </li>,
      );
      index = next - 1;
      continue;
    }
    if (row.kind === "lesson" && row.lesson) {
      items.push(
        <li key={row.key} className="list-none" aria-current={row.lesson.current ? "step" : undefined} id={row.lesson.current ? "current-step" : undefined}>
          <LessonRow lesson={row.lesson} comingSoon={comingSoon} first={first} last={last} tone={tone} />
        </li>,
      );
      continue;
    }
    items.push(
      <li key={row.key} className="list-none">
        <MilestoneRow project={row.project} comingSoon={comingSoon} first={first} last={last} tone={tone} />
      </li>,
    );
  }

  return <ol className={`m-0 list-none p-0 ${comingSoon ? "pointer-events-none opacity-55" : ""}`}>{items}</ol>;
}

function SummaryRow({
  project,
  expanded,
  first,
  last,
  tone,
  onToggle,
}: {
  project: RoadmapProject;
  expanded: boolean;
  first: boolean;
  last: boolean;
  tone: Tone;
  onToggle: () => void;
}) {
  return (
    <div className="relative flex min-h-11 items-center gap-3 py-0.5">
      <StepLine tone={tone} first={first} last={last} />
      <div className="relative z-10 grid w-14 shrink-0 place-items-center">
        <span aria-hidden="true" className="grid h-7 w-7 place-items-center rounded-full bg-success text-background">
          <Check className="h-3.5 w-3.5" strokeWidth={3} />
        </span>
      </div>
      <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
        <p className="text-[15px] text-foreground">
          {project.lessons.length} lessons completed
          <span className="sr-only">Completed</span>
        </p>
        <button
          type="button"
          className={`inline-flex h-8 shrink-0 items-center rounded-lg border border-foreground/30 px-2.5 text-sm font-medium text-foreground hover:bg-hover ${focusRing}`}
          aria-expanded={expanded}
          aria-controls={`lessons-${project.number}`}
          onClick={onToggle}
        >
          {expanded ? "Hide" : "Show"}
        </button>
      </div>
    </div>
  );
}

function LessonRow({
  lesson,
  comingSoon,
  first,
  last,
  tone,
}: {
  lesson: RoadmapLesson;
  comingSoon: boolean;
  first: boolean;
  last: boolean;
  tone: Tone;
}) {
  const subtitle = lessonSubtitle(lesson);
  const status = lessonStatus(lesson);
  const action = lesson.current ? (lesson.walkthroughDone ? "Continue" : "Start") : null;
  const body = (
    <>
      <StepLine tone={tone} first={first} last={last} />
      <div className="relative z-10 grid w-14 shrink-0 place-items-center">
        <LessonNode lesson={lesson} />
      </div>
      <div className="min-w-0 flex-1 py-1">
        <p className={`text-[15px] ${lesson.current ? "font-bold text-foreground" : lesson.diyDone || lesson.walkthroughDone ? "text-foreground" : "text-muted"}`}>
          {lesson.title}
        </p>
        {subtitle ? <p className="text-xs text-muted">{subtitle}</p> : null}
        {status ? <span className="sr-only">{status}</span> : null}
      </div>
      {comingSoon && lesson.current ? <span className="shrink-0 text-sm text-muted">Coming soon</span> : null}
      {!comingSoon && action ? <span className={primaryButton}>{action}</span> : null}
    </>
  );
  const className = `relative flex min-h-11 items-center gap-3 rounded-[10px] py-0.5 pr-2 ${
    lesson.current ? "bg-surface" : "hover:bg-hover"
  } ${focusRing}`;

  if (comingSoon) {
    return <div className={className}>{body}</div>;
  }

  return (
    <Link href={lesson.href} className={className}>
      {body}
    </Link>
  );
}

function MilestoneRow({
  project,
  comingSoon,
  first,
  last,
  tone,
}: {
  project: RoadmapProject;
  comingSoon: boolean;
  first: boolean;
  last: boolean;
  tone: Tone;
}) {
  const label = milestoneLabel(project, comingSoon);
  const primary = project.currentMilestone || project.inProgress;
  return (
    <div className="relative flex items-center gap-3 py-4">
      <StepLine tone={tone} first={first} last={last} />
      <div className="relative z-10 grid w-14 shrink-0 place-items-center">
        <MilestoneNode project={project} />
      </div>
      <div className="min-w-0 flex-1 rounded-xl bg-surface p-4">
        <p className="text-xs font-medium tracking-[0.08em] text-muted uppercase">Project {project.number}</p>
        {project.completed ? <p className="mt-1 text-xs font-medium text-success">Document ready</p> : null}
        <p className="mt-1 text-[17px] leading-snug font-bold text-foreground">{project.name}</p>
        <p className="mt-1 line-clamp-2 text-sm text-muted">{project.scenario}</p>
        <div className="mt-3">
          {comingSoon ? (
            <p className="text-sm text-muted">Coming soon</p>
          ) : (
            <Link href={project.href} className={primary && !project.completed ? primaryButton : secondaryButton}>
              {label}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
