import type { Placements, SceneSlot } from "./types";

/** Tile width and height in pixels (a 2:1 diamond) and pixels per unit of height. */
export const TILE_W = 76;
export const TILE_H = 38;
export const UNIT_Z = 34;

export type Point = { sx: number; sy: number };

/** Where a grid point (x across, y down, z up) lands on screen, before the scene's origin offset. */
export function project(x: number, y: number, z = 0): Point {
  return { sx: ((x - y) * TILE_W) / 2, sy: ((x + y) * TILE_H) / 2 - z * UNIT_Z };
}

/** The three visible faces of a box, as point lists. */
export function boxFaces(x: number, y: number, w: number, d: number, h: number, z = 0) {
  const p = (px: number, py: number, pz: number) => project(px, py, pz);
  const t = z + h;
  return {
    top: [p(x, y, t), p(x + w, y, t), p(x + w, y + d, t), p(x, y + d, t)],
    left: [p(x, y + d, z), p(x + w, y + d, z), p(x + w, y + d, t), p(x, y + d, t)],
    right: [p(x + w, y, z), p(x + w, y + d, z), p(x + w, y + d, t), p(x + w, y, t)],
  };
}

export const points = (list: Point[]) => list.map((pt) => `${pt.sx.toFixed(1)},${pt.sy.toFixed(1)}`).join(" ");

/** Mixes a hex colour toward black (negative) or white (positive). */
export function shade(hex: string, amount: number) {
  const value = hex.replace("#", "");
  const channel = (index: number) => parseInt(value.slice(index * 2, index * 2 + 2), 16);
  const mix = (c: number) => Math.max(0, Math.min(255, Math.round(amount < 0 ? c * (1 + amount) : c + (255 - c) * amount)));
  const hexOf = (c: number) => mix(c).toString(16).padStart(2, "0");
  return `#${hexOf(channel(0))}${hexOf(channel(1))}${hexOf(channel(2))}`;
}

/** Draw order: things further back (smaller x + y of their far corner) first. */
export const depth = (x: number, y: number, w: number, d: number) => x + y + (w + d) / 2;

export type PlaceResult = { placements: Placements; error?: "unknown-slot" | "wrong-kind" | "full" };

/**
 * Puts an item in a slot. Moves it if it was elsewhere. Refuses a slot that takes a different kind of item
 * or is full, and leaves the placements unchanged. Pure: returns a new map.
 */
export function placeItem(placements: Placements, item: { id: string; kind: string }, slot: SceneSlot | undefined): PlaceResult {
  if (!slot) return { placements, error: "unknown-slot" };
  if (!slot.accepts.includes(item.kind)) return { placements, error: "wrong-kind" };
  const others = Object.entries(placements).filter(([id, at]) => at === slot.id && id !== item.id);
  if (others.length >= (slot.capacity ?? 1)) return { placements, error: "full" };
  return { placements: { ...placements, [item.id]: slot.id } };
}

export function removeItem(placements: Placements, itemId: string): Placements {
  const next = { ...placements };
  delete next[itemId];
  return next;
}

export const itemsIn = (placements: Placements, slotId: string) => Object.entries(placements).filter(([, at]) => at === slotId).map(([id]) => id);
