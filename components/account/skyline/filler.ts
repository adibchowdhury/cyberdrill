import { BLOCK, LOOP, mix, type Kit } from "./kit";

type Row = { z: number; height: [number, number]; width: [number, number]; color: string; dark: string | null; bright: string[]; lit: number; depth: number; peak: number };

/** One colour per row: the nearest is darkest, and the farthest melts into the sky. */
const ROWS: Row[] = [
  { z: 0, height: [2.5, 9], width: [4, 8.5], color: "#14213b", dark: "#1d2d4c", bright: ["#dbe7ff", "#a9c6f5", "#8fb4ef"], lit: 0.2, depth: 7, peak: 0.5 },
  { z: -15, height: [6, 25], width: [4, 7.5], color: "#22365c", dark: "#2b416b", bright: ["#dbe7ff", "#a9c6f5"], lit: 0.17, depth: 7, peak: 0.85 },
  { z: -32, height: [9, 36], width: [4.5, 7.5], color: "#304977", dark: "#395381", bright: ["#a9c6f5", "#8fb0e2"], lit: 0.14, depth: 7, peak: 0.95 },
  { z: -52, height: [12, 40], width: [5, 8.5], color: "#3f5c8e", dark: null, bright: ["#8aa9dc"], lit: 0.13, depth: 7, peak: 0.9 },
  { z: -76, height: [14, 40], width: [6, 11], color: "#4f6d9f", dark: null, bright: ["#7f9fd2"], lit: 0.06, depth: 7, peak: 0.8 },
];

/** Ground kept free for the landmarks: from, to, and the row. */
const LANDMARKS = [
  // Dallas
  [20, 31, 0],
  [40, 60, 0],
  [73, 96, 0],
  [24, 34, 1],
  [36, 46, 1],
  [49, 59, 1],
  [62, 72, 1],
  [80, 99, 1],
  // Chicago
  [299, 314, 0],
  [216, 228, 1],
  [231, 240, 1],
  [243, 253, 1],
  [254, 262, 1],
  [264, 273, 1],
  [275, 286, 1],
  [288, 299, 1],
  [320, 332, 1],
  [336, 342, 1],
  // New York
  [387, 397, 1],
  [399, 406, 1],
  [408, 416, 1],
  [447, 459, 1],
  [463, 470, 1],
  [474, 483, 1],
  [485, 493, 1],
  [497, 503, 1],
  [508, 514, 1],
  [517, 523, 1],
  [526, 537, 1],
];

/** How tall the city is at a point, from 0 to 1: it rises downtown and falls between the cities. */
function downtown(x: number) {
  const rise = (center: number, spread: number) => {
    const away = Math.abs(x - center);
    const distance = Math.min(away, LOOP - away);
    return Math.exp((-distance * distance) / (2 * spread * spread));
  };
  return Math.min(1, 0.16 + 0.5 * rise(66, 34) + 0.84 * rise(270, 44) + 0.8 * rise(402, 17) + 0.86 * rise(492, 32));
}

function building(kit: Kit, row: Row, index: number, x: number, width: number) {
  const { p, chance, between, pick } = kit;
  const near = index === 0;
  const size = downtown(x) * row.peak + (1 - row.peak) * 0.35;
  const height = row.height[0] + (row.height[1] - row.height[0]) * size * between(near ? 0.3 : 0.45, near ? 1.9 : 1.15);
  const wide = width - (chance() < 0.18 ? between(1.4, 2.2) : between(0.2, 0.7));
  const z = row.z - row.depth / 2;
  const color = mix(row.color, "#3f66ad", between(0, 0.14));
  const trim = mix(row.color, "#8fb4ef", 0.2);

  const section = (w: number, d: number, bottom: number, top: number) => {
    p("box", "matte", x, (bottom + top) / 2, z, w, top - bottom, d, color);
    p("box", "matte", x, top + 0.12, z, w + 0.16, 0.24, d + 0.16, trim);
    const columns = Math.max(2, Math.floor(w / 1.15));
    const step = (w - 0.5) / columns;
    for (let y = top - 1; y > bottom + 0.5; y -= 1.45) {
      for (let i = 0; i < columns; i++) {
        const on = chance() < row.lit;
        if (on) p("box", "lit", x - w / 2 + 0.25 + step * (i + 0.5), y, z + d / 2 + 0.01, 0.5, 0.75, 0.06, pick(row.bright));
        else if (row.dark) p("box", "matte", x - w / 2 + 0.25 + step * (i + 0.5), y, z + d / 2 + 0.01, 0.5, 0.75, 0.06, row.dark);
      }
      if (index > 1) continue;
      for (let k = 0; k < 4; k++) {
        for (const side of [-1, 1]) {
          if (chance() < row.lit) p("box", "lit", x + (side * w) / 2, y, z + d / 2 - (d * (k + 0.5)) / 4, 0.06, 0.75, 0.5, pick(row.bright));
        }
      }
    }
  };

  const roof = chance();
  if (height > 15 && !near && roof < 0.55) {
    section(wide, row.depth, -1, height * 0.62);
    section(wide * 0.76, row.depth * 0.76, height * 0.62, height * 0.88);
    section(wide * 0.5, row.depth * 0.5, height * 0.88, height + 1);
    if (roof < 0.14) p("cone", "matte", x, height + 3.6, z, 1.1, 5.2, 1.1, trim);
    else p("cyl", "matte", x, height + 2.8, z, 0.16, 3.6, 0.16, trim);
    return;
  }
  section(wide, row.depth, -1, height);
  if (roof < 0.3) p("box", "matte", x, height + 0.9, z, wide * 0.5, 1.6, row.depth * 0.5, trim);
  else if (roof < 0.45) {
    // an antenna
    p("cyl", "matte", x + wide * 0.2, height + 1.7, z, 0.15, 3.4, 0.15, trim);
    p("cyl", "matte", x + wide * 0.2, height + 2.3, z, 0.1, 1.1, 0.1, trim, Math.PI / 2);
  } else if (roof < 0.6 && index < 3) {
    // a water tank
    p("cyl", "matte", x - wide * 0.15, height + 1.1, z, 1.7, 1.5, 1.7, trim);
    p("cone", "matte", x - wide * 0.15, height + 2.3, z, 1.9, 0.9, 1.9, color);
  }
}

/** The ordinary buildings around the landmarks, and the waterfront they stand on. */
export function filler(kit: Kit) {
  const { p, chance, between, pick } = kit;
  ROWS.forEach((row, index) => {
    let start = 0;
    while (start < LOOP - 1) {
      let width = between(...row.width);
      if (LOOP - start - width < row.width[0]) width = LOOP - start;
      const x = start + width / 2;
      const taken = LANDMARKS.some(([from, to, at]) => at === index && x + width / 2 > from && x - width / 2 < to);
      if (!taken) building(kit, row, index, x, width);
      start += width;
    }
  });
  for (let x = BLOCK / 2; x < LOOP; x += BLOCK) {
    p("box", "matte", x, 0.25, 3, BLOCK + 0.05, 1.1, 6, "#0f1a30");
    p("box", "matte", x, 0.86, 5.9, BLOCK + 0.05, 0.14, 0.2, "#33496f");
  }
  // Trees along the bank: thick in Dallas, thinner in Chicago, none in New York.
  for (let x = 0; x < 345; x += 1.25) {
    if (x > 205 && chance() < 0.45) continue;
    const size = between(1.1, 2.3);
    p("ball", "matte", x + between(-0.5, 0.5), 0.9 + size * 0.25, between(4.4, 5.6), size * 1.25, size, size, pick(["#101c33", "#132240", "#0e1930"]));
  }
}
