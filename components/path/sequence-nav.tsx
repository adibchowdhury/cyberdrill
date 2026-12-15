"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type RefObject } from "react";
import { completeLesson } from "@/lib/progress/lessons";
import type { SequenceNeighbor } from "@/lib/path/sequence";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(target.closest("input, textarea, select, [contenteditable='true']"));
}

function useSequenceKeys(enabled: boolean, nav: RefObject<HTMLElement | null>, completeKey: string | null) {
  const router = useRouter();

  useEffect(() => {
    if (!enabled) return;
    function onKey(event: KeyboardEvent) {
      const bar = nav.current;
      // Cached route trees stay mounted with display:none, so only the bar on screen may navigate.
      if (!bar || bar.getClientRects().length === 0) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (isTyping(event.target)) return;
      let href = "";
      if (event.key === "ArrowLeft") href = bar.dataset.previous ?? "";
      if (event.key === "ArrowRight") {
        href = bar.dataset.next ?? "";
        if (href && completeKey) completeLesson(completeKey);
      }
      if (!href || href === window.location.pathname) return;
      event.preventDefault();
      router.push(href);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [completeKey, enabled, nav, router]);
}

export function SequenceNav({
  previous,
  next,
  placement,
  completeKey = null,
}: {
  previous: SequenceNeighbor | null;
  next: SequenceNeighbor | null;
  placement: "top" | "bottom";
  completeKey?: string | null;
}) {
  const navRef = useRef<HTMLElement>(null);
  useSequenceKeys(placement === "bottom", navRef, completeKey);
  const markComplete = completeKey ? () => completeLesson(completeKey) : undefined;
  if (!previous && !next) return null;

  if (placement === "top") {
    return (
      <nav aria-label="Previous and next, top of page" className="mt-3 flex items-center justify-between gap-3 text-sm">
        {previous ? (
          <Link href={previous.href} aria-label={`Previous: ${previous.label}`} className={`font-medium text-accent hover:underline ${focusRing}`}>
            ← Previous
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link href={next.href} aria-label={`Next: ${next.label}`} onClick={markComplete} className={`ml-auto font-medium text-accent hover:underline ${focusRing}`}>
            Next →
          </Link>
        ) : null}
      </nav>
    );
  }

  return (
    <nav
      ref={navRef}
      aria-label="Previous and next, end of page"
      data-previous={previous?.href ?? ""}
      data-next={next?.href ?? ""}
      className="mt-10 flex items-stretch justify-between gap-3"
    >
      {previous ? <SequenceButton direction="previous" page={previous} /> : <span className="flex-1" />}
      {next ? <SequenceButton direction="next" page={next} onNavigate={markComplete} /> : <span className="flex-1" />}
    </nav>
  );
}

function SequenceButton({ direction, page, onNavigate }: { direction: "previous" | "next"; page: SequenceNeighbor; onNavigate?: () => void }) {
  const next = direction === "next";
  return (
    <Link
      href={page.href}
      onClick={onNavigate}
      className={`flex min-h-20 min-w-0 flex-1 flex-col justify-center rounded-xl border border-line bg-surface px-4 py-3 hover:bg-hover ${focusRing} ${
        next ? "items-end text-right" : "items-start text-left"
      }`}
    >
      <span className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">{next ? "Next" : "Previous"}</span>
      {page.phaseName ? <span className="mt-2 text-xs font-medium text-accent">{page.phaseName}</span> : null}
      <span className="mt-1 text-sm font-semibold text-foreground">{page.label}</span>
    </Link>
  );
}
