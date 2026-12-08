"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PathIcon } from "@/components/path/icons";
import { AvailableCard, PathSidePanel } from "@/components/path/path-side-panel";
import { Roadmap } from "@/components/path/roadmap";
import { defaultPhase, firstAvailableModule, pathDomain, phases } from "@/lib/path/data";
import { getPathProgress, type PathProgress } from "@/lib/path/progress";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function LearningPath({ phaseSlug, contentKeys }: { phaseSlug: string; contentKeys: string[] }) {
  const [progress, setProgress] = useState<PathProgress>({ projects: {} });

  useEffect(() => {
    let current = true;
    void getPathProgress().then((next) => {
      if (current) setProgress(next);
    });
    return () => {
      current = false;
    };
  }, []);

  const phase = phases.find((item) => item.slug === phaseSlug) ?? defaultPhase();
  const available = firstAvailableModule();
  const status = available ? (progress.projects[available.project.slug] ?? "not-started") : "not-started";
  const ready = phase.modules.filter((item) => item.status === "available").length;

  return (
    <div className="flex flex-col gap-8 min-[760px]:flex-row min-[760px]:items-start min-[760px]:gap-10 min-[1280px]:mx-auto min-[1280px]:w-full min-[1280px]:max-w-[1420px]">
      <nav
        aria-label="Windows Administration"
        className="min-w-0 min-[760px]:sticky min-[760px]:top-[calc(4rem+1px)] min-[760px]:w-[260px] min-[760px]:shrink-0 min-[760px]:self-start"
      >
        <p className="mb-3 text-xs font-medium tracking-[0.08em] text-muted uppercase">{pathDomain.title}</p>
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 min-[760px]:mx-0 min-[760px]:flex-col min-[760px]:overflow-visible min-[760px]:px-0 min-[760px]:pb-0">
          {phases.map((item) => {
            const active = item.slug === phase.slug;
            return (
              <Link
                key={item.slug}
                href={`/path?phase=${item.slug}`}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-12 shrink-0 items-center gap-3 rounded-[10px] px-3 py-2 text-sm font-medium whitespace-nowrap motion-safe:transition-colors min-[760px]:whitespace-normal ${focusRing} ${
                  active ? "bg-selected text-accent" : "bg-surface text-foreground hover:bg-hover"
                }`}
              >
                <span className="w-4 shrink-0 text-xs tabular-nums">{item.number}</span>
                <PathIcon name={item.icon} className="h-5 w-5 shrink-0" />
                {item.shortName}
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
          <div className="mt-6">
            <Roadmap key={phase.slug} phase={phase} progress={progress} contentKeys={contentKeys} />
          </div>
        </section>
      </div>
      {available ? <PathSidePanel project={available.project} moduleNumber={available.module.number} status={status} /> : null}
    </div>
  );
}
