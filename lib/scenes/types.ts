/**
 * The 3D scene kit shared by every path's "place and inspect" projects.
 * A scene is a real place built from furniture and equipment (components/scenes/), and these are the plain
 * data parts the checks read: slots (places an item can be dropped) and what the learner has placed.
 * Units are metres. x runs east, z runs south (towards the camera), y is up.
 */

/** A place on the floor or on an object where an item can be dropped. */
export type SceneSlot = {
  id: string;
  /** World position of the marker, in metres. */
  x: number;
  y: number;
  z: number;
  /** Name for the learner and for screen readers. */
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
  /** One or two characters shown on the item in the tray. */
  glyph: string;
  color: string;
};

export type SceneSpec = {
  slots: SceneSlot[];
};

/** Item id to slot id. An item is in at most one slot. */
export type Placements = Record<string, string>;
