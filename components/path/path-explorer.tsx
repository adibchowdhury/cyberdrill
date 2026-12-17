"use client";

import Link from "next/link";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight, Lock } from "lucide-react";
import { PathMark } from "@/components/path/path-card";
import type { PathIllustration } from "@/lib/path/paths";

export type ExplorerPath = {
  slug: string;
  title: string;
  shortTitle: string;
  color: string;
  illustration: PathIllustration;
  href: string;
  modules: number;
  lessons: number;
  published: number;
  phases: { number: number; title: string; modules: number; free: boolean }[];
};

/** The /path hero: pick a path on the tabs and see its phases, which are free and which are Pro. */
export function PathExplorer({ paths }: { paths: ExplorerPath[] }) {
  const [selected, setSelected] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const baseId = useId();
  const path = paths[selected];
  if (!path) return null;
  const publishedWidth = path.lessons === 0 ? 0 : Math.min(100, Math.round((path.published / path.lessons) * 100));

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const last = paths.length - 1;
    let next: number | null = null;
    if (event.key === "ArrowRight") next = selected === last ? 0 : selected + 1;
    if (event.key === "ArrowLeft") next = selected === 0 ? last : selected - 1;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = last;
    if (next === null) return;
    event.preventDefault();
    setSelected(next);
    tabs.current[next]?.focus();
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl shadow-black/40">
      <div className="flex items-center gap-2 border-b border-line bg-background/60 px-4 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-[#3f3f46]" aria-hidden="true" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#3f3f46]" aria-hidden="true" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#3f3f46]" aria-hidden="true" />
        <p className="ml-2 text-xs font-medium text-muted">Learning paths</p>
      </div>

      <div role="tablist" aria-label="Learning paths" className="flex gap-1 overflow-x-auto border-b border-line px-3 py-2">
        {paths.map((item, index) => {
          const active = index === selected;
          return (
            <button
              key={item.slug}
              ref={(node) => {
                tabs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${index}`}
              aria-selected={active}
              aria-controls={`${baseId}-panel`}
              tabIndex={active ? 0 : -1}
              onClick={() => setSelected(index)}
              onKeyDown={onKeyDown}
              className={`inline-flex h-8 shrink-0 items-center gap-2 rounded-lg px-3 text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-accent motion-safe:transition-colors ${
                active ? "bg-raised text-foreground" : "text-muted hover:bg-raised hover:text-foreground"
              }`}
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} aria-hidden="true" />
              {item.shortTitle}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" id={`${baseId}-panel`} aria-labelledby={`${baseId}-tab-${selected}`} className="p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <div className="shrink-0" style={{ color: path.color }}>
            <PathMark illustration={path.illustration} size={56} />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-foreground">{path.title}</h2>
            <p className="text-sm text-muted">
              {path.phases.length} phases · {path.modules} modules
            </p>
          </div>
        </div>

        <ol className="relative mt-5 space-y-1.5">
          {path.phases.map((phase) => (
            <li key={phase.number} className="flex items-center gap-3 rounded-lg px-2 py-1.5">
              <span
                className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-xs font-semibold"
                style={{
                  color: `color-mix(in srgb, ${path.color} 80%, white)`,
                  backgroundColor: `color-mix(in srgb, ${path.color} 18%, #18181b)`,
                }}
              >
                {phase.number}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm text-foreground">{phase.title}</span>
              <span className="hidden shrink-0 text-xs text-muted sm:inline">{phase.modules} modules</span>
              {phase.free ? (
                <span className="w-12 shrink-0 rounded-md bg-primary/15 py-0.5 text-center text-[10px] font-semibold tracking-wide text-accent uppercase">
                  Free
                </span>
              ) : (
                <span className="inline-flex w-12 shrink-0 items-center justify-center gap-1 rounded-md border border-line py-0.5 text-[10px] font-semibold tracking-wide text-muted uppercase">
                  <Lock className="h-2.5 w-2.5" strokeWidth={2} aria-hidden="true" />
                  Pro
                </span>
              )}
            </li>
          ))}
        </ol>

        <div className="mt-5 border-t border-line pt-4">
          <div className="flex items-center justify-between gap-3 text-xs text-muted">
            <span>Lessons published</span>
            <span>
              {path.published} of {path.lessons}
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-background" aria-hidden="true">
            <div className="h-full rounded-full" style={{ width: `${publishedWidth}%`, backgroundColor: path.color }} />
          </div>
          <Link
            href={path.href}
            className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-accent outline-none hover:text-accent-hover focus-visible:ring-2 focus-visible:ring-accent"
          >
            Open {path.title}
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
