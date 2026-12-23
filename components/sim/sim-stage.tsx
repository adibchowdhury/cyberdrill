import type { ReactNode, Ref } from "react";
import { simFont } from "./chrome";

/**
 * The ticket card in its own column on the left, and the simulated screen in the rest of the width.
 * The screen contains its own `position: fixed` children, so the simulated machine's dialogs and menus
 * stay on the screen and never cover the ticket.
 */
export function SimStage({ ticket, screenRef, children }: { ticket: ReactNode; screenRef?: Ref<HTMLElement>; children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1" style={{ fontFamily: simFont }}>
      {ticket}
      <div className="flex min-w-0 flex-1 flex-col p-3">
        <section ref={screenRef} aria-label="Simulated screen" data-sim-screen="" className="relative min-h-0 flex-1 overflow-hidden rounded-xl border border-[#2a3140] bg-[#041525] [contain:layout]">
          {children}
        </section>
      </div>
    </div>
  );
}

/** Where to open a context menu: the pointer's place on the simulated screen, kept far enough from its edges. */
export function menuPoint(event: { clientX: number; clientY: number; currentTarget: Element }, size: { width: number; height: number }) {
  const screen = event.currentTarget.closest("[data-sim-screen]");
  if (!screen) return { x: event.clientX, y: event.clientY };
  const rect = screen.getBoundingClientRect();
  // Fixed children are placed from inside the screen's border.
  const x = event.clientX - rect.left - screen.clientLeft;
  const y = event.clientY - rect.top - screen.clientTop;
  return {
    x: Math.max(0, Math.min(x, screen.clientWidth - size.width)),
    y: Math.max(0, Math.min(y, screen.clientHeight - size.height)),
  };
}
