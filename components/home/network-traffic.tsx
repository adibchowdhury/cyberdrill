"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";

type NodeId = "pc" | "laptop" | "phone" | "ap" | "sw" | "file" | "router" | "fw" | "net" | "web";

type Point = { x: number; y: number };

const nodes: Record<NodeId, { x: number; y: number; w: number; h: number; label: string }> = {
  pc: { x: 64, y: 70, w: 56, h: 40, label: "PC" },
  laptop: { x: 64, y: 176, w: 56, h: 40, label: "Laptop" },
  phone: { x: 64, y: 288, w: 56, h: 40, label: "Phone" },
  ap: { x: 150, y: 288, w: 52, h: 38, label: "Access point" },
  sw: { x: 248, y: 176, w: 56, h: 40, label: "Switch" },
  file: { x: 248, y: 302, w: 56, h: 40, label: "File server" },
  router: { x: 336, y: 176, w: 56, h: 40, label: "Router" },
  fw: { x: 424, y: 176, w: 56, h: 40, label: "Firewall" },
  net: { x: 512, y: 176, w: 56, h: 40, label: "Internet" },
  web: { x: 600, y: 176, w: 56, h: 40, label: "Web server" },
};

const links: [NodeId, NodeId][] = [
  ["pc", "sw"],
  ["laptop", "sw"],
  ["phone", "ap"],
  ["ap", "sw"],
  ["sw", "file"],
  ["sw", "router"],
  ["router", "fw"],
  ["fw", "net"],
  ["net", "web"],
];

const flows: { id: string; route: NodeId[]; response: boolean; staticAt: number | null }[] = [
  { id: "pc-web", route: ["pc", "sw", "router", "fw", "net", "web"], response: false, staticAt: 0.42 },
  { id: "web-pc", route: ["web", "net", "fw", "router", "sw", "pc"], response: true, staticAt: null },
  { id: "lap-web", route: ["laptop", "sw", "router", "fw", "net", "web"], response: false, staticAt: null },
  { id: "web-lap", route: ["web", "net", "fw", "router", "sw", "laptop"], response: true, staticAt: 0.55 },
  { id: "phone-web", route: ["phone", "ap", "sw", "router", "fw", "net", "web"], response: false, staticAt: null },
  { id: "web-phone", route: ["web", "net", "fw", "router", "sw", "ap", "phone"], response: true, staticAt: null },
  { id: "pc-file", route: ["pc", "sw", "file"], response: false, staticAt: 0.62 },
  { id: "file-pc", route: ["file", "sw", "pc"], response: true, staticAt: null },
  { id: "lap-file", route: ["laptop", "sw", "file"], response: false, staticAt: null },
  { id: "file-lap", route: ["file", "sw", "laptop"], response: true, staticAt: 0.35 },
  { id: "phone-file", route: ["phone", "ap", "sw", "file"], response: false, staticAt: null },
  { id: "file-phone", route: ["file", "sw", "ap", "phone"], response: true, staticAt: null },
];

const wanMs = 6500;
const localMs = 3000;
const highlightMs = 600;
const highlightPeak = 0.16;

function subscribeReduced(onChange: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function reducedNow() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function subscribeVisible(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

function visibleNow() {
  return document.visibilityState === "visible";
}

function distance(a: Point, b: Point) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function edgePoint(from: NodeId, to: NodeId): Point {
  const a = nodes[from];
  const b = nodes[to];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: a.x + (dx / len) * (a.w / 2 + 2), y: a.y + (dy / len) * (a.h / 2 + 2) };
}

function routePoints(route: NodeId[]): Point[] {
  return route.map((id) => ({ x: nodes[id].x, y: nodes[id].y }));
}

function pathLength(points: Point[]) {
  let total = 0;
  for (let index = 1; index < points.length; index += 1) total += distance(points[index - 1], points[index]);
  return total;
}

function easeInOut(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

function fade(age: number) {
  if (age < 0 || age > highlightMs) return 0;
  return Math.sin((age / highlightMs) * Math.PI) * highlightPeak;
}

function pointAt(points: Point[], traveled: number): Point {
  let left = traveled;
  for (let index = 1; index < points.length; index += 1) {
    const segment = distance(points[index - 1], points[index]);
    if (left <= segment) {
      const mix = segment === 0 ? 0 : left / segment;
      return {
        x: points[index - 1].x + (points[index].x - points[index - 1].x) * mix,
        y: points[index - 1].y + (points[index].y - points[index - 1].y) * mix,
      };
    }
    left -= segment;
  }
  return points[points.length - 1];
}

const tripPaths = flows.map((flow) => {
  const points = routePoints(flow.route);
  const length = pathLength(points);
  return {
    ...flow,
    points,
    length,
    duration: flow.route.includes("file") ? localMs : wanMs,
    source: flow.route[0],
    dest: flow.route[flow.route.length - 1],
  };
});

type Slot = { trip: number; started: number } | null;

function Icon({ id }: { id: NodeId }) {
  if (id === "pc") {
    return (
      <>
        <rect x="-14" y="-12" width="28" height="18" rx="2" />
        <path d="M-8 12h16M0 6v6" />
      </>
    );
  }
  if (id === "laptop") {
    return (
      <>
        <rect x="-15" y="-11" width="30" height="16" rx="2" />
        <path d="M-18 8h36" />
      </>
    );
  }
  if (id === "phone") return <rect x="-7" y="-13" width="14" height="26" rx="3" />;
  if (id === "ap") {
    return (
      <>
        <path d="M0 8V2" />
        <circle cx="0" cy="0" r="2" fill="currentColor" stroke="none" />
        <path d="M-8 -2a11 11 0 0 1 16 0M-12 -6a17 17 0 0 1 24 0" />
      </>
    );
  }
  if (id === "sw") {
    return (
      <>
        <rect x="-20" y="-9" width="40" height="18" rx="3" />
        <circle cx="-12" cy="0" r="1.5" fill="currentColor" stroke="none" />
        <circle cx="-4" cy="0" r="1.5" fill="currentColor" stroke="none" />
        <circle cx="4" cy="0" r="1.5" fill="currentColor" stroke="none" />
        <circle cx="12" cy="0" r="1.5" fill="currentColor" stroke="none" />
      </>
    );
  }
  if (id === "file" || id === "web") {
    return (
      <>
        <rect x="-16" y="-14" width="32" height="8" rx="2" />
        <rect x="-16" y="-3" width="32" height="8" rx="2" />
        <rect x="-16" y="8" width="32" height="8" rx="2" />
      </>
    );
  }
  if (id === "router") {
    return (
      <>
        <rect x="-18" y="-10" width="36" height="20" rx="4" />
        <path d="M-8 0h8M-4 -3l4 3-4 3M8 0H2M6 -3l-4 3 4 3" />
      </>
    );
  }
  if (id === "fw") {
    return (
      <>
        <rect x="-14" y="-16" width="28" height="32" rx="3" />
        <path d="M-14 -6h28M-14 4h28M-4 -16v32M6 -16v32" />
      </>
    );
  }
  return <path d="M-16 6h28a8 8 0 0 0 1-16 11 11 0 0 0-20-2 7 7 0 0 0-9 18z" />;
}

function NodeShape({ id, glow }: { id: NodeId; glow?: (node: SVGCircleElement | null) => void }) {
  const node = nodes[id];
  return (
    <g>
      <circle ref={glow} cx={node.x} cy={node.y} r="34" className="fill-accent" opacity="0" />
      <rect x={node.x - node.w / 2} y={node.y - node.h / 2} width={node.w} height={node.h} rx="12" className="fill-surface stroke-line" strokeWidth="1.25" />
      <g
        transform={`translate(${node.x} ${node.y})`}
        className="stroke-accent"
        fill="none"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Icon id={id} />
      </g>
      <text x={node.x} y={node.y + node.h / 2 + 16} textAnchor="middle" className="fill-muted font-sans text-[11px]">
        {node.label}
      </text>
    </g>
  );
}

export function NetworkTraffic() {
  const filterId = useId().replace(/:/g, "");
  const rootRef = useRef<SVGSVGElement>(null);
  const slotRefs = useRef<Array<SVGCircleElement | null>>([]);
  const glowRefs = useRef<Partial<Record<NodeId, SVGCircleElement | null>>>({});
  const slots = useRef<Slot[]>([null, null, null]);
  const nextLaunch = useRef(0);
  const clock = useRef(0);
  const [active, setActive] = useState(false);
  const reduced = useSyncExternalStore(subscribeReduced, reducedNow, () => false);
  const visible = useSyncExternalStore(subscribeVisible, visibleNow, () => true);

  useEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setActive(entry.isIntersecting), { threshold: 0.2 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (reduced) {
      slotRefs.current.forEach((dot) => dot?.setAttribute("opacity", "0"));
      (Object.keys(nodes) as NodeId[]).forEach((id) => glowRefs.current[id]?.setAttribute("opacity", "0"));
      return;
    }
    if (!active || !visible) return;
    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      clock.current += Math.min(40, now - last);
      last = now;
      const time = clock.current;
      const highlights: Partial<Record<NodeId, number>> = {};
      const busy = new Set<NodeId>();
      let moving = 0;
      slots.current.forEach((slot, index) => {
        const dot = slotRefs.current[index];
        if (!slot || !dot) return;
        const trip = tripPaths[slot.trip];
        const age = time - slot.started;
        if (age >= trip.duration) {
          slots.current[index] = null;
          dot.setAttribute("opacity", "0");
          return;
        }
        moving += 1;
        busy.add(trip.source);
        const spot = pointAt(trip.points, easeInOut(age / trip.duration) * trip.length);
        dot.setAttribute("cx", spot.x.toFixed(1));
        dot.setAttribute("cy", spot.y.toFixed(1));
        dot.setAttribute("opacity", "1");
        dot.style.fill = trip.response ? "var(--color-success)" : "var(--color-accent)";
        highlights[trip.source] = Math.max(highlights[trip.source] ?? 0, fade(age));
        highlights[trip.dest] = Math.max(highlights[trip.dest] ?? 0, fade(age - (trip.duration - highlightMs)));
      });
      if (moving < 3 && time >= nextLaunch.current) {
        const choices: number[] = [];
        tripPaths.forEach((trip, index) => {
          if (!busy.has(trip.source)) choices.push(index);
        });
        const free = slots.current.findIndex((slot) => slot === null);
        if (choices.length > 0 && free !== -1) {
          const pick = choices[Math.floor(Math.random() * choices.length)];
          slots.current[free] = { trip: pick, started: time };
          nextLaunch.current = time + 1500 + Math.random() * 1000;
        }
      }
      (Object.keys(nodes) as NodeId[]).forEach((id) => {
        const halo = glowRefs.current[id];
        if (halo) halo.setAttribute("opacity", (highlights[id] ?? 0).toFixed(3));
      });
      frame = window.requestAnimationFrame(loop);
    };
    frame = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(frame);
  }, [reduced, active, visible]);

  const description = "Animated diagram: traffic from office devices travels through a switch, router and firewall to the internet, while local traffic to the file server stays on the switch.";

  return (
    <div>
      <p className="sr-only">{description}</p>
      <svg ref={rootRef} viewBox="0 0 640 380" className="h-auto w-full" aria-hidden="true">
        <defs>
          <filter id={filterId} x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="1.1" result="blur" />
            <feComponentTransfer in="blur" result="soft">
              <feFuncA type="linear" slope="0.5" />
            </feComponentTransfer>
            <feMerge>
              <feMergeNode in="soft" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {links.map(([from, to]) => {
          const start = edgePoint(from, to);
          const end = edgePoint(to, from);
          return <line key={`${from}-${to}`} x1={start.x} y1={start.y} x2={end.x} y2={end.y} className="stroke-line" strokeWidth="1.25" />;
        })}
        {(Object.keys(nodes) as NodeId[]).map((id) => (
          <NodeShape
            key={id}
            id={id}
            glow={(node) => {
              glowRefs.current[id] = node;
            }}
          />
        ))}
        {tripPaths.map((flow) => {
          if (flow.staticAt === null) return null;
          const parked = reduced ? pointAt(flow.points, flow.length * flow.staticAt) : null;
          return (
            <circle
              key={flow.id}
              cx={parked ? parked.x : 0}
              cy={parked ? parked.y : 0}
              r="2.25"
              className={flow.response ? "fill-success" : "fill-accent"}
              filter={`url(#${filterId})`}
              opacity={parked ? 1 : 0}
            />
          );
        })}
        {[0, 1, 2].map((index) => (
          <circle
            key={`slot-${index}`}
            ref={(node) => {
              slotRefs.current[index] = node;
            }}
            r="2.25"
            filter={`url(#${filterId})`}
            opacity="0"
          />
        ))}
      </svg>
      <ul className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 px-1 text-xs text-muted">
        <li className="inline-flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
          Request
        </li>
        <li className="inline-flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
          Response
        </li>
        <li>Local traffic stays on the switch</li>
      </ul>
    </div>
  );
}
