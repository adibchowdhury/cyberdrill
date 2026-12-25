import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace, type Texture } from "three";

/** One rack unit and the width of a 19-inch front, in millimeters. */
export const UNIT = 44.45;
export const WIDTH = 482.6;
/** The sheet holds two columns of fronts, this many units high. */
const COLUMNS = 2;
const ROWS = 21;

export type Front = "drives" | "bigDrives" | "server" | "switch" | "patch" | "blank" | "blades" | "storage" | "ups";
/** Where a front is on the sheet: left, bottom, width and height, from 0 to 1. */
export type Face = { front: Front; units: number; rect: [number, number, number, number] };
export type Sheet = { faces: Face[]; color: Texture; light: Texture; relief: Texture; finish: Texture };

type Surface = { rough?: number; metal?: number; high?: number };

const GREEN = "#46ff7a";
const AMBER = "#ffa62b";
const BLUE = "#4aa3ff";

/**
 * Draws the fronts of servers, switches and other rack equipment. Four pictures go together: the colors, the lights, how
 * far things stick out, and how rough and metallic they are (in green and blue; red is the pace of a blinking light).
 */
export function drawFronts(size: number, anisotropy: number): Sheet {
  const layers = Array.from({ length: 4 }, () => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d")!;
    context.scale(size / (COLUMNS * WIDTH), size / (ROWS * UNIT));
    return { canvas, context };
  });
  const [color, light, relief, finish] = layers.map((layer) => layer.context);
  light.fillStyle = "#000";
  light.fillRect(0, 0, COLUMNS * WIDTH, ROWS * UNIT);

  let seed = 7;
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  /** The top left corner of the front that is being drawn. */
  let left = 0;
  let top = 0;
  /** The color of the drive lights on it. */
  let tone = GREEN;

  /** A rectangle in millimeters, shaded from `from` at the top to `to` at the bottom. */
  const box = (x: number, y: number, w: number, h: number, from: string, to = from, { rough = 0.6, metal = 0.2, high = 0.5 }: Surface = {}, round = 0) => {
    const path = (context: CanvasRenderingContext2D) => {
      context.beginPath();
      context.roundRect(left + x, top + y, w, h, round);
      context.fill();
    };
    const shade = color.createLinearGradient(0, top + y, 0, top + y + h);
    shade.addColorStop(0, from);
    shade.addColorStop(1, to);
    color.fillStyle = shade;
    path(color);
    relief.fillStyle = `rgb(${[high, high, high].map((value) => Math.round(value * 255)).join(" ")})`;
    path(relief);
    finish.fillStyle = `rgb(0 ${Math.round(rough * 255)} ${Math.round(metal * 255)})`;
    path(finish);
  };
  /** A small light with a soft glow. `pace` from 0.1 to 1 makes it blink. */
  const led = (x: number, y: number, tone: string, radius = 0.9, pace = 0) => {
    color.fillStyle = tone;
    color.beginPath();
    color.arc(left + x, top + y, radius, 0, 7);
    color.fill();
    const glow = light.createRadialGradient(left + x, top + y, 0, left + x, top + y, radius * 4);
    glow.addColorStop(0, tone);
    glow.addColorStop(0.24, tone);
    glow.addColorStop(0.3, `${tone}50`);
    glow.addColorStop(1, `${tone}00`);
    light.fillStyle = glow;
    light.fillRect(left + x - radius * 4, top + y - radius * 4, radius * 8, radius * 8);
    if (!pace) return;
    finish.globalCompositeOperation = "lighter";
    finish.fillStyle = `rgb(${Math.round(pace * 255)} 0 0)`;
    finish.fillRect(left + x - radius * 4, top + y - radius * 4, radius * 8, radius * 8);
    finish.globalCompositeOperation = "source-over";
  };
  /** Rows of small round holes. */
  const holes = (x: number, y: number, w: number, h: number, step = 3.2, radius = 1.05) => {
    for (const [context, fill] of [[color, "#050506"], [relief, "#101010"]] as const) {
      context.fillStyle = fill;
      context.beginPath();
      for (let row = 0, at = y + step / 2; at < y + h - radius; at += step * 0.87, row++) {
        for (let along = x + step / 2 + (row % 2 ? step / 2 : 0); along < x + w - radius; along += step) {
          context.moveTo(left + along + radius, top + at);
          context.arc(left + along, top + at, radius, 0, 7);
        }
      }
      context.fill();
    }
  };
  const steel = { rough: 0.38, metal: 0.6, high: 0.75 };
  const chassis = (height: number, tone = "#17181a") => {
    box(0, 0, WIDTH, height, "#060607", "#060607", { high: 0.1, rough: 0.9, metal: 0 });
    box(0, 0.5, WIDTH, height - 1, tone, tone, { high: 0.45, rough: 0.55, metal: 0.3 });
  };
  /** The silver ears a server is held by. */
  const ears = (height: number) => {
    for (const x of [1, WIDTH - 23]) {
      box(x, 0.8, 22, height - 1.6, "#c3c6c9", "#8f9396", steel, 1.5);
      box(x + 3, height / 2 - 6, 16, 12, "#7b7f83", "#a6aaad", { ...steel, high: 0.95 }, 2);
      box(x + (x < 9 ? 20 : 0.6), 1.4, 0.8, height - 2.8, "#3a3c3f", "#3a3c3f", { high: 0.3 });
    }
  };
  /** A 2.5-inch drive in its carrier, standing up or lying down, with the dark red latch of a hot-swap part. */
  const drive = (x: number, y: number, w: number, h: number) => {
    const upright = h > w;
    box(x, y, w, h, "#08090a", "#08090a", { high: 0.15 });
    box(x + 0.6, y + 0.6, w - 1.2, h - 1.2, "#777b80", "#4b4e52", { rough: 0.5, metal: 0.45, high: 0.7 }, 1);
    if (upright) {
      holes(x + 1.6, y + 3, w - 3.2, h * 0.5, 2.7, 0.85);
      box(x + 2, y + h * 0.6, w - 4, h * 0.2, "#c0c4c8", "#8d9195", { ...steel, high: 0.9 }, 1);
      box(x + 2, y + h * 0.82, w - 4, 4.4, "#8a2433", "#641825", { rough: 0.5, metal: 0, high: 0.95 }, 1);
      led(x + w / 2, y + h * 0.955, tone, 0.95, chance() < 0.45 ? 0.15 + chance() * 0.8 : 0);
    } else {
      holes(x + 3, y + 1.6, w * 0.5, h - 3.2, 2.7, 0.85);
      box(x + w * 0.6, y + 2, w * 0.17, h - 4, "#c0c4c8", "#8d9195", { ...steel, high: 0.9 }, 1);
      box(x + w * 0.8, y + 2, 4.4, h - 4, "#8a2433", "#641825", { rough: 0.5, metal: 0, high: 0.95 }, 1);
      led(x + w * 0.94, y + h / 2, tone, 0.95, chance() < 0.45 ? 0.15 + chance() * 0.8 : 0);
    }
  };
  /** Power button, status lights and a USB port. */
  const controls = (x: number, y: number) => {
    box(x, y, 17, 32, "#1d1e20", "#121315", { high: 0.6 }, 1);
    box(x + 4, y + 3, 8, 8, "#5c6064", "#303235", { ...steel, high: 0.9 }, 4);
    led(x + 8, y + 7, GREEN, 1.2);
    led(x + 4, y + 16, GREEN, 0.9);
    led(x + 8.5, y + 16, chance() < 0.12 ? AMBER : GREEN, 0.9, chance() < 0.5 ? 0.5 : 0);
    if (chance() < 0.3) led(x + 13, y + 16, BLUE, 1);
    box(x + 3, y + 22, 12, 5, "#030303", "#1a1b1c", { high: 0.2 });
  };

  const draw: Record<Front, (height: number) => void> = {
    drives(height) {
      chassis(height);
      tone = chance() < 0.55 ? BLUE : GREEN;
      ears(height);
      for (let cage = 0; cage < 3; cage++) {
        const filled = cage < 1 || chance() < 0.75;
        for (let i = 0; i < 8; i++) {
          const x = 26 + cage * 137 + i * 16.6;
          if (filled) drive(x, 3, 16.6, height - 6);
          else {
            box(x, 3, 16.6, height - 6, "#4b4e52", "#34363a", { high: 0.55, rough: 0.6 }, 1);
            holes(x + 1.6, 6, 13.4, height - 12, 2.9, 0.95);
          }
        }
      }
      controls(438, 30);
      box(438, 4, 17, 22, "#1d1e20", "#121315", { high: 0.6 }, 1);
      holes(439, 5, 15, 20, 2.9, 0.95);
    },
    bigDrives(height) {
      chassis(height);
      tone = chance() < 0.55 ? BLUE : GREEN;
      ears(height);
      const h = (height - 6) / 3;
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < 4; i++) {
          const x = 26 + i * 107.6;
          const y = 3 + row * h;
          box(x, y, 107, h - 0.6, "#7d8186", "#505357", { rough: 0.5, metal: 0.45, high: 0.7 }, 1);
          holes(x + 14, y + 4, 62, h - 9, 3.4, 1.15);
          box(x + 80, y + 3, 15, h - 7, "#8d9195", "#5d6165", { ...steel, high: 0.9 }, 1);
          box(x + 97, y + 3, 6, h - 7, "#8a2433", "#641825", { rough: 0.5, metal: 0, high: 0.95 }, 1);
          led(x + 6, y + h * 0.35, tone, 1.1, chance() < 0.5 ? 0.15 + chance() * 0.8 : 0);
          led(x + 6, y + h * 0.68, chance() < 0.06 ? AMBER : GREEN, 1.1);
        }
      }
    },
    server(height) {
      chassis(height);
      tone = chance() < 0.55 ? BLUE : GREEN;
      ears(height);
      for (let row = 0; row < 2; row++) for (let i = 0; i < 4; i++) drive(26 + i * 72, 2.5 + row * 19.8, 71.4, 19.4);
      box(316, 2.5, 118, height - 5, "#bfc2c5", "#969a9d", { rough: 0.42, metal: 0.7, high: 0.62 }, 1);
      holes(319, 5, 112, height - 10, 3.7, 1.35);
      controls(438, 6);
    },
    switch(height) {
      chassis(height, "#c9cbcc");
      box(1, 1, WIDTH - 2, height - 2, "#d3d5d6", "#a9acae", { rough: 0.5, metal: 0.25, high: 0.6 }, 1);
      for (let group = 0; group < 4; group++) {
        box(56 + group * 88, 6, 86, 33, "#2b2d30", "#1b1c1e", { high: 0.55 }, 1);
        for (let port = 0; port < 12; port++) {
          const x = 58 + group * 88 + (port % 6) * 13.9;
          const y = port < 6 ? 9.5 : 24.5;
          box(x, y, 12, 11, "#020202", "#0c0d0e", { high: 0.05, rough: 0.9 });
          box(x + 1.5, port < 6 ? y + 8 : y, 9, 2, "#8a733c", "#6d5a2d", { ...steel, high: 0.2 });
          if (chance() < 0.7) led(x + 3, port < 6 ? 7.7 : 37.3, GREEN, 0.95, chance() < 0.6 ? 0.2 + chance() * 0.8 : 0);
        }
      }
      for (let i = 0; i < 4; i++) {
        box(412 + (i % 2) * 18, i < 2 ? 8 : 24, 16, 12, "#96999c", "#606467", steel);
        box(414 + (i % 2) * 18, i < 2 ? 10 : 26, 12, 8, "#030303", "#030303", { high: 0.1 });
      }
      led(34, 14, GREEN, 1.3);
      led(34, 24, GREEN, 1.3, 0.4);
      box(28, 31, 18, 6, "#8b8e90", "#8b8e90", { high: 0.6 });
    },
    patch(height) {
      chassis(height, "#1b1c1e");
      for (let i = 0; i < 24; i++) {
        const x = 24 + i * 17.6 + Math.floor(i / 6) * 4;
        box(x, 12, 15.5, 19, "#2f3134", "#202224", { high: 0.65 }, 1);
        box(x + 2, 16, 11.5, 11, "#020202", "#0a0a0b", { high: 0.05 });
        box(x + 1, 5, 13.5, 4.5, "#d9d9d4", "#c9c9c4", { rough: 0.8, metal: 0, high: 0.55 });
      }
    },
    blank(height) {
      chassis(height, "#1d1e20");
      box(1, 1, WIDTH - 2, height - 2, "#3c3f42", "#2a2c2e", { rough: 0.5, metal: 0.4, high: 0.6 }, 1);
      for (const x of [8, WIDTH - 13]) box(x, height / 2 - 2.5, 5, 5, "#8b8e90", "#5d6063", { ...steel, high: 0.8 }, 2.5);
    },
    blades(height) {
      chassis(height, "#101112");
      box(2, 2, WIDTH - 4, height - 4, "#3a3c3f", "#26282a", { rough: 0.5, metal: 0.5, high: 0.4 }, 3);
      const h = (height - 34) / 2;
      for (let row = 0; row < 2; row++) {
        for (let i = 0; i < 8; i++) {
          const x = 14 + i * 56.9;
          const y = 7 + row * (h + 2);
          box(x, y, 55.6, h, "#0a0a0b", "#0a0a0b", { high: 0.15 });
          box(x + 0.8, y + 0.8, 54, h - 1.6, "#d0d3d5", "#a1a5a8", { rough: 0.42, metal: 0.75, high: 0.65 }, 1.5);
          box(x + 5, y + 8, 21, h * 0.5, "#777b80", "#4b4e52", { rough: 0.5, metal: 0.45, high: 0.75 }, 1);
          box(x + 29, y + 8, 21, h * 0.5, "#777b80", "#4b4e52", { rough: 0.5, metal: 0.45, high: 0.75 }, 1);
          holes(x + 7, y + 12, 17, h * 0.34, 3, 1);
          holes(x + 31, y + 12, 17, h * 0.34, 3, 1);
          for (const at of [5, 29]) box(x + at + 2, y + 8 + h * 0.4, 17, 5, "#8a2433", "#641825", { rough: 0.5, metal: 0, high: 0.9 }, 1);
          holes(x + 5, y + h * 0.58, 45, h * 0.2, 3.6, 1.25);
          box(x + 16, y + h * 0.84, 24, 12, "#8a2433", "#641825", { rough: 0.45, metal: 0.1, high: 0.95 }, 2);
          led(x + 7, y + h * 0.9, GREEN, 1.5);
          led(x + 7, y + h * 0.83, GREEN, 1.2, 0.2 + chance() * 0.7);
          led(x + 47, y + h * 0.9, chance() < 0.12 ? BLUE : GREEN, 1.3);
        }
      }
      box(14, height - 24, WIDTH - 28, 19, "#1b1c1e", "#101112", { high: 0.5 }, 1);
      holes(16, height - 22, 180, 15, 3.6, 1.25);
      holes(286, height - 22, 180, 15, 3.6, 1.25);
      box(212, height - 22, 58, 15, "#9fb4bd", "#7d929b", { rough: 0.2, metal: 0, high: 0.6 });
      light.fillStyle = "#3c4a50";
      light.fillRect(left + 213, top + height - 21, 56, 13);
    },
    storage(height) {
      tone = BLUE;
      chassis(height, "#101112");
      ears(height);
      box(25, 2, 432, height - 4, "#2e3033", "#1a1b1d", { rough: 0.5, metal: 0.5, high: 0.5 }, 2);
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < 5; i++) {
          const x = 30 + i * 84.6;
          const y = 7 + row * ((height - 12) / 3);
          const h = (height - 12) / 3 - 3;
          box(x, y, 82, h, "#878b90", "#595d61", { rough: 0.45, metal: 0.55, high: 0.72 }, 1.5);
          holes(x + 5, y + 5, 56, h - 10, 4, 1.4);
          box(x + 64, y + 4, 13, h - 8, "#a5a9ac", "#74787b", { ...steel, high: 0.92 }, 1.5);
          led(x + 70, y + h - 8, tone, 1.4, chance() < 0.5 ? 0.15 + chance() * 0.8 : 0);
        }
      }
    },
    ups(height) {
      chassis(height, "#131416");
      box(2, 2, WIDTH - 4, height - 4, "#3a3c3f", "#25272a", { rough: 0.5, metal: 0.3, high: 0.6 }, 3);
      holes(14, 10, 150, height - 20, 5, 1.8);
      holes(318, 10, 150, height - 20, 5, 1.8);
      box(196, 24, 90, 48, "#0b0c0d", "#0b0c0d", { high: 0.4 }, 3);
      box(202, 30, 58, 34, "#aebfc4", "#8fa3a9", { rough: 0.2, metal: 0, high: 0.5 });
      light.fillStyle = "#3a464a";
      light.fillRect(left + 203, top + 31, 56, 32);
      led(272, 38, GREEN, 1.8);
      led(272, 50, GREEN, 1.4);
    },
  };

  const plan: [Front, number, number][] = [
    ["blades", 10, 1],
    ["storage", 4, 1],
    ["ups", 3, 1],
    ["drives", 2, 4],
    ["bigDrives", 2, 2],
    ["server", 1, 5],
    ["switch", 1, 3],
    ["patch", 1, 1],
    ["blank", 1, 1],
  ];
  const faces: Face[] = [];
  let row = 0;
  let column = 0;
  for (const [front, units, copies] of plan) {
    for (let copy = 0; copy < copies; copy++) {
      if (row + units > ROWS) {
        row = 0;
        column += 1;
      }
      left = column * WIDTH;
      top = row * UNIT;
      draw[front](units * UNIT);
      faces.push({ front, units, rect: [column / COLUMNS, 1 - (row + units) / ROWS, 1 / COLUMNS, units / ROWS] });
      row += units;
    }
  }

  const [colorMap, lightMap, reliefMap, finishMap] = layers.map(({ canvas }, index) => {
    const texture = new CanvasTexture(canvas);
    if (index < 2) texture.colorSpace = SRGBColorSpace;
    // Seen from the side for most of the aisle, so the texture has to stay sharp at a low angle.
    texture.anisotropy = anisotropy;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.magFilter = LinearFilter;
    return texture;
  });
  return { faces, color: colorMap, light: lightMap, relief: reliefMap, finish: finishMap };
}
