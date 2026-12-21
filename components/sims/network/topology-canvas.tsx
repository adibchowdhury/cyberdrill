"use client";

import { useRef } from "react";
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
};

/** The topology: devices as buttons on a plane, cables as lines. Shared by the builder and the fixed labs. */
export function TopologyCanvas({ nodes, links, selected, onSelect, onMove, label, className = "" }: Props) {
  const plane = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; moved: boolean } | null>(null);
  const byId = new Map(nodes.map((node) => [node.id, node]));

  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current;
    const box = plane.current?.getBoundingClientRect();
    if (!current || !box || !onMove) return;
    current.moved = true;
    onMove(current.id, ((event.clientX - box.left) / box.width) * 100, ((event.clientY - box.top) / box.height) * 100);
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, node: CanvasNode) {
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
      </svg>
      {nodes.map((node) => {
        const Icon = ICONS[node.kind];
        const isSelected = selected === node.id;
        return (
          <button
            key={node.id}
            type="button"
            aria-pressed={isSelected}
            aria-label={`${node.label}${node.detail ? `, ${node.detail}` : ""}`}
            onClick={() => {
              if (drag.current?.moved) return;
              onSelect(node.id);
            }}
            onPointerDown={(event) => {
              if (!onMove) return;
              drag.current = { id: node.id, moved: false };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={onPointerMove}
            onPointerUp={() => {
              window.setTimeout(() => {
                drag.current = null;
              }, 0);
            }}
            onKeyDown={(event) => onKeyDown(event, node)}
            style={{ left: `${node.x}%`, top: `${node.y}%`, touchAction: "none" }}
            className={`absolute flex w-24 -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-0.5 rounded px-1 py-1 text-center text-[11px] leading-tight outline-none focus-visible:ring-2 focus-visible:ring-[#9ecbff] ${isSelected ? "bg-[#1f3a5f] ring-1 ring-[#9ecbff]" : "bg-[#171a21] hover:bg-[#232834]"} ${node.muted ? "text-[#8a93a5]" : "text-[#e6e6e6]"}`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
            <span className="max-w-full truncate font-semibold">{node.label}</span>
          </button>
        );
      })}
    </div>
  );
}
