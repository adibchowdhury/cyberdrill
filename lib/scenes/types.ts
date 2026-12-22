/**
 * The isometric scene kit shared by every path's "place and inspect" projects.
 * A scene is plain data: rooms (floor tints), boxes (walls, furniture, equipment), and slots (places an
 * item can be dropped). What the learner has done is a `Placements` map, which checks can read.
 */

/** A solid object standing on the floor grid. Units are grid cells; `h` is height in cell-heights. */
export type SceneBox = {
  id: string;
  /** Picks the decoration drawn on the box (`cabinet`, `pc`, `rack`, `door`, ...). */
  kind: string;
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  /** Height of the bottom of the box above the floor. Defaults to 0. */
  z?: number;
  color: string;
  /** Name for the learner and for screen readers. */
  label: string;
  /** True when the learner can click it to inspect it. */
  interactive?: boolean;
};

/** A place on the floor or on an object where an item can be dropped. */
export type SceneSlot = {
  id: string;
  x: number;
  y: number;
  z: number;
  label: string;
  /** Item kinds this slot takes. */
  accepts: string[];
  /** How many items it holds. Defaults to 1. */
  capacity?: number;
};

/** Something the learner can drag into a slot. */
export type SceneItem = {
  id: string;
  kind: string;
  label: string;
  /** One or two characters shown on the item. */
  glyph: string;
  color: string;
};

export type SceneRoom = { id: string; x: number; y: number; w: number; d: number; color: string; label: string };

export type SceneSpec = {
  cols: number;
  rows: number;
  wallHeight: number;
  rooms: SceneRoom[];
  boxes: SceneBox[];
  slots: SceneSlot[];
};

/** Item id to slot id. An item is in at most one slot. */
export type Placements = Record<string, string>;
