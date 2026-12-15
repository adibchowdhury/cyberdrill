"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

type Playback = {
  active: boolean;
  reduced: boolean;
};

const PlaybackContext = createContext<Playback>({
  active: false,
  reduced: false,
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

export function VisualFrame({
  title,
  caption,
  description,
  plain = false,
  children,
}: {
  title: string;
  caption: string;
  description: string;
  /** Sit on the page with no card around it. */
  plain?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const titleId = useId();
  const descId = useId();
  const [active, setActive] = useState(false);
  const reduced = useSyncExternalStore(subscribeReduced, reducedSnapshot, reducedServerSnapshot);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setActive(entry.isIntersecting), { threshold: 0.15 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <PlaybackContext.Provider value={{ active, reduced }}>
      <figure
        ref={ref}
        aria-labelledby={titleId}
        aria-describedby={descId}
        className={plain ? "mt-8 mb-2 w-full min-w-0" : "mt-6 w-full min-w-0 rounded-xl border border-line bg-surface p-4"}
      >
        <p id={titleId} className={`text-sm font-semibold text-foreground ${plain ? "text-center" : ""}`}>
          {title}
        </p>
        <p id={descId} className="sr-only">
          {description}
        </p>
        <div className="mt-3 min-w-0">{children}</div>
        {caption ? <figcaption className="mt-3 text-[13px] leading-5 text-muted">{caption}</figcaption> : null}
      </figure>
    </PlaybackContext.Provider>
  );
}
