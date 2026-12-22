"use client";

import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { Monitor, Router, Server, ShieldCheck, Network } from "lucide-react";

export type CanvasKind = "pc" | "server" | "switch" | "router" | "firewall";
export type CanvasNode = { id: string; label: string; kind: CanvasKind; x: number; y: number; detail?: string; muted?: boolean };
export type CanvasLink = { id: string; a: string; b: string; state: "up" | "down" | "fixed"; label?: string };

const ICONS = { pc: Monitor, server: Server, switch: Network, router: Router, firewall: ShieldCheck } as const;

type Props = {
  nodes: CanvasNode[];
  links: CanvasLink[];
  selected: string | null;
  onSelect: (id: string) => void;
  /** When given, devices can be dragged, or moved with the arrow keys. */
  onMove?: (id: string, x: number, y: number) => void;
  label: string;
  className?: string;
  /** A packet to animate along the cables, through these devices in order. A new `key` plays it again. */
  packet?: { key: number; path: string[]; ok: boolean } | null;
  /** Cable mode: dragging from one device to another (or Enter on two devices) asks for a cable between them. */
  cableMode?: boolean;
  onCable?: (from: string, to: string) => void;
  /** The device a keyboard cable was started on. */
  cableFrom?: string | null;
  onDoubleClick?: (id: string) => void;
};

/** The topology: devices as buttons on a plane, cables as lines. Shared by the builder and the fixed labs. */
export function TopologyCanvas({ nodes, links, selected, onSelect, onMove, label, className = "", packet = null, cableMode = false, onCable, cableFrom = null, onDoubleClick }: Props) {
  const dot = usePacket(packet, nodes);
  const plane = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; moved: boolean } | null>(null);
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const [rubber, setRubber] = useState<{ from: string; x: number; y: number } | null>(null);
  const wire = useRef<string | null>(null);

  function percent(event: PointerEvent<HTMLElement>) {
    const box = plane.current?.getBoundingClientRect();
    if (!box) return { x: 0, y: 0 };
    return { x: ((event.clientX - box.left) / box.width) * 100, y: ((event.clientY - box.top) / box.height) * 100 };
  }

  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    if (wire.current) {
      setRubber({ from: wire.current, ...percent(event) });
      return;
    }
    const current = drag.current;
    const box = plane.current?.getBoundingClientRect();
    if (!current || !box || !onMove) return;
    current.moved = true;
    onMove(current.id, ((event.clientX - box.left) / box.width) * 100, ((event.clientY - box.top) / box.height) * 100);
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, node: CanvasNode) {
    if (cableMode) return;
    if (!onMove) return;
    const step = event.shiftKey ? 8 : 3;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    onMove(node.id, node.x + move[0], node.y + move[1]);
  }

  return (
    <div ref={plane} role="group" aria-label={label} className={`relative overflow-hidden rounded border border-white/15 bg-[#12151b] ${className}`}>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {links.map((link) => {
          const a = byId.get(link.a);
          const b = byId.get(link.b);
          if (!a || !b) return null;
          const colour = link.state === "up" ? "#4ec96f" : link.state === "down" ? "#ff6b6b" : "#7a8599";
          return <line key={link.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={colour} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeDasharray={link.state === "down" ? "5 4" : undefined} />;
        })}
        {rubber && byId.get(rubber.from) && <line x1={byId.get(rubber.from)!.x} y1={byId.get(rubber.from)!.y} x2={rubber.x} y2={rubber.y} stroke="#ffd166" strokeWidth={2} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />}
        {dot && <circle cx={dot.x} cy={dot.y} r={1.3} fill={packet?.ok === false ? "#ff6b6b" : "#ffd166"} stroke="#0f1115" strokeWidth={0.4} />}
      </svg>
      {nodes.map((node) => {
        const Icon = ICONS[node.kind];
        const isSelected = selected === node.id;
        return (
          <button
            key={node.id}
            type="button"
            aria-pressed={cableMode ? cableFrom === node.id : isSelected}
            aria-label={`${node.label}${node.detail ? `, ${node.detail}` : ""}`}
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
                const under = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-node-id]");
                const to = under?.getAttribute("data-node-id");
                setRubber(null);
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
            style={{ left: `${node.x}%`, top: `${node.y}%`, touchAction: "none" }}
            className={`absolute flex w-24 -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-0.5 rounded px-1 py-1 text-center text-[11px] leading-tight outline-none focus-visible:ring-2 focus-visible:ring-[#9ecbff] ${cableFrom === node.id ? "bg-[#4a3b10] ring-2 ring-[#ffd166]" : isSelected ? "bg-[#1f3a5f] ring-1 ring-[#9ecbff]" : "bg-[#171a21] hover:bg-[#232834]"} ${node.muted ? "text-[#8a93a5]" : "text-[#e6e6e6]"}`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
            <span className="max-w-full truncate font-semibold">{node.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Moves a dot from device to device along the packet's path, then lets it go. Skipped for people who ask for less motion. */
function usePacket(packet: Props["packet"], nodes: CanvasNode[]) {
  const [dot, setDot] = useState<{ x: number; y: number } | null>(null);
  const latest = useRef(nodes);
  useEffect(() => {
    latest.current = nodes;
  });
  const key = packet?.key;
  useEffect(() => {
    if (!packet || packet.path.length < 2) return;
    if (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const points = packet.path.map((id) => latest.current.find((node) => node.id === id)).filter((node): node is CanvasNode => Boolean(node));
    if (points.length < 2) return;
    const legMs = 650;
    const total = legMs * (points.length - 1);
    let frame = 0;
    const began = performance.now();
    const step = (now: number) => {
      const t = Math.min(now - began, total);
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
