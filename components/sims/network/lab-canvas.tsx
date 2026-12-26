"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent, ReactNode } from "react";

/*
 * The network lab workspace for projects on the owner's standard: a light grid like a network lab tool, the
 * network's zones behind it, devices drawn as real equipment (PC with monitor, switch with ports, router,
 * server), cables with a link light at each end, and a packet that travels along the cables on a ping.
 * Devices are buttons: click to select, drag or use the arrow keys to move, double-click for settings, and in
 * cable mode drag from one device to another (or press Enter on each).
 */

export type LabKind = "pc" | "server" | "switch" | "router" | "firewall";
export type LabNode = { id: string; label: string; kind: LabKind; x: number; y: number; detail?: string; usedPorts?: { index: number; up: boolean }[] };
export type LabLink = { id: string; a: string; b: string; up: boolean; label?: string };
export type LabZone = { label: string; from: number; to: number };

type Props = {
  nodes: LabNode[];
  links: LabLink[];
  zones?: LabZone[];
  selected: string | null;
  onSelect: (id: string) => void;
  onMove?: (id: string, x: number, y: number) => void;
  label: string;
  className?: string;
  packet?: { key: number; path: string[]; ok: boolean } | null;
  cableMode?: boolean;
  onCable?: (from: string, to: string) => void;
  cableFrom?: string | null;
  onDoubleClick?: (id: string) => void;
  /** Devices to point at for the current step (a pulsing ring, never a check mark). */
  pointAt?: string[];
  children?: ReactNode;
};

const DEVICE_W = 104;
const DEVICE_H = 74;
/** Drawn size relative to the 104 x 74 box. */
const GROW = 1.2;

export function LabCanvas({ nodes, links, zones = [], selected, onSelect, onMove, label, className = "", packet = null, cableMode = false, onCable, cableFrom = null, onDoubleClick, pointAt = [], children }: Props) {
  const plane = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 800, h: 500 });
  const drag = useRef<{ id: string; moved: boolean } | null>(null);
  const wire = useRef<string | null>(null);
  const [rubber, setRubber] = useState<{ from: string; x: number; y: number } | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const dot = usePacket(packet, nodes);

  useLayoutEffect(() => {
    const box = plane.current;
    if (!box) return;
    const measure = () => setSize({ w: Math.max(1, box.clientWidth), h: Math.max(1, box.clientHeight) });
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    measure();
    return () => observer.disconnect();
  }, []);

  const scale = GROW * Math.min(1, Math.max(0.45, size.w / 1050));
  // a device and its name stay inside the canvas on narrow screens
  const halfW = Math.max((DEVICE_W * scale) / 2 + 16, 52);
  const clamp = (value: number, low: number, high: number) => (high < low ? (low + high) / 2 : Math.min(high, Math.max(low, value)));
  // the name and the address under a device are wider than the picture, so keep the whole label inside too (13px bold name, 11px mono address)
  const labelHalf = (node: LabNode) => Math.max(node.label.length * 7.6 + 12, (node.detail?.length ?? 0) * 6.7 + 12) / 2 + 4;
  const px = (node: { x: number; y: number; label?: string; detail?: string }) => {
    const half = Math.max(halfW, node.label ? labelHalf(node as LabNode) : 0);
    return { x: clamp((node.x / 100) * size.w, half, size.w - half), y: clamp((node.y / 100) * size.h, DEVICE_H * scale * 0.5 + 8, size.h - DEVICE_H * scale * 0.5 - 40) };
  };
  const byId = new Map(nodes.map((node) => [node.id, node]));

  function percent(event: PointerEvent<HTMLElement>) {
    const box = plane.current?.getBoundingClientRect();
    if (!box) return { x: 0, y: 0 };
    return { x: ((event.clientX - box.left) / box.width) * 100, y: ((event.clientY - box.top) / box.height) * 100 };
  }

  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    if (wire.current && wire.current !== "done") {
      setRubber({ from: wire.current, ...percent(event) });
      const under = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-node-id]")?.getAttribute("data-node-id") ?? null;
      setOver(under && under !== wire.current ? under : null);
      return;
    }
    const current = drag.current;
    if (!current || !onMove) return;
    current.moved = true;
    const at = percent(event);
    onMove(current.id, at.x, at.y);
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, node: LabNode) {
    if (cableMode || !onMove) return;
    const step = event.shiftKey ? 8 : 3;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    onMove(node.id, node.x + move[0], node.y + move[1]);
  }

  return (
    <div
      ref={plane}
      role="group"
      aria-label={label}
      className={`relative overflow-hidden rounded-xl border border-[#2a3140] ${className}`}
      style={{ backgroundColor: "#f6f8fb", backgroundImage: "linear-gradient(#e6ebf2 1px, transparent 1px), linear-gradient(90deg, #e6ebf2 1px, transparent 1px)", backgroundSize: "24px 24px" }}
    >
      {zones.map((zone) => (
        <div key={zone.label} aria-hidden="true" className="absolute bottom-3 top-3 rounded-xl border-2 border-dashed" style={{ left: `calc(${zone.from}% + 12px)`, width: `calc(${zone.to - zone.from}% - 24px)`, borderColor: zone.from === 0 ? "#9cc3ec" : "#c9b6ec", background: zone.from === 0 ? "#eaf3fdcc" : "#f3eefccc" }}>
          <span className="absolute left-3 top-2 rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ background: zone.from === 0 ? "#cfe3f8" : "#e5dbf7", color: zone.from === 0 ? "#0b4a8b" : "#4c2a8a" }}>
            {zone.label}
          </span>
        </div>
      ))}
      <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
        {links.map((link) => {
          const a = byId.get(link.a);
          const b = byId.get(link.b);
          if (!a || !b) return null;
          const pa = px(a);
          const pb = px(b);
          const length = Math.hypot(pb.x - pa.x, pb.y - pa.y) || 1;
          const ux = (pb.x - pa.x) / length;
          const uy = (pb.y - pa.y) / length;
          // the link light sits just outside the device it plugs into (below a device, past its name too)
          const clear = (dx: number, dy: number) => Math.min(length / 2.5, Math.abs(dx) * DEVICE_W * 0.5 * scale + Math.abs(dy) * (DEVICE_H * 0.5 * scale + (dy > 0 ? 32 : 0)) + 8);
          const fromA = clear(ux, uy);
          const fromB = clear(-ux, -uy);
          const light = link.up ? "#22c55e" : "#ef4444";
          return (
            <g key={link.id}>
              <line x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} stroke="#ffffff" strokeWidth={7} strokeLinecap="round" />
              <line x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} stroke={link.up ? "#1f6feb" : "#9aa4b2"} strokeWidth={3} strokeLinecap="round" strokeDasharray={link.up ? undefined : "7 6"} />
              {[
                [pa.x + ux * fromA, pa.y + uy * fromA],
                [pb.x - ux * fromB, pb.y - uy * fromB],
              ].map(([cx, cy], index) => (
                <g key={index}>
                  <circle cx={cx} cy={cy} r={7} fill={light} opacity={0.25} />
                  <circle cx={cx} cy={cy} r={4} fill={light} stroke="#ffffff" strokeWidth={1.5} />
                </g>
              ))}
              {link.label ? (
                <text x={(pa.x + pb.x) / 2} y={(pa.y + pb.y) / 2 - 8} textAnchor="middle" fontSize={11} fill="#475569" stroke="#f6f8fb" strokeWidth={4} paintOrder="stroke">
                  {link.label}
                </text>
              ) : null}
            </g>
          );
        })}
        {rubber && byId.get(rubber.from) ? (
          <line x1={px(byId.get(rubber.from)!).x} y1={px(byId.get(rubber.from)!).y} x2={(rubber.x / 100) * size.w} y2={(rubber.y / 100) * size.h} stroke="#1f6feb" strokeWidth={3} strokeDasharray="6 5" strokeLinecap="round" />
        ) : null}
      </svg>
      {nodes.map((node) => {
        const at = px(node);
        const isSelected = selected === node.id;
        const pointed = pointAt.includes(node.id);
        const target = cableMode && (over === node.id || cableFrom === node.id);
        return (
          <button
            key={node.id}
            type="button"
            aria-pressed={cableMode ? cableFrom === node.id : isSelected}
            aria-label={`${node.label}, ${KIND_NAME[node.kind]}${node.detail ? `, ${node.detail}` : ""}`}
            data-node-id={node.id}
            onClick={() => {
              if (drag.current?.moved) return;
              if (cableMode && onCable) {
                if (wire.current === "done") return;
                onCable(cableFrom ?? "", node.id);
                return;
              }
              onSelect(node.id);
            }}
            onDoubleClick={() => onDoubleClick?.(node.id)}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              if (cableMode && onCable) {
                wire.current = node.id;
                setRubber({ from: node.id, ...percent(event) });
                event.currentTarget.setPointerCapture(event.pointerId);
                return;
              }
              if (!onMove) return;
              drag.current = { id: node.id, moved: false };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={onPointerMove}
            onPointerUp={(event) => {
              if (wire.current && wire.current !== "done") {
                const from = wire.current;
                const to = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-node-id]")?.getAttribute("data-node-id");
                setRubber(null);
                setOver(null);
                if (to && to !== from) {
                  wire.current = "done";
                  onCable?.(from, to);
                  window.setTimeout(() => {
                    wire.current = null;
                  }, 0);
                } else wire.current = null;
                return;
              }
              window.setTimeout(() => {
                drag.current = null;
              }, 0);
            }}
            onKeyDown={(event) => onKeyDown(event, node)}
            style={{ left: at.x, top: at.y, width: DEVICE_W * scale, touchAction: "none" }}
            className="group absolute -translate-x-1/2 -translate-y-[38%] cursor-pointer rounded-xl text-center outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]"
          >
            <span
              className={`relative mx-auto block rounded-xl transition-shadow ${target ? "bg-[#dcfce7] ring-2 ring-[#22c55e]" : isSelected ? "bg-white/80 ring-2 ring-[#0067c0]" : "group-hover:bg-white/70"} ${pointed && !target && !isSelected ? "ring-2 ring-[#0067c0]/70 ring-offset-2 ring-offset-[#f6f8fb]" : ""}`}
              style={{ width: DEVICE_W * scale, height: DEVICE_H * scale }}
            >
              <svg viewBox={`0 0 ${DEVICE_W} ${DEVICE_H}`} className="h-full w-full" aria-hidden="true">
                <Equipment kind={node.kind} usedPorts={node.usedPorts ?? []} />
              </svg>
            </span>
            <span className="relative left-1/2 mt-0.5 block w-fit -translate-x-1/2 whitespace-nowrap rounded bg-[#f6f8fb]/90 px-1.5 text-[13px] font-semibold leading-tight text-[#0f172a]">{node.label}</span>
            {node.detail ? <span className="relative left-1/2 block w-fit -translate-x-1/2 whitespace-nowrap rounded bg-[#f6f8fb]/90 px-1.5 font-mono text-[11px] leading-tight text-[#475569]">{node.detail}</span> : null}
          </button>
        );
      })}
      {dot ? (
        <svg className="pointer-events-none absolute inset-0 z-[5] h-full w-full" aria-hidden="true">
          <g transform={`translate(${px(dot).x} ${px(dot).y})`}>
            <circle r={16} fill={packet?.ok === false ? "#ef4444" : "#f59e0b"} opacity={0.22} />
            <rect x={-15} y={-10} width={30} height={20} rx={4} fill={packet?.ok === false ? "#ef4444" : "#f59e0b"} stroke="#7c2d12" strokeWidth={1.2} />
            <path d="M-15 -9 L0 2 L15 -9" fill="none" stroke="#7c2d12" strokeWidth={1.2} />
          </g>
        </svg>
      ) : null}
      {children}
    </div>
  );
}

const KIND_NAME: Record<LabKind, string> = { pc: "PC", server: "server", switch: "switch", router: "router", firewall: "firewall" };

/** A piece of equipment, front view, in a 104 x 74 box. */
function Equipment({ kind, usedPorts }: { kind: LabKind; usedPorts: { index: number; up: boolean }[] }) {
  const led = (index: number) => {
    const port = usedPorts.find((item) => item.index === index);
    return port ? (port.up ? "#22c55e" : "#f59e0b") : "#334155";
  };
  if (kind === "pc")
    return (
      <g>
        {/* monitor */}
        <rect x={14} y={8} width={56} height={38} rx={4} fill="#1e293b" />
        <rect x={18} y={12} width={48} height={30} rx={2} fill="#2563eb" />
        <path d="M18 34 L34 22 L44 30 L52 24 L66 34 V42 H18 Z" fill="#60a5fa" opacity={0.65} />
        <rect x={38} y={46} width={8} height={9} fill="#64748b" />
        <rect x={28} y={55} width={28} height={4} rx={2} fill="#475569" />
        {/* tower */}
        <rect x={76} y={14} width={18} height={45} rx={3} fill="#cbd5e1" stroke="#64748b" strokeWidth={1.2} />
        <rect x={79} y={19} width={12} height={3} rx={1} fill="#64748b" />
        <rect x={79} y={25} width={12} height={3} rx={1} fill="#64748b" />
        <circle cx={85} cy={51} r={2.2} fill={led(0)} />
        {/* keyboard */}
        <rect x={18} y={62} width={50} height={6} rx={2} fill="#94a3b8" />
      </g>
    );
  if (kind === "switch")
    return (
      <g>
        <rect x={4} y={22} width={96} height={30} rx={4} fill="#334155" />
        <rect x={4} y={22} width={96} height={6} rx={3} fill="#475569" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((index) => (
          <g key={index}>
            <circle cx={14 + index * 10} cy={33} r={1.7} fill={led(index)} />
            <rect x={10 + index * 10} y={37} width={8} height={9} rx={1} fill="#0f172a" stroke="#94a3b8" strokeWidth={0.8} />
          </g>
        ))}
        {[0, 1].map((offset) => (
          <rect key={offset} x={89} y={30 + offset * 9} width={7} height={7} rx={1} fill="#0f172a" stroke="#fbbf24" strokeWidth={0.8} />
        ))}
      </g>
    );
  if (kind === "router")
    return (
      <g>
        {/* classic router drum, with the crossing arrows of a network diagram */}
        <ellipse cx={52} cy={46} rx={36} ry={12} fill="#1d4ed8" />
        <rect x={16} y={26} width={72} height={20} fill="#1d4ed8" />
        <ellipse cx={52} cy={26} rx={36} ry={12} fill="#3b82f6" />
        <g stroke="#ffffff" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M26 26 H44 M40 22 L44 26 L40 30" />
          <path d="M78 26 H60 M64 22 L60 26 L64 30" />
          <path d="M52 16 V21 M49.5 19 L52 21.5 L54.5 19" />
          <path d="M52 36 V31 M49.5 33 L52 30.5 L54.5 33" />
        </g>
        {[0, 1, 2].map((index) => (
          <circle key={index} cx={34 + index * 10} cy={50} r={2} fill={led(index)} />
        ))}
      </g>
    );
  if (kind === "server")
    return (
      <g>
        <rect x={30} y={4} width={44} height={64} rx={4} fill="#1e293b" />
        {[0, 1, 2, 3].map((row) => (
          <g key={row}>
            <rect x={35} y={10 + row * 12} width={34} height={9} rx={1.5} fill="#334155" stroke="#475569" strokeWidth={0.8} />
            <circle cx={40} cy={14.5 + row * 12} r={1.6} fill={row === 0 ? led(0) : "#38bdf8"} />
            <rect x={45} y={13.5 + row * 12} width={20} height={2} rx={1} fill="#64748b" />
          </g>
        ))}
        <rect x={35} y={60} width={34} height={3} rx={1.5} fill="#475569" />
      </g>
    );
  return (
    <g>
      <rect x={14} y={14} width={76} height={44} rx={4} fill="#b91c1c" />
      <path d="M14 29 H90 M14 43 H90 M33 14 V29 M58 14 V29 M45 29 V43 M72 29 V43 M33 43 V58 M58 43 V58" stroke="#fecaca" strokeWidth={2} />
    </g>
  );
}

/** Moves the packet from device to device along its path. Skipped for people who ask for less motion. */
function usePacket(packet: Props["packet"], nodes: LabNode[]) {
  const [dot, setDot] = useState<{ x: number; y: number } | null>(null);
  const latest = useRef(nodes);
  useEffect(() => {
    latest.current = nodes;
  });
  const key = packet?.key;
  useEffect(() => {
    if (!packet || packet.path.length < 2) return;
    if (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const points = packet.path.map((id) => latest.current.find((node) => node.id === id)).filter((node): node is LabNode => Boolean(node));
    if (points.length < 2) return;
    const legMs = 900;
    const total = legMs * (points.length - 1);
    let frame = 0;
    const began = performance.now();
    const step = (now: number) => {
      // a frame time can be a little earlier than `began`
      const t = Math.max(0, Math.min(now - began, total));
      const leg = Math.min(Math.floor(t / legMs), points.length - 2);
      const f = (t - leg * legMs) / legMs;
      setDot({ x: points[leg].x + (points[leg + 1].x - points[leg].x) * f, y: points[leg].y + (points[leg + 1].y - points[leg].y) * f });
      if (t < total) frame = requestAnimationFrame(step);
      else setDot(null);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      setDot(null);
    };
    // Plays once per packet key; node positions are read at start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return dot;
}
