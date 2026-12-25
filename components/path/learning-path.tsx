"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { PathIcon } from "@/components/path/icons";
import { AvailableCard, PathSidePanel } from "@/components/path/path-side-panel";
import { Roadmap } from "@/components/path/roadmap";
import { defaultPhase, firstAvailableModule, getCurriculum, phasePath } from "@/lib/path/data";
import { getPathProgress, type PathProgress } from "@/lib/path/progress";
import { subscribeLessons } from "@/lib/progress/lessons";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function LearningPath({
  pathSlug,
  phaseSlug,
  contentKeys,
  pro,
}: {
  pathSlug: string;
  phaseSlug: string;
  contentKeys: string[];
  /** Whether the viewer has Pro; without it, phases with Pro modules show as locked. */
  pro: boolean;
}) {
  const [progress, setProgress] = useState<PathProgress | null>(null);

  useEffect(() => {
    let current = true;
    const load = () => {
      void getPathProgress().then((next) => {
        if (current) setProgress(next);
      });
    };
    load();
    const unsubscribe = subscribeLessons(load);
    return () => {
      current = false;
      unsubscribe();
    };
  }, []);

  const curriculum = getCurriculum(pathSlug);
  const phase = curriculum?.phases.find((item) => item.slug === phaseSlug) ?? defaultPhase(pathSlug);
  const available = firstAvailableModule(pathSlug, !pro);
  const status = available && progress ? (progress.projects[available.project.slug] ?? "not-started") : "not-started";
  if (!curriculum || !phase) return null;
  const ready = phase.modules.filter((item) => item.status === "available").length;
  const isLocked = (item: { modules: { tier: string }[] }) => !pro && item.modules.some((pathModule) => pathModule.tier === "pro");
  const phaseLocked = isLocked(phase);

  return (
    <div className="min-[1280px]:mx-auto min-[1280px]:w-full min-[1280px]:max-w-[1420px]">
      <Link href="/path" className={`inline-flex h-9 items-center text-sm font-medium text-accent hover:underline ${focusRing}`}>
        ← All learning paths
      </Link>
      <div className="mt-4 flex flex-col gap-8 min-[760px]:flex-row min-[760px]:items-start min-[760px]:gap-10">
      <nav
        aria-label={curriculum.title}
        className="min-w-0 min-[760px]:sticky min-[760px]:top-[calc(var(--bar-height)+8px)] min-[760px]:w-[260px] min-[760px]:shrink-0 min-[760px]:self-start"
      >
        <p className="mb-3 text-xs font-medium tracking-[0.08em] text-muted uppercase">{curriculum.title}</p>
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 min-[760px]:mx-0 min-[760px]:flex-col min-[760px]:overflow-visible min-[760px]:px-0 min-[760px]:pb-0">
          {curriculum.phases.map((item) => {
            const active = item.slug === phase.slug;
            return (
              <Link
                key={item.slug}
                href={phasePath(pathSlug, item.slug)}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-12 shrink-0 items-center gap-3 rounded-[10px] px-3 py-2 text-sm font-medium whitespace-nowrap motion-safe:transition-colors min-[760px]:whitespace-normal ${focusRing} ${
                  active ? "bg-selected text-accent" : "bg-surface text-foreground hover:bg-hover"
                }`}
              >
                <span className="w-4 shrink-0 text-xs tabular-nums">{item.number}</span>
                <PathIcon name={item.icon} className="h-5 w-5 shrink-0" />
                {item.shortName}
                {isLocked(item) ? (
                  <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-raised px-2 py-0.5 text-[11px] font-semibold text-muted">
                    <Lock className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                    Pro
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="flex min-w-0 flex-1 flex-col gap-6 min-[760px]:max-w-[760px]">
        {available ? (
          <div className="min-[1280px]:hidden">
            <AvailableCard project={available.project} moduleNumber={available.module.number} status={status} />
          </div>
        ) : null}
        <section>
          <p className="text-xs font-medium tracking-[0.08em] text-muted uppercase">Phase {phase.number}</p>
          <h1 className="mt-2 text-[28px] leading-tight font-bold">{phase.title}</h1>
          <p className="mt-2 text-base text-muted">{phase.modules.length} modules</p>
          <p className="mt-2 text-sm text-muted">
            {ready} of {phase.modules.length} modules available
          </p>
          {phaseLocked ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/40 bg-surface p-4">
              <p className="flex items-center gap-2 text-sm text-foreground">
                <Lock className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
                Phase {phase.number} is part of HackLynx Pro. Your free account includes phase 1.
              </p>
              <Link href="/pricing" className={`text-sm font-semibold text-accent hover:underline ${focusRing}`}>
                See Pro pricing
              </Link>
            </div>
          ) : null}
          <div className="mt-6">
            <Roadmap key={phase.slug} pathSlug={pathSlug} phase={phase} progress={progress} contentKeys={contentKeys} />
          </div>
        </section>
      </div>
      {available ? (
        <PathSidePanel
          project={available.project}
          moduleNumber={available.module.number}
          status={status}
          phases={curriculum.phases.length}
          modules={curriculum.moduleCount}
        />
      ) : null}
      </div>
    </div>
  );
}
