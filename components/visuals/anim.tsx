"use client";

import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { usePlayback, VisualFrame } from "@/components/visuals/frame";
import { GlyphShape, type GlyphName } from "@/components/visuals/glyphs";

/*
 * Shared pieces for animated lesson diagrams.
 *
 * AnimatedFigure draws a centered SVG with a short colour legend under it,
 * and nothing else: no card, no buttons. Motion is SVG animation (SMIL), so it
 * runs without JavaScript timers; it stops for reduced motion and pauses while
 * the diagram is off screen.
 *
 * Inside it, Show, Move and Pulse place things on one shared timeline: a loop
 * of `loop` seconds that repeats forever. Times are seconds into that loop.
 */

export const COLORS = {
  blue: "#60a5fa",
  amber: "#fbbf24",
  green: "#4ade80",
  pink: "#e879f9",
  red: "#f87171",
  cyan: "#22d3ee",
  orange: "#fb923c",
  violet: "#a78bfa",
} as const;

export const INK = {
  text: "#f4f4f5",
  muted: "#a1a1aa",
  faint: "#71717a",
  line: "#52525b",
  box: "#202024",
  boxEdge: "#3f3f46",
  page: "#18181b",
  icon: "#93c5fd",
} as const;

export type LegendItem = { color: string; label: string };

const NARROW_BELOW = 560;

type Timeline = { loop: number; glow: string };
const TimelineContext = createContext<Timeline>({ loop: 8, glow: "" });

export function useTimeline() {
  return useContext(TimelineContext);
}

function useNarrow(ref: React.RefObject<HTMLElement | null>) {
  const [narrow, setNarrow] = useState(false);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const update = () => setNarrow(node.clientWidth < NARROW_BELOW);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  return narrow;
}

export function AnimatedFigure({
  title,
  description,
  legend = [],
  size,
  loop = 8,
  children,
}: {
  title: string;
  /** What the animation shows, for screen readers, in one or two sentences. */
  description: string;
  legend?: LegendItem[];
  /** viewBox width and height for desktop and for phones. */
  size: { wide: [number, number]; narrow?: [number, number] };
  /** Length of the shared timeline in seconds. */
  loop?: number;
  children: (narrow: boolean) => ReactNode;
}) {
  return (
    <VisualFrame plain title={title} caption="" description={description}>
      <FigureBody legend={legend} size={size} loop={loop}>
        {children}
      </FigureBody>
    </VisualFrame>
  );
}

function FigureBody({
  legend,
  size,
  loop,
  children,
}: {
  legend: LegendItem[];
  size: { wide: [number, number]; narrow?: [number, number] };
  loop: number;
  children: (narrow: boolean) => ReactNode;
}) {
  const { active, reduced } = usePlayback();
  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const measured = useNarrow(box);
  const narrow = measured && Boolean(size.narrow);
  const glow = `glow-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  const still = reduced || !active;
  useEffect(() => {
    const node = svg.current;
    if (!node) return;
    if (still) node.pauseAnimations();
    else node.unpauseAnimations();
  }, [still, narrow]);

  const [width, height] = narrow && size.narrow ? size.narrow : size.wide;
  const seen = new Set<string>();
  const items = legend.filter((item) => (seen.has(item.label) ? false : (seen.add(item.label), true)));

  return (
    <div ref={box} className="min-w-0">
      <svg
        ref={svg}
        key={narrow ? "narrow" : "wide"}
        viewBox={`0 0 ${width} ${height}`}
        className="mx-auto block h-auto w-full"
        style={{ maxWidth: width }}
        aria-hidden="true"
        fontFamily="var(--font-sans)"
      >
        <defs>
          <filter id={glow} x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <TimelineContext.Provider value={{ loop, glow }}>{children(narrow)}</TimelineContext.Provider>
      </svg>
      {items.length ? (
        <ul className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1.5">
          {items.map((item) => (
            <li key={item.label} className="flex items-center gap-2 text-[13px] text-muted">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: item.color, boxShadow: `0 0 8px ${item.color}` }} />
              {item.label}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const k = (value: number) => clamp(value).toFixed(4);

/** Visible from `from` to `to` seconds in the loop, hidden the rest of the time. */
export function Show({ from, to, children }: { from: number; to: number; children: ReactNode }) {
  const { loop } = useTimeline();
  if (from <= 0 && to >= loop) return <g>{children}</g>;
  return (
    <g opacity={0}>
      <animate
        attributeName="opacity"
        dur={`${loop}s`}
        repeatCount="indefinite"
        calcMode="discrete"
        values="0;1;0;0"
        keyTimes={`0;${k(from / loop)};${k(to / loop)};1`}
      />
      {children}
    </g>
  );
}

export type Point = { x: number; y: number };

export function pathLength(points: Point[]) {
  let length = 0;
  for (let i = 1; i < points.length; i += 1) length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return length;
}

/** Travels along `points` from `from` to `to` seconds, at a steady speed; hidden otherwise. */
export function Move({
  points,
  from,
  to,
  children,
  hold = 0,
}: {
  points: Point[];
  from: number;
  to: number;
  children: ReactNode;
  /** Stay visible this many seconds at the end. */
  hold?: number;
}) {
  const { loop } = useTimeline();
  const d = `M${points.map((p) => `${p.x},${p.y}`).join(" L")}`;
  const a = k(from / loop);
  const b = k(to / loop);
  const c = k((to + hold) / loop);
  return (
    <g opacity={0}>
      <animate attributeName="opacity" dur={`${loop}s`} repeatCount="indefinite" calcMode="discrete" values="0;1;0;0" keyTimes={`0;${a};${c};1`} />
      <g>
        <animateMotion dur={`${loop}s`} repeatCount="indefinite" path={d} keyPoints="0;0;1;1" keyTimes={`0;${a};${b};1`} calcMode="linear" />
        {children}
      </g>
    </g>
  );
}

/** A glowing dot, the standard packet. */
export function Dot({ color, r = 5.5, text, glow = true }: { color: string; r?: number; text?: string; glow?: boolean }) {
  const { glow: filter } = useTimeline();
  const radius = text ? Math.max(r, 8.5) : r;
  return (
    <>
      <circle r={radius} fill={color} filter={glow ? `url(#${filter})` : undefined} />
      {text ? (
        <text y={3.6} textAnchor="middle" fontSize={10} fontWeight={800} fill="#0b0b0e">
          {text}
        </text>
      ) : null}
    </>
  );
}

/** A packet with a short fading trail. */
export function Packet({ points, from, to, color, text, hold = 0 }: { points: Point[]; from: number; to: number; color: string; text?: string; hold?: number }) {
  const lag = Math.min(0.09, (to - from) / 8);
  return (
    <>
      {text ? null : (
        <>
          <Move points={points} from={from + lag * 2} to={to + lag * 2}>
            <circle r={3} fill={color} fillOpacity={0.25} />
          </Move>
          <Move points={points} from={from + lag} to={to + lag}>
            <circle r={4} fill={color} fillOpacity={0.5} />
          </Move>
        </>
      )}
      <Move points={points} from={from} to={to} hold={hold}>
        <Dot color={color} text={text} />
      </Move>
    </>
  );
}

/** A ring that flashes outwards at `at` seconds: something just arrived. */
export function Pulse({ x, y, at, color, r = 24 }: { x: number; y: number; at: number; color: string; r?: number }) {
  const { loop } = useTimeline();
  const span = 0.7;
  const a = k(at / loop);
  const b = k((at + span) / loop);
  return (
    <circle cx={x} cy={y} r={r} fill="none" stroke={color} strokeWidth={2.5} opacity={0}>
      <animate attributeName="opacity" dur={`${loop}s`} repeatCount="indefinite" values="0;0;0.9;0;0" keyTimes={`0;${a};${a};${b};1`} />
      <animate attributeName="r" dur={`${loop}s`} repeatCount="indefinite" values={`${r};${r};${r};${r + 14};${r + 14}`} keyTimes={`0;${a};${a};${b};1`} />
    </circle>
  );
}

/** A red cross shown at `at` seconds: a packet dropped or refused here. */
export function Cross({ x, y, at, span = 1.1 }: { x: number; y: number; at: number; span?: number }) {
  return (
    <Show from={at} to={at + span}>
      <g transform={`translate(${x} ${y})`}>
        <circle r={11} fill={COLORS.red} />
        <path d="M-4.5 -4.5 L4.5 4.5 M4.5 -4.5 L-4.5 4.5" stroke="#ffffff" strokeWidth={2.4} strokeLinecap="round" />
      </g>
    </Show>
  );
}

/** A small rounded label. */
export function Tag({
  x,
  y,
  text,
  color = INK.muted,
  anchor = "middle",
  mono = false,
  size = 11,
}: {
  x: number;
  y: number;
  text: string;
  color?: string;
  anchor?: "start" | "middle" | "end";
  mono?: boolean;
  size?: number;
}) {
  const width = text.length * size * (mono ? 0.62 : 0.56) + 14;
  const left = anchor === "middle" ? x - width / 2 : anchor === "end" ? x - width : x;
  return (
    <g>
      <rect x={left} y={y - size + 1} width={width} height={size + 9} rx={(size + 9) / 2} fill={INK.page} stroke={color} strokeOpacity={0.7} />
      <text
        x={left + width / 2}
        y={y + 3.5}
        textAnchor="middle"
        fontSize={size}
        fontWeight={600}
        fill={color}
        style={mono ? { fontFamily: "var(--font-mono)" } : undefined}
      >
        {text}
      </text>
    </g>
  );
}

/** Plain text with a dark outline, so it stays readable over lines. */
export function Label({
  x,
  y,
  text,
  size = 11.5,
  weight = 600,
  color = INK.text,
  anchor = "middle",
  mono = false,
}: {
  x: number;
  y: number;
  text: string;
  size?: number;
  weight?: number;
  color?: string;
  anchor?: "start" | "middle" | "end";
  mono?: boolean;
}) {
  return (
    <text
      x={x}
      y={y}
      textAnchor={anchor}
      fontSize={size}
      fontWeight={weight}
      fill={color}
      stroke={INK.page}
      strokeWidth={4}
      paintOrder="stroke"
      strokeLinejoin="round"
      style={mono ? { fontFamily: "var(--font-mono)" } : undefined}
    >
      {text}
    </text>
  );
}

/** A device: rounded box, icon, label and an optional second line. */
export function Device({
  x,
  y,
  glyph,
  label,
  detail,
  mono = false,
  color = INK.icon,
}: {
  x: number;
  y: number;
  glyph: GlyphName;
  label?: string;
  detail?: string;
  mono?: boolean;
  color?: string;
}) {
  return (
    <g>
      <rect x={x - 26} y={y - 21} width={52} height={42} rx={11} fill={INK.box} stroke={INK.boxEdge} strokeWidth={1.5} />
      <g transform={`translate(${x - 20.4} ${y - 13.6}) scale(0.85)`} fill="none" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
        <GlyphShape name={glyph} />
      </g>
      {label ? <Label x={x} y={y + 36} text={label} /> : null}
      {detail ? <Label x={x} y={y + 50} text={detail} size={10} weight={500} color={INK.muted} mono={mono} /> : null}
    </g>
  );
}

/** Highlight a rectangle from `from` to `to` seconds: a coloured fill and border fade in. */
export function Glow({ x, y, w, h, from, to, color, rx = 8 }: { x: number; y: number; w: number; h: number; from: number; to: number; color: string; rx?: number }) {
  return (
    <Show from={from} to={to}>
      <rect x={x} y={y} width={w} height={h} rx={rx} fill={color} fillOpacity={0.16} stroke={color} strokeWidth={2} />
    </Show>
  );
}
