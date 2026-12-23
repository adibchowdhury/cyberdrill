import type { SimWindow, TicketPlacement } from "./types";

/** Height of the simulated taskbar. Windows live above it. */
export const TASKBAR_HEIGHT = 48;
export const MIN_WINDOW_WIDTH = 420;
export const MIN_WINDOW_HEIGHT = 260;

type Box = Pick<SimWindow, "x" | "y" | "width" | "height">;

/**
 * Moves a window (and shrinks it only when it must) so its title bar and close button are on the
 * desktop. Saves made when the desktop was wider can hold windows beyond the right edge.
 * Returns null when the window already fits.
 */
export function fitWindow(win: Box, bounds: { width: number; height: number }): Box | null {
  const workHeight = bounds.height - TASKBAR_HEIGHT;
  const width = Math.min(win.width, Math.max(MIN_WINDOW_WIDTH, bounds.width));
  const height = Math.min(win.height, Math.max(MIN_WINDOW_HEIGHT, workHeight));
  const x = Math.min(Math.max(0, win.x), Math.max(0, bounds.width - width));
  const y = Math.min(Math.max(0, win.y), Math.max(0, workHeight - height));
  if (x === win.x && y === win.y && width === win.width && height === win.height) return null;
  return { x, y, width, height };
}

/**
 * Whether the learner has hidden the ticket column. The old floating ticket covered the desktop, so
 * its saved `hidden`, `collapsed`, `x` and `y` say nothing about the column: only a choice made with
 * the column (`docked`) counts, and every older save starts with the ticket in view.
 */
export function ticketHidden(ticket: TicketPlacement): boolean {
  return ticket.docked === true && ticket.hidden;
}
