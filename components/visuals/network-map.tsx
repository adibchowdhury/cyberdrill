"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { usePlayback, VisualFrame } from "@/components/visuals/frame";
import { GlyphShape, type GlyphName } from "@/components/visuals/glyphs";

/*
 * NetworkMap: an animated picture of a network.
 *
 * Devices sit where they would on a whiteboard sketch, inside shaded zones
 * (the office LAN, the internet), joined by cables. Several flows of traffic
 * move along the cables at once, on a loop, each in its own colour, with a
 * short legend saying what each colour is. There is no step text: the
 * picture does the explaining.
 *
 * Every node, zone and size has a `wide` layout for desktop and a `narrow`
 * layout for phones. Coordinates are in the matching viewBox.
 */

export type MapPoint = { x: number; y: number };
export type MapRect = { x: number; y: number; w: number; h: number };

export type MapNode = {
  id: string;
  glyph: GlyphName;
  label: string;
  wide: MapPoint;
  narrow: MapPoint;
};

export type MapLink = { from: string; to: string; wireless?: boolean };

export type MapZone = {
  label: string;
  tone: "lan" | "internet";
  wide: MapRect;
  narrow: MapRect;
};

export type MapFlow = {
  /** Device ids in order, from the sender to the receiver. */
  path: string[];
  color: string;
  /** What this traffic is, in a few words: shown in the legend. */
  label: string;
  /** Come back the same way, as a reply. */
  roundTrip?: boolean;
  /** Seconds to wait before the first packet sets off. */
  delay?: number;
};

const SPEED = 125; // viewBox units per second
const REST = 1.4; // seconds between one packet arriving home and the next leaving
const NARROW_BELOW = 560;

const ZONE = {
  lan: { fill: "rgba(96,165,250,0.07)", stroke: "rgba(96,165,250,0.35)", text: "#93c5fd" },
  internet: { fill: "rgba(192,132,252,0.07)", stroke: "rgba(192,132,252,0.35)", text: "#d8b4fe" },
} as const;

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

export function NetworkMap({
  title,
  description,
  nodes,
  links,
  zones = [],
  flows,
  size,
}: {
  title: string;
  /** Read by screen readers: what the animation shows, in one or two sentences. */
  description: string;
  nodes: MapNode[];
  links: MapLink[];
  zones?: MapZone[];
  flows: MapFlow[];
  size: { wide: [number, number]; narrow: [number, number] };
}) {
  return (
    <VisualFrame plain title={title} caption="" description={description}>
      <MapBody nodes={nodes} links={links} zones={zones} flows={flows} size={size} />
    </VisualFrame>
  );
}

function MapBody({
  nodes,
  links,
  zones,
  flows,
  size,
}: {
  nodes: MapNode[];
  links: MapLink[];
  zones: MapZone[];
  flows: MapFlow[];
  size: { wide: [number, number]; narrow: [number, number] };
}) {
  const { active, reduced } = usePlayback();
  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const narrow = useNarrow(box);
  const [paused, setPaused] = useState(false);
  const glowId = `glow-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  const still = reduced || paused || !active;
  useEffect(() => {
    const node = svg.current;
    if (!node) return;
    if (still) node.pauseAnimations();
    else node.unpauseAnimations();
  }, [still, narrow]);

  const byId = new Map(nodes.map((node) => [node.id, node]));
  const at = (id: string) => {
    const node = byId.get(id);
    if (!node) return { x: 0, y: 0 };
    return narrow ? node.narrow : node.wide;
  };
  const [width, height] = narrow ? size.narrow : size.wide;

  return (
    <div ref={box} className="min-w-0">
      <svg ref={svg} key={narrow ? "narrow" : "wide"} viewBox={`0 0 ${width} ${height}`} className="block h-auto w-full" style={{ maxWidth: width }} aria-hidden="true">
        <defs>
          <filter id={glowId} x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {zones.map((zone) => {
          const r = narrow ? zone.narrow : zone.wide;
          const tone = ZONE[zone.tone];
          return (
            <g key={zone.label}>
              <rect x={r.x} y={r.y} width={r.w} height={r.h} rx={16} fill={tone.fill} stroke={tone.stroke} strokeDasharray="5 5" />
              <text x={r.x + 12} y={r.y + 20} fontSize={10.5} fontWeight={700} letterSpacing={1} fill={tone.text}>
                {zone.label.toUpperCase()}
              </text>
            </g>
          );
        })}

        {links.map((link) => {
          const a = at(link.from);
          const b = at(link.to);
          return (
            <line
              key={`${link.from}-${link.to}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke="#71717a"
              strokeOpacity={link.wireless ? 0.7 : 0.55}
              strokeWidth={link.wireless ? 1.5 : 2.5}
              strokeDasharray={link.wireless ? "3 5" : undefined}
              strokeLinecap="round"
            />
          );
        })}

        {nodes.map((node) => {
          const { x, y } = narrow ? node.narrow : node.wide;
          return (
            <g key={node.id}>
              <rect x={x - 26} y={y - 21} width={52} height={42} rx={11} fill="#202024" stroke="#3f3f46" strokeWidth={1.5} />
              <g
                transform={`translate(${x - 20.4} ${y - 13.6}) scale(0.85)`}
                fill="none"
                stroke="#93c5fd"
                strokeWidth={1.9}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <GlyphShape name={node.glyph} />
              </g>
              <text
                x={x}
                y={y + 36}
                textAnchor="middle"
                fontSize={11.5}
                fontWeight={600}
                fill="var(--color-foreground)"
                stroke="var(--color-background)"
                strokeWidth={4}
                paintOrder="stroke"
                strokeLinejoin="round"
              >
                {node.label}
              </text>
            </g>
          );
        })}

        {flows.map((flow, index) => {
          const points = flow.path.map(at);
          const route = flow.roundTrip ? [...points, ...points.slice(0, -1).reverse()] : points;
          let length = 0;
          for (let i = 1; i < route.length; i += 1) length += Math.hypot(route[i].x - route[i - 1].x, route[i].y - route[i - 1].y);
          const travel = length / SPEED;
          const cycle = travel + REST;
          const moving = (travel / cycle).toFixed(4);
          const d = `M${route.map((p) => `${p.x},${p.y}`).join(" L")}`;
          const delay = flow.delay ?? index * 1.1;
          // The packet, then two fading copies just behind it: a short trail.
          return [0, 0.09, 0.18].map((lag, part) => (
            <circle
              key={`${index}-${part}`}
              r={part === 0 ? 5.5 : part === 1 ? 4 : 3}
              fill={flow.color}
              fillOpacity={part === 0 ? 1 : part === 1 ? 0.5 : 0.25}
              opacity={0}
              filter={part === 0 ? `url(#${glowId})` : undefined}
            >
              <animateMotion
                dur={`${cycle}s`}
                begin={`${delay - lag}s`}
                repeatCount="indefinite"
                path={d}
                keyPoints="0;1;1"
                keyTimes={`0;${moving};1`}
                calcMode="linear"
              />
              <animate
                attributeName="opacity"
                dur={`${cycle}s`}
                begin={`${delay - lag}s`}
                repeatCount="indefinite"
                values="1;0;0"
                keyTimes={`0;${moving};1`}
                calcMode="discrete"
              />
            </circle>
          ));
        })}
      </svg>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
          {flows.map((flow) => (
            <li key={flow.label} className="flex items-center gap-2 text-[13px] text-muted">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: flow.color, boxShadow: `0 0 8px ${flow.color}` }} />
              {flow.label}
            </li>
          ))}
        </ul>
        {reduced ? null : (
          <button
            type="button"
            onClick={() => setPaused((value) => !value)}
            className="min-h-11 cursor-pointer rounded-md px-2 text-[13px] font-medium text-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {paused ? "Play animation" : "Pause animation"}
          </button>
        )}
      </div>
    </div>
  );
}
