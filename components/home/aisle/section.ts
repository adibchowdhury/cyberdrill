import type { Face, Front } from "./faces";
import { UNIT, WIDTH } from "./faces";

/** All sizes are in meters, as in a real data center. From the middle of the aisle to the front of the racks: */
export const HALF = 0.78;
export const CEILING = 2.75;
export const RACK = 0.6;
export const RACK_HEIGHT = 2.05;
/** Sections that fall behind the camera move to the far end. */
export const RACKS = 10;
export const SECTION = RACK * RACKS;
/** From one ceiling light to the next. */
export const LAMPS = SECTION / 3;

export type Kind = "metal" | "face" | "cable" | "door" | "lamp";
export type Part = { kind: Kind; at: [number, number, number]; size: [number, number, number]; color: string; side: number; face?: Face; shine?: number };

const U = UNIT / 1000;

/** Random numbers that are the same on every visit. */
export function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return value / 2147483647;
  };
}

/** What is in a rack from the top down. Every kind of rack fills 42 units; `-` leaves one open. */
const RACKFULS: (Front | "-")[][] = [
  ["switch", "patch", "switch", "blank", "server", "server", "server", "server", "-", "drives", "drives", "drives", "drives", "blank", "server", "server", "server", "server", "-", "drives", "drives", "drives", "bigDrives", "bigDrives", "blank", "server", "server", "-", "ups"],
  ["blank", "switch", "blank", "blades", "blank", "blades", "blank", "blades", "blank", "switch", "drives", "ups"],
  ["blank", "bigDrives", "bigDrives", "bigDrives", "bigDrives", "blank", "storage", "storage", "storage", "blank", "server", "server", "drives", "drives", "drives", "drives", "blank", "ups"],
  ["switch", "blank", "server", "server", "server", "server", "server", "server", "server", "server", "-", "drives", "drives", "drives", "drives", "drives", "blank", "server", "server", "server", "server", "drives", "drives", "drives", "blank", "ups"],
  ["switch", "patch", "switch", "patch", "switch", "blank", "blank", "drives", "drives", "drives", "drives", "drives", "drives", "blank", "storage", "storage", "server", "server", "server", "blank", "ups"],
];

/** The parts of one section: both rows of racks and the ceiling above them. It runs from z = 0 to -SECTION. */
export function section(seed: number, faces: Face[]): Part[] {
  const chance = seeded(seed);
  const pick = <T,>(items: T[]) => items[Math.floor(chance() * items.length)];
  const parts: Part[] = [];
  const add = (kind: Kind, x: number, y: number, z: number, w: number, h: number, d: number, color: string, side = 0, more: Partial<Part> = {}) =>
    parts.push({ kind, at: [x, y, z], size: [w, h, d], color, side, ...more });

  for (const side of [-1, 1]) {
    for (let rack = 0; rack < RACKS; rack++) {
      const z = -(rack + 0.5) * RACK;
      /** A box whose front is `deep` meters behind the front of the rack. */
      const box = (deep: number, y: number, along: number, thick: number, h: number, d: number, color: string) => add("metal", side * (HALF + deep + thick / 2), y, z + along, thick, h, d, color, side);
      const black = "#26282a";
      // The cabinet: posts, top, foot and the dark inside.
      for (const edge of [-1, 1]) {
        box(0, RACK_HEIGHT / 2, edge * (RACK / 2 - 0.021), 0.9, RACK_HEIGHT, 0.038, black);
        box(0.045, RACK_HEIGHT / 2, edge * (WIDTH / 2000 + 0.004), 0.02, RACK_HEIGHT - 0.12, 0.022, "#3b3d40");
      }
      box(0, RACK_HEIGHT - 0.03, 0, 0.9, 0.06, RACK - 0.004, black);
      box(0, 0.04, 0, 0.9, 0.08, RACK - 0.004, "#141517");
      box(0.4, RACK_HEIGHT / 2, 0, 0.02, RACK_HEIGHT, RACK, "#050506");
      box(-0.001, RACK_HEIGHT - 0.03, 0.18, 0.002, 0.022, 0.07, "#d8d8d4");

      const door = chance() < 0.22;
      let y = 0.08 + 42 * U;
      for (const front of pick(RACKFULS)) {
        const face = front === "-" ? null : pick(faces.filter((item) => item.front === front));
        const height = (face?.units ?? 1) * U;
        const middle = y - height / 2;
        y -= height;
        if (!face || y < 0.07) continue;
        const flat = front === "blank" || front === "patch";
        const deep = flat ? 0.05 : 0.032 + chance() * 0.006;
        box(deep + 0.001, middle, 0, 0.1, height - 0.0015, WIDTH / 1000, "#1a1b1d");
        add("face", side * (HALF + deep), middle, z, WIDTH / 1000, height - 0.0015, 1, "#ffffff", side, { face });
        if (front === "drives" || front === "bigDrives" || front === "storage") {
          for (const edge of [-1, 1]) {
            const along = edge * (WIDTH / 2000 - 0.012);
            box(deep - 0.015, middle, along, 0.005, height * 0.5, 0.008, "#a4a7aa");
            for (const end of [-1, 1]) box(deep - 0.013, middle + end * height * 0.235, along, 0.015, 0.005, 0.008, "#a4a7aa");
          }
        }
        if ((front === "switch" || front === "patch") && !door) {
          const tone = pick(["#8d9093", "#2f5f9e", "#c9a227", "#b8bbbd", "#3a3c3f"]);
          for (let i = 0; i < 24; i++) {
            if (chance() < 0.42) continue;
            const drop = 0.03 + chance() * 0.05;
            add("cable", side * (HALF + deep - 0.004), middle - drop / 2 + 0.005, z - 0.19 + i * 0.0155, 0.022 + chance() * 0.016, drop / 2, 0.026, chance() < 0.8 ? tone : "#8d9093", side);
          }
        }
      }
      // Bundles of cable down the side of the rack.
      if (chance() < 0.55) for (let i = 0; i < 3; i++) box(0.012 + i * 0.012, 1.02, (chance() < 0.5 ? -1 : 1) * (0.262 + i * 0.004), 0.01, 1.7, 0.01, pick(["#0f1011", "#2a2c2e", "#55585b", "#24456f"]));
      if (door) {
        add("door", side * (HALF - 0.012), RACK_HEIGHT / 2, z, RACK - 0.05, RACK_HEIGHT - 0.09, 1, "#1a1b1d", side);
        for (const edge of [-1, 1]) box(-0.022, RACK_HEIGHT / 2, edge * (RACK / 2 - 0.02), 0.022, RACK_HEIGHT - 0.03, 0.036, "#202224");
        for (const at of [0.05, RACK_HEIGHT - 0.04]) box(-0.022, at, 0, 0.022, 0.05, RACK - 0.01, "#202224");
        box(-0.036, 1.08, 0.262, 0.015, 0.15, 0.018, "#6f7376");
      }
    }
    // Cable trays that hang above the racks.
    const x = side * (HALF + 0.3);
    for (const edge of [-0.16, 0.16]) add("metal", x + edge, 2.32, -SECTION / 2, 0.012, 0.06, SECTION, "#a4a7aa");
    for (let i = 0; i < 20; i++) add("metal", x, 2.295, -(i + 0.5) * (SECTION / 20), 0.32, 0.012, 0.02, "#a4a7aa");
    for (let i = 0; i < 7; i++) add("metal", x - 0.11 + i * 0.036, 2.325 + (i % 2) * 0.014, -SECTION / 2, 0.03, 0.03, SECTION, ["#2b2d2f", "#53565a", "#2f5f9e", "#2b2d2f", "#8d9093", "#53565a", "#c9a227"][i]);
    for (let i = 0; i < 4; i++) for (const edge of [-0.16, 0.16]) add("metal", x + edge, 2.54, -(i + 0.5) * (SECTION / 4), 0.008, 0.42, 0.008, "#8f9396");
  }
  for (let i = 0; i < 3; i++) {
    const z = -(i + 0.5) * LAMPS;
    add("lamp", 0, CEILING - 0.006, z, 1.16, 0.012, 0.2, "#ffffff");
    for (const edge of [-1, 1]) add("metal", 0, CEILING - 0.008, z + edge * 0.108, 1.2, 0.02, 0.016, "#d5d7d8");
  }
  // The frame the ceiling tiles lie in.
  for (let i = 0; i < RACKS; i++) add("metal", 0, CEILING - 0.002, -i * RACK, 3.6, 0.008, 0.022, "#6f7274");
  for (const x of [-1.5, -0.9, -0.3, 0.3, 0.9, 1.5]) add("metal", x, CEILING - 0.002, -SECTION / 2, 0.022, 0.008, SECTION, "#6f7274");
  return parts;
}
