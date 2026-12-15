"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

type Playback = {
  active: boolean;
  reduced: boolean;
  replayKey: number;
};

const PlaybackContext = createContext<Playback>({
  active: false,
  reduced: false,
  replayKey: 0,
});

function subscribeReduced(onChange: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function reducedSnapshot() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function reducedServerSnapshot() {
  return false;
}

export function usePlayback() {
  return useContext(PlaybackContext);
}

export const buttonClass =
  "cursor-pointer rounded-md border border-line bg-background px-3 py-1.5 text-[13px] font-medium text-foreground hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed disabled:opacity-40 min-h-11";

export const fieldClass =
  "mt-1 w-full rounded-md border border-line bg-background px-2 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

export function ChoiceButton({
  pressed,
  onClick,
  children,
  className = "",
}: {
  pressed?: boolean;
  onClick: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`${buttonClass} text-left ${pressed ? "border-accent bg-selected" : ""} ${className}`}
    >
      {children}
    </button>
  );
}

export function Detail({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "danger" | "success" | "warning" }) {
  const toneClass =
    tone === "danger"
      ? "border-danger text-danger"
      : tone === "success"
        ? "border-success text-success-text"
        : tone === "warning"
          ? "border-warning text-warning-text"
          : "border-line text-foreground";
  return <div className={`rounded-lg border bg-background px-3 py-2 text-[13px] leading-5 ${toneClass}`}>{children}</div>;
}

export function StepControls({
  step,
  total,
  onBack,
  onNext,
  playing,
  onTogglePlay,
  playDisabled = false,
}: {
  step: number;
  total: number;
  onBack: () => void;
  onNext: () => void;
  playing?: boolean;
  onTogglePlay?: () => void;
  playDisabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={buttonClass} onClick={onBack} disabled={step <= 0}>
        Back
      </button>
      <button type="button" className={buttonClass} onClick={onNext} disabled={step >= total - 1}>
        Next
      </button>
      {onTogglePlay ? (
        <button type="button" className={buttonClass} onClick={onTogglePlay} disabled={playDisabled}>
          {playing ? "Pause" : "Play"}
        </button>
      ) : null}
      <span className="text-[13px] text-muted">
        {step + 1} / {total}
      </span>
    </div>
  );
}

export function VisualFrame({
  title,
  caption,
  description,
  animated = false,
  plain = false,
  children,
}: {
  title: string;
  caption: string;
  description: string;
  animated?: boolean;
  /** Sit on the page with no card around it. */
  plain?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const titleId = useId();
  const descId = useId();
  const [active, setActive] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const reduced = useSyncExternalStore(subscribeReduced, reducedSnapshot, reducedServerSnapshot);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setActive(entry.isIntersecting), { threshold: 0.15 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <PlaybackContext.Provider value={{ active, reduced, replayKey }}>
      <figure
        ref={ref}
        aria-labelledby={titleId}
        aria-describedby={descId}
        className={plain ? "mt-8 mb-2 w-full min-w-0" : "mt-6 w-full min-w-0 rounded-xl border border-line bg-surface p-4"}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p id={titleId} className={`text-sm font-semibold text-foreground ${plain ? "w-full text-center" : ""}`}>
            {title}
          </p>
          {animated ? (
            <button type="button" className={buttonClass} onClick={() => setReplayKey((key) => key + 1)}>
              Replay
            </button>
          ) : null}
        </div>
        <p id={descId} className="sr-only">
          {description}
        </p>
        <div className="mt-3 min-w-0">{children}</div>
        {caption ? <figcaption className="mt-3 text-[13px] leading-5 text-muted">{caption}</figcaption> : null}
      </figure>
    </PlaybackContext.Provider>
  );
}
