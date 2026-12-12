"use client";

import Link from "next/link";
import { Clock } from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode, type RefObject } from "react";
import type { Path, PathIllustration } from "@/lib/path/paths";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

function subscribeReduced(onChange: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function reducedSnapshot() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function channel(hex: string, index: number) {
  const value = Number.parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16) / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string) {
  return 0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2);
}

function ink(hex: string) {
  const paint = luminance(hex);
  const dark = luminance("#18181b");
  const darkRatio = (Math.max(paint, dark) + 0.05) / (Math.min(paint, dark) + 0.05);
  const lightRatio = (Math.max(paint, 1) + 0.05) / (Math.min(paint, 1) + 0.05);
  return darkRatio >= lightRatio ? "#18181b" : "#ffffff";
}

function useCardMotion(enabled: boolean) {
  const ref = useRef<HTMLElement | null>(null);
  const [active, setActive] = useState(false);
  const reduced = useSyncExternalStore(subscribeReduced, reducedSnapshot, () => false);

  useEffect(() => {
    if (!enabled) return;
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setActive(entry.isIntersecting), { threshold: 0.25 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled]);

  return { ref, reduced, paused: !active, motion: enabled && !reduced };
}

function Pulse({ path, delay = "0s", duration = "2.2s" }: { path: string; delay?: string; duration?: string }) {
  return (
    <circle r="2.5" fill="#ffffff" opacity="0">
      <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.12;0.88;1" dur={duration} begin={delay} repeatCount="indefinite" />
      <animateMotion dur={duration} begin={delay} repeatCount="indefinite" path={path} />
    </circle>
  );
}

function PathArt({ id, size, motion, paused }: { id: PathIllustration; size: number; motion: boolean; paused: boolean }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const clipId = `shield-${useId().replace(/:/g, "")}`;

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !motion) return;
    if (paused) svg.pauseAnimations();
    else svg.unpauseAnimations();
  }, [motion, paused]);

  let drawing: ReactNode = null;
  if (id === "windows") {
    drawing = (
      <>
        <rect x="16" y="6" width="88" height="56" rx="6" />
        <path d="M16 20h88" />
        <rect x="24" y="28" width="26" height="24" rx="2" />
        <path className={motion ? "path-line" : undefined} pathLength={motion ? 1 : undefined} d="M58 30h36" />
        <path className={motion ? "path-line path-line-2" : undefined} pathLength={motion ? 1 : undefined} d="M58 40h36" />
        <path className={motion ? "path-line path-line-3" : undefined} pathLength={motion ? 1 : undefined} d="M58 50h22" />
        <path d="M60 62v10M44 74h32" />
      </>
    );
  } else if (id === "network") {
    drawing = (
      <>
        <path d="M60 26 24 58M60 26v32M60 26l36 32" />
        <circle cx="60" cy="16" r="8" />
        <circle cx="24" cy="68" r="8" />
        <circle cx="60" cy="68" r="8" />
        <circle cx="96" cy="68" r="8" />
        {motion ? (
          <>
            <Pulse path="M60 26 L24 58" />
            <Pulse path="M60 26 L60 58" delay="0.4s" />
            <Pulse path="M60 26 L96 58" delay="0.8s" />
          </>
        ) : null}
      </>
    );
  } else if (id === "linux") {
    drawing = (
      <>
        <rect x="14" y="14" width="92" height="60" rx="6" />
        <path d="M14 30h92" />
        <circle cx="26" cy="22" r="1.7" fill="currentColor" stroke="none" />
        <circle cx="34" cy="22" r="1.7" fill="currentColor" stroke="none" />
        <circle cx="42" cy="22" r="1.7" fill="currentColor" stroke="none" />
        {motion ? null : <path d="M30 46l12 8-12 8M50 62h18" />}
      </>
    );
  } else if (id === "cybersecurity") {
    drawing = (
      <>
        <defs>
          <clipPath id={clipId}>
            <path d="M60 8 94 20v22c0 18-14 30-34 38-20-8-34-20-34-38V20Z" />
          </clipPath>
        </defs>
        <path d="M60 8 94 20v22c0 18-14 30-34 38-20-8-34-20-34-38V20Z" />
        {motion ? (
          <g clipPath={`url(#${clipId})`}>
            <rect className="path-sweep" x="8" y="6" width="16" height="78" fill="#ffffff" />
          </g>
        ) : null}
        <rect x="48" y="44" width="24" height="18" rx="3" />
        <path d="M54 44v-6a6 6 0 0 1 12 0v6" />
      </>
    );
  } else {
    drawing = (
      <>
        <path d="M46 46h34a12 12 0 0 0 1-24 16 16 0 0 0-30-5 11 11 0 0 0-5 29Z" />
        <path d="M60 48v12M35 70h20M65 70h20" />
        <circle cx="30" cy="70" r="5" />
        <circle cx="60" cy="70" r="5" />
        <circle cx="90" cy="70" r="5" />
        {motion ? (
          <>
            <Pulse path="M60 48 L60 65" duration="1.8s" />
            <Pulse path="M55 70 L35 70" delay="0.65s" duration="1.8s" />
            <Pulse path="M65 70 L85 70" delay="0.65s" duration="1.8s" />
          </>
        ) : null}
      </>
    );
  }

  return (
    <div className="path-art relative" data-paused={paused ? "true" : "false"} style={{ width: size, color: "currentColor" }}>
      <svg ref={svgRef} viewBox="0 0 120 88" className="h-auto w-full" aria-hidden="true" {...stroke}>
        {drawing}
      </svg>
      {motion && id === "linux" ? (
        <p className="pointer-events-none absolute top-[42%] left-[13%] font-mono text-[9px] leading-none" aria-hidden="true">
          <span className="path-typed">sudo systemctl status</span>
          <span className="path-cursor ml-px inline-block h-[0.9em] w-[0.45em] translate-y-px bg-current" />
        </p>
      ) : null}
    </div>
  );
}

function Band({
  path,
  tall,
  motion,
  paused,
  large = false,
}: {
  path: Path;
  tall: boolean;
  motion: boolean;
  paused: boolean;
  large?: boolean;
}) {
  return (
    <div
      className={`relative overflow-hidden ${large ? "h-[280px] min-[1024px]:h-[360px]" : tall ? "h-[200px]" : "h-[110px] saturate-[0.6]"}`}
      style={{
        background: `radial-gradient(ellipse at center, color-mix(in srgb, ${path.color} 70%, #27272a) 0%, color-mix(in srgb, ${path.color} 26%, #27272a) 48%, #27272a 78%)`,
      }}
    >
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `linear-gradient(to right, color-mix(in srgb, ${path.color} 42%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, ${path.color} 42%, transparent) 1px, transparent 1px)`,
          backgroundSize: tall ? "22px 22px" : "18px 18px",
        }}
        aria-hidden="true"
      />
      <div
        className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl ${tall ? "path-glow h-44 w-44" : "h-24 w-24 opacity-40"}`}
        style={{ backgroundColor: path.color }}
        aria-hidden="true"
      />
      <div
        className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#18181b]/50 blur-xl ${tall ? "h-28 w-36" : "h-16 w-20"}`}
        aria-hidden="true"
      />
      <div className="relative grid h-full place-items-center" style={{ color: path.color }}>
        <PathArt id={path.illustration} size={large ? 220 : tall ? 160 : 90} motion={motion} paused={paused || !tall} />
      </div>
      <div
        className="absolute inset-x-0 bottom-0 h-px"
        style={{ background: `linear-gradient(to right, transparent, ${path.color}, transparent)` }}
        aria-hidden="true"
      />
    </div>
  );
}

export function PathArtwork({ path, large = false }: { path: Path; large?: boolean }) {
  const { ref, paused, motion } = useCardMotion(path.status === "available");
  return (
    <div ref={ref as RefObject<HTMLDivElement>} className="overflow-hidden rounded-xl border border-line bg-surface">
      <Band path={path} tall motion={motion} paused={paused} large={large} />
    </div>
  );
}

export function PathMark({ illustration, size = 96 }: { illustration: PathIllustration; size?: number }) {
  return <PathArt id={illustration} size={size} motion={false} paused />;
}

export function PathCard({
  path,
  href,
  phases,
  modules,
  lessons,
  published,
}: {
  path: Path;
  href: string;
  phases: number;
  modules: number;
  lessons: number;
  published: number;
}) {
  const featured = path.status === "available";
  const { ref, paused, motion } = useCardMotion(featured);
  const titleId = `${path.slug}-title`;
  const publishedWidth = lessons === 0 ? 0 : Math.min(100, Math.round((published / lessons) * 100));
  const band = <Band path={path} tall={featured} motion={motion} paused={paused} />;

  if (!featured) {
    return (
      <article ref={ref as RefObject<HTMLElement>} className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface">
        {band}
        <div className="flex flex-1 flex-col px-5 pt-4 pb-5">
          <h3 id={titleId} className="text-lg font-semibold text-foreground">
            {path.title}
          </h3>
          <p className="mt-1 line-clamp-1 text-sm leading-6 text-muted">{path.description}</p>
          <p className="mt-4 inline-flex w-fit items-center gap-1.5 rounded-full border border-line bg-background px-2.5 py-1 text-xs font-medium text-muted">
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Coming soon
          </p>
        </div>
      </article>
    );
  }

  return (
    <div ref={ref as RefObject<HTMLDivElement>} className="h-full">
      <Link
        href={href}
        aria-labelledby={titleId}
        style={{ "--path-color": path.color } as CSSProperties}
        className={`path-card-frame block h-full rounded-2xl p-px ${focusRing}`}
      >
        <div className="flex h-full flex-col overflow-hidden rounded-[15px] bg-surface">
          {band}
          <div className="flex flex-1 flex-col px-6 pt-6 pb-6">
            <h3 id={titleId} className="text-[22px] font-semibold text-foreground">
              {path.title}
            </h3>
            <p className="mt-2 text-[15px] leading-6 text-muted">{path.description}</p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {path.topics.map((topic) => (
                <li key={topic}>
                  <span
                    className="inline-flex rounded-full border px-2.5 py-1 text-xs font-medium"
                    style={{
                      color: `color-mix(in srgb, ${path.color} 72%, white)`,
                      backgroundColor: `color-mix(in srgb, ${path.color} 16%, #18181b)`,
                      borderColor: `color-mix(in srgb, ${path.color} 40%, transparent)`,
                    }}
                  >
                    {topic}
                  </span>
                </li>
              ))}
            </ul>
            <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-foreground">
              <li>{phases} phases</li>
              <li>{modules} modules</li>
              <li>{published} lessons live</li>
            </ul>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-background" aria-hidden="true">
              <div className="h-full rounded-full" style={{ width: `${publishedWidth}%`, backgroundColor: path.color }} />
            </div>
            <p className="mt-2 text-xs text-muted">
              Lessons published: {published} of {lessons}
            </p>
            <div className="mt-auto pt-6">
              <span
                className="inline-flex h-10 items-center justify-center rounded-lg px-4 text-sm font-semibold"
                style={{ backgroundColor: path.color, color: ink(path.color) }}
              >
                Explore path →
              </span>
            </div>
          </div>
        </div>
      </Link>
    </div>
  );
}
