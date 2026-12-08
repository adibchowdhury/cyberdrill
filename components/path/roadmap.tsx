"use client";

import Link from "next/link";
import { useState } from "react";
import { TopicChips } from "@/components/path/topic-chips";
import { lessonPath, modulePath, projectPath, type Lesson, type Module, type Phase } from "@/lib/path/data";
import { projectAction, type PathProgress } from "@/lib/path/progress";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const primaryButton = `inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-primary px-3 text-sm font-semibold text-on-accent hover:bg-primary-hover ${focusRing}`;

const textButton = `inline-flex h-8 items-center rounded-lg px-2 text-sm font-semibold text-accent hover:bg-hover ${focusRing}`;

function openByDefault(phase: Phase) {
  return phase.modules.filter((item) => item.status === "available").map((item) => item.number);
}

function StepLine({ first, last, muted }: { first: boolean; last: boolean; muted: boolean }) {
  return (
    <span
      className={`absolute left-7 w-0.5 -translate-x-1/2 ${muted ? "bg-zinc-400" : "bg-line"} ${first ? "top-1/2" : "top-0"} ${last ? "bottom-1/2" : "bottom-0"}`}
      aria-hidden="true"
    />
  );
}

export function Roadmap({ phase, progress, contentKeys }: { phase: Phase; progress: PathProgress; contentKeys: string[] }) {
  const [openNumbers, setOpenNumbers] = useState<number[]>(() => openByDefault(phase));
  const allOpen = phase.modules.every((item) => openNumbers.includes(item.number));

  function toggleAll() {
    setOpenNumbers(allOpen ? [] : phase.modules.map((item) => item.number));
  }

  function toggleOne(number: number) {
    setOpenNumbers((current) => (current.includes(number) ? current.filter((item) => item !== number) : [...current, number]));
  }

  return (
    <div>
      <div className="mb-2 flex justify-end">
        <button type="button" className={textButton} onClick={toggleAll}>
          {allOpen ? "Collapse all" : "Expand all"}
        </button>
      </div>
      <ol aria-label={`${phase.title} modules`} className="m-0 list-none p-0">
        {phase.modules.map((pathModule, index) => (
          <li key={pathModule.number} id={pathModule.status === "available" ? "current-module" : undefined}>
            <ModuleBlock
              phase={phase}
              pathModule={pathModule}
              progress={progress}
              contentKeys={contentKeys}
              open={openNumbers.includes(pathModule.number)}
              onToggle={() => toggleOne(pathModule.number)}
              first={index === 0}
              last={index === phase.modules.length - 1}
            />
          </li>
        ))}
      </ol>
    </div>
  );
}

function ModuleBlock({
  phase,
  pathModule,
  progress,
  contentKeys,
  open,
  onToggle,
  first,
  last,
}: {
  phase: Phase;
  pathModule: Module;
  progress: PathProgress;
  contentKeys: string[];
  open: boolean;
  onToggle: () => void;
  first: boolean;
  last: boolean;
}) {
  const available = pathModule.status === "available";
  const project = pathModule.project;
  const panelId = `module-${pathModule.number}-details`;
  const lessonCount = project.lessons.length;
  const summary = available ? `${lessonCount} lessons · 1 project` : `${lessonCount} lessons · 1 project · Coming soon`;
  const showToggle = !available || !open;

  return (
    <div>
      <div className="relative flex items-start gap-3 py-3">
        <StepLine first={first} last={last && !open} muted={!available} />
        <div className="relative z-10 grid w-14 shrink-0 place-items-center">
          <span
            aria-hidden="true"
            className={`relative z-10 grid h-14 w-14 place-items-center rounded-xl text-sm font-semibold ${
              available ? "bg-primary text-on-accent" : "border border-line bg-surface text-muted"
            }`}
          >
            {pathModule.number}
          </span>
        </div>
        <div className="min-w-0 flex-1 py-1">
          <Link href={modulePath(phase.slug, pathModule.slug)} className={`text-[15px] font-semibold text-foreground hover:text-accent ${focusRing}`}>
            <span className="sr-only">Module {pathModule.number}. </span>
            {pathModule.title}
          </Link>
          <TopicChips topics={pathModule.topics} />
          {showToggle ? (
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              {open ? null : <p className="text-sm text-muted">{summary}</p>}
              <button type="button" className={textButton} aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
                {open ? "Hide" : "Show"}
              </button>
            </div>
          ) : null}
        </div>
      </div>
      {open ? (
        <div id={panelId}>
          {project.lessons.map((lesson) => (
            <LessonRow
              key={lesson.slug}
              phase={phase}
              pathModule={pathModule}
              lesson={lesson}
              linked={available || contentKeys.includes(`${pathModule.number}:${lesson.number}`)}
            />
          ))}
          <ProjectRow phase={phase} pathModule={pathModule} progress={progress} muted={!available} last={last} />
        </div>
      ) : null}
    </div>
  );
}

function LessonRow({ phase, pathModule, lesson, linked }: { phase: Phase; pathModule: Module; lesson: Lesson; linked: boolean }) {
  const title = (
    <>
      {lesson.title}
      {linked ? <span className="sr-only"> Not started</span> : null}
    </>
  );
  return (
    <div className="relative flex min-h-11 items-center gap-3 py-0.5">
      <StepLine first={false} last={false} muted={!linked} />
      <div className={`relative z-10 grid w-14 shrink-0 place-items-center ${linked ? "" : "opacity-60"}`}>
        <span aria-hidden="true" className="relative z-10 h-7 w-7 rounded-full border-2 border-muted bg-background" />
      </div>
      {linked ? (
        <Link href={lessonPath(phase.slug, pathModule.slug, lesson.slug)} className={`min-w-0 flex-1 py-1 text-[15px] text-muted hover:text-foreground ${focusRing}`}>
          {title}
        </Link>
      ) : (
        <p className="min-w-0 flex-1 py-1 text-[15px] text-muted opacity-60">{title}</p>
      )}
    </div>
  );
}

function ProjectRow({
  phase,
  pathModule,
  progress,
  muted,
  last,
}: {
  phase: Phase;
  pathModule: Module;
  progress: PathProgress;
  muted: boolean;
  last: boolean;
}) {
  const project = pathModule.project;
  const status = progress.projects[project.slug] ?? "not-started";
  return (
    <div className="relative flex items-center gap-3 py-4">
      <StepLine first={false} last={last} muted={muted} />
      <div className={`relative z-10 grid w-14 shrink-0 place-items-center ${muted ? "opacity-60" : ""}`}>
        <span aria-hidden="true" className={`relative z-10 h-7 w-7 rounded-full ${muted ? "bg-zinc-400" : "bg-primary"}`} />
      </div>
      <div className={`min-w-0 flex-1 rounded-xl bg-surface p-4 ${muted ? "opacity-60" : ""}`}>
        <p className="text-xs font-medium tracking-[0.08em] text-muted uppercase">Project</p>
        <p className={`mt-1 text-[17px] leading-snug font-bold ${muted ? "text-muted" : "text-foreground"}`}>{project.title}</p>
        <p className="mt-1 text-sm text-muted">{project.scenario}</p>
        <div className="mt-3">
          {muted ? (
            <p className="text-sm text-muted">Coming soon</p>
          ) : (
            <Link href={projectPath(phase.slug, pathModule.slug, project.slug)} className={primaryButton}>
              {projectAction(status)}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
