import type { Placements, SceneSlot } from "./types";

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
