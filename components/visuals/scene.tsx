"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { buttonClass, usePlayback, VisualFrame } from "@/components/visuals/frame";
import { GlyphShape, type GlyphName } from "@/components/visuals/glyphs";

/*
 * NetworkScene: a picture of a network that a learner can watch.
 *
 * Devices are drawn where you place them, cables join them, and a packet
 * travels along the cables one step at a time. Each step explains what the
 * device just did, and can show what is inside the packet, with the fields
 * that changed at that hop highlighted.
 *
 * Give every device two positions: `wide` for desktop and `narrow` for phones.
 * Coordinates are in the matching viewBox (see `size`).
 */

export type ScenePoint = { x: number; y: number };

export type SceneNode = {
  id: string;
  glyph: GlyphName;
  label: string;
  /** A short second line, such as an IP address. */
  detail?: string;
  wide: ScenePoint;
  narrow: ScenePoint;
};

export type SceneLink = {
  from: string;
  to: string;
  /** Draw the cable dashed, for example a path across the internet. */
  dashed?: boolean;
};

export type SceneField = {
  label: string;
  value: string;
  /** Highlight this field: it changed at this step. */
  changed?: boolean;
};

export type SceneStep = {
  /** Where the packet is at the end of this step. */
  at: string;
  /** Where the packet travels from during this step. Leave out for a step where it stays put. */
  from?: string;
  /** Short words on the packet itself, such as "GET" or "Reply". */
  packet?: string;
  /** "request" packets are blue, "reply" packets are green, "blocked" are red. */
  tone?: "request" | "reply" | "blocked";
  title: string;
  text: string;
  /** What is inside the packet now. */
  fields?: SceneField[];
};

const TONE = {
  request: { fill: "var(--color-primary)", text: "#ffffff" },
  reply: { fill: "var(--color-success)", text: "#06210f" },
  blocked: { fill: "#ef4444", text: "#ffffff" },
} as const;

const NARROW_BELOW = 560;

// Labels get a thin outline in the card colour, so a cable passing behind them never cuts through the text.
const halo = { stroke: "var(--color-background)", strokeWidth: 4, paintOrder: "stroke", strokeLinejoin: "round" } as const;
const TRAVEL_MS = 900;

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

export function NetworkScene({
  title,
  caption,
  description,
  nodes,
  links,
  steps,
  size,
}: {
  title: string;
  caption: string;
  /** Read by screen readers: the whole story in one or two sentences. */
  description: string;
  nodes: SceneNode[];
  links: SceneLink[];
  steps: SceneStep[];
  size: { wide: [number, number]; narrow: [number, number] };
}) {
  return (
    <VisualFrame plain title={title} caption={caption} description={description}>
      <SceneBody nodes={nodes} links={links} steps={steps} size={size} />
    </VisualFrame>
  );
}

function SceneBody({
  nodes,
  links,
  steps,
  size,
}: {
  nodes: SceneNode[];
  links: SceneLink[];
  steps: SceneStep[];
  size: { wide: [number, number]; narrow: [number, number] };
}) {
  const { active, reduced } = usePlayback();
  const box = useRef<HTMLDivElement>(null);
  const narrow = useNarrow(box);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  // false while the packet sits at `from`, true once it has been sent on to `at`.
  const [arrived, setArrived] = useState(true);

  const last = steps.length - 1;
  const current = steps[step];
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const place = (id: string) => {
    const node = byId.get(id);
    if (!node) return { x: 0, y: 0 };
    return narrow ? node.narrow : node.wide;
  };

  // Move forward: show the packet at the start of its hop, then send it.
  function go(next: number, animate: boolean) {
    const target = Math.max(0, Math.min(last, next));
    setStep(target);
    setArrived(!(animate && !reduced && steps[target].from));
  }

  useEffect(() => {
    if (arrived) return;
    // Two frames, so the browser paints the start position before the transition.
    let second = 0;
    const first = window.requestAnimationFrame(() => {
      second = window.requestAnimationFrame(() => setArrived(true));
    });
    return () => {
      window.cancelAnimationFrame(first);
      window.cancelAnimationFrame(second);
    };
  }, [arrived, step]);

  useEffect(() => {
    if (!playing || !active) return;
    if (step >= last) {
      const stop = window.setTimeout(() => setPlaying(false), 0);
      return () => window.clearTimeout(stop);
    }
    const wait = (reduced ? 0 : TRAVEL_MS) + 1600 + current.text.length * 13;
    const id = window.setTimeout(() => go(step + 1, true), wait);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, active, step, reduced]);

  function togglePlay() {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (step >= last) go(0, false);
    setPlaying(true);
  }

  const [width, height] = narrow ? size.narrow : size.wide;
  const packetAt = place(arrived || !current.from ? current.at : current.from);
  const travelling = current.from && !reduced;
  const busy = new Set([current.at, current.from].filter(Boolean) as string[]);
  const tone = TONE[current.tone ?? "request"];
  const label = current.packet ?? "";
  const packetWidth = Math.max(32, label.length * 6.8 + 18);

  return (
    <div ref={box} className="min-w-0">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block h-auto w-full"
        style={{ maxWidth: width }}
        role="img"
        aria-label={`Step ${step + 1} of ${steps.length}: ${current.title}`}
      >
        {links.map((link) => {
          const a = place(link.from);
          const b = place(link.to);
          const hot =
            current.from !== undefined &&
            ((current.from === link.from && current.at === link.to) || (current.from === link.to && current.at === link.from));
          return (
            <line
              key={`${link.from}-${link.to}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={hot ? "var(--color-accent)" : "var(--color-muted)"}
              strokeOpacity={hot ? 1 : 0.45}
              strokeWidth={hot ? 3 : 2}
              strokeDasharray={link.dashed ? "6 6" : undefined}
              className={hot && !reduced ? "scene-flow" : undefined}
            />
          );
        })}

        {nodes.map((node) => {
          const { x, y } = narrow ? node.narrow : node.wide;
          const on = busy.has(node.id);
          return (
            <g key={node.id}>
              <rect
                x={x - 28}
                y={y - 22}
                width={56}
                height={44}
                rx={10}
                fill="var(--color-surface)"
                stroke={on ? "var(--color-accent)" : "var(--color-line)"}
                strokeWidth={on ? 2.5 : 1.5}
              />
              <g
                transform={`translate(${x - 21.6} ${y - 14.4}) scale(0.9)`}
                fill="none"
                stroke={on ? "var(--color-accent)" : "var(--color-foreground)"}
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <GlyphShape name={node.glyph} />
              </g>
              <text x={x} y={y + 37} textAnchor="middle" fontSize={12} fontWeight={600} fill="var(--color-foreground)" {...halo}>
                {node.label}
              </text>
              {node.detail ? (
                <text x={x} y={y + 51} textAnchor="middle" fontSize={10.5} fill="var(--color-muted)" style={{ fontFamily: "var(--font-mono)" }} {...halo}>
                  {node.detail}
                </text>
              ) : null}
            </g>
          );
        })}

        {label ? (
          <g
            style={{
              transform: `translate(${packetAt.x}px, ${packetAt.y - 35}px)`,
              transition: travelling && arrived ? `transform ${TRAVEL_MS}ms ease-in-out` : "none",
            }}
          >
            <rect x={-packetWidth / 2} y={-10} width={packetWidth} height={20} rx={10} fill={tone.fill} />
            <text y={3.8} textAnchor="middle" fontSize={10.5} fontWeight={700} fill={tone.text}>
              {label}
            </text>
          </g>
        ) : null}
      </svg>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className={buttonClass} onClick={togglePlay}>
          {playing ? "Pause" : step >= last ? "Play again" : step === 0 ? "Play" : "Resume"}
        </button>
        <button
          type="button"
          className={buttonClass}
          onClick={() => {
            setPlaying(false);
            go(step - 1, false);
          }}
          disabled={step <= 0}
        >
          Back
        </button>
        <button
          type="button"
          className={buttonClass}
          onClick={() => {
            setPlaying(false);
            go(step + 1, true);
          }}
          disabled={step >= last}
        >
          Next
        </button>
        <span className="text-[13px] text-muted">
          Step {step + 1} of {steps.length}
        </span>
      </div>

      <div className="mt-4 grid items-start gap-x-8 gap-y-4 min-[720px]:grid-cols-[1fr_15rem]">
        <div aria-live="polite" className="min-h-20 border-l-2 border-accent pl-3">
          <p className="text-sm font-semibold text-foreground">{current.title}</p>
          <p className="mt-1 text-[14px] leading-6 text-muted">{current.text}</p>
        </div>
        {current.fields ? (
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Inside the packet</p>
            <dl className="mt-1.5 space-y-1">
              {current.fields.map((field) => (
                <div key={field.label} className="grid grid-cols-[6.5rem_1fr] items-baseline gap-2">
                  <dt className="text-[12px] text-muted">{field.label}</dt>
                  <dd className={`font-mono text-[12.5px] [overflow-wrap:anywhere] ${field.changed ? "font-semibold text-accent" : "text-foreground"}`}>
                    {field.value}
                    {field.changed ? <span className="ml-1.5 font-sans text-[11px] font-medium">(changed)</span> : null}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}
      </div>
    </div>
  );
}
