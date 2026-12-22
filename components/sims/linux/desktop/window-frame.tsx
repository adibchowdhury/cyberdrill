"use client";

import { useRef } from "react";
import type { PointerEvent, ReactNode } from "react";
import { Minus, Maximize2, Minimize2 } from "lucide-react";

export type Frame = { x: number; y: number; w: number; h: number };

/**
 * A window on the lab desktop. Position and size are percentages of the desktop area, so the layout fits any screen.
 * The title bar drags the window; the buttons minimize and maximize it, and the dock brings it back, so every action has a keyboard way.
 */
export function WindowFrame({
  title,
  icon,
  frame,
  z,
  maximized,
  active,
  compact,
  area,
  onMove,
  onFocus,
  onMinimize,
  onToggleMaximize,
  children,
}: {
  title: string;
  icon: ReactNode;
  frame: Frame;
  z: number;
  maximized: boolean;
  active: boolean;
  /** On a small screen the front window fills the desktop and the others are hidden. */
  compact: boolean;
  area: React.RefObject<HTMLDivElement | null>;
  onMove: (next: Frame) => void;
  onFocus: () => void;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  children: ReactNode;
}) {
  const drag = useRef<{ px: number; py: number; frame: Frame } | null>(null);
  const style = compact || maximized ? { left: 0, top: 0, width: "100%", height: "100%", zIndex: z } : { left: `${frame.x}%`, top: `${frame.y}%`, width: `${frame.w}%`, height: `${frame.h}%`, zIndex: z };

  function down(event: PointerEvent<HTMLDivElement>) {
    onFocus();
    if (compact || maximized || (event.target as HTMLElement).closest("button")) return;
    drag.current = { px: event.clientX, py: event.clientY, frame };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    const box = area.current?.getBoundingClientRect();
    if (!start || !box) return;
    const x = Math.min(100 - 20, Math.max(0, start.frame.x + ((event.clientX - start.px) / box.width) * 100));
    const y = Math.min(100 - 10, Math.max(0, start.frame.y + ((event.clientY - start.py) / box.height) * 100));
    onMove({ ...start.frame, x, y });
  }
  function up() {
    drag.current = null;
  }

  return (
    <section
      aria-label={title}
      onMouseDown={onFocus}
      style={style}
      className={`absolute flex min-h-0 flex-col overflow-hidden rounded-lg border bg-[#1b1e26] shadow-2xl ${active ? "border-[#7aa2f7]/70" : "border-white/15"}`}
    >
      <div
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        className={`flex h-9 shrink-0 select-none items-center gap-2 px-3 text-xs font-semibold ${active ? "bg-[#2a2f3b] text-white" : "bg-[#222630] text-[#b4bac6]"} ${compact || maximized ? "" : "cursor-grab active:cursor-grabbing"}`}
      >
        <span aria-hidden="true">{icon}</span>
        <span className="min-w-0 flex-1 truncate">{title}</span>
        <button type="button" aria-label={`Minimize ${title}`} onClick={onMinimize} className="grid h-6 w-6 place-items-center rounded outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#9ecbff]">
          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        {compact ? null : (
          <button type="button" aria-label={maximized ? `Restore ${title}` : `Maximize ${title}`} onClick={onToggleMaximize} className="grid h-6 w-6 place-items-center rounded outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#9ecbff]">
            {maximized ? <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </section>
  );
}
