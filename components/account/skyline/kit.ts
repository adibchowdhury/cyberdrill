import { BoxGeometry, Color, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Vector3 } from "three";
import { ConvexGeometry } from "three/examples/jsm/geometries/ConvexGeometry.js";

/** Length of the whole trip in scene units. After it, the skyline starts again. */
export const LOOP = 560;
/** The skyline is drawn in blocks this long, so blocks out of view cost nothing. */
export const BLOCK = 70;

type Shape = "box" | "cyl" | "cone" | "ball" | "pyr";
/** `matte` is shaded by the moonlight, `lit` is a flat light such as a window. */
type Finish = "matte" | "lit";
type Point = [number, number, number];

export type Kit = ReturnType<typeof createKit>;

/** A piece of skyline that is moved as one: its place along the trip, and the offset it was built with. */
export type Piece = { object: Object3D; at: number; offset: number };

/** One window. Its light can be turned up and down: 0 is off, 1 is on, and up to 2 is a flare, brighter and larger. */
export type Pane = {
  x: number;
  y: number;
  z: number;
  /** Has its light on when the skyline is built. */
  lit: boolean;
  glow: number;
  /** Where `glow` is kept for the graphics card. */
  index: number;
  lights: InstancedBufferAttribute | null;
};

/** Sets the light of one window. */
export function setGlow(pane: Pane, glow: number) {
  pane.glow = glow;
  if (!pane.lights) return;
  pane.lights.setX(pane.index, glow);
  pane.lights.needsUpdate = true;
}

/** Shaded like a wall while the light is off, and a flat colour when it is on. */
function glass() {
  const material = new MeshStandardMaterial({ roughness: 0.95 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `attribute vec3 light;\nattribute float glow;\nvarying vec3 vLight;\nvarying float vGlow;\n${shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      float flare = clamp(glow - 1.0, 0.0, 1.0);
      vLight = mix(light, vec3(1.0), flare);
      vGlow = min(glow, 1.0);
      transformed *= 1.0 + 0.7 * flare;`,
    )}`;
    shader.fragmentShader = `varying vec3 vLight;\nvarying float vGlow;\n${shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      "#include <opaque_fragment>\n      gl_FragColor.rgb = mix(gl_FragColor.rgb, vLight, vGlow);",
    )}`;
  };
  return material;
}

/** A colour part of the way from one to another. */
export const mix = (from: string, to: string, amount: number) => `#${new Color(from).lerp(new Color(to), amount).getHexString()}`;

/** Random numbers that are the same on every visit, so the skyline never changes. */
function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return value / 2147483647;
  };
}

/** The building tools for the skyline. Thousands of small parts become one draw call per shape, finish and block. */
export function createKit() {
  const chance = seeded(5);
  const between = (low: number, high: number) => low + chance() * (high - low);
  const pick = <T,>(items: T[]) => items[Math.floor(chance() * items.length)];

  const shapes = {
    box: new BoxGeometry(1, 1, 1),
    cyl: new CylinderGeometry(0.5, 0.5, 1, 14),
    cone: new ConeGeometry(0.5, 1, 14),
    ball: new IcosahedronGeometry(0.5, 3),
    pyr: new ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4),
  };
  const finishes = { matte: new MeshStandardMaterial({ roughness: 0.95 }), lit: new MeshBasicMaterial() };
  const parts = new Map<string, { matrix: Matrix4; color: Color }[]>();
  const pieces: Piece[] = [];
  const panes: Pane[] = [];
  const glazing = new Map<number, { pane: Pane; matrix: Matrix4; off: Color; on: Color }[]>();
  const placer = new Object3D();

  /** One part: its shape, finish, centre, size, colour, and any turn in radians. */
  const p = (shape: Shape, finish: Finish, x: number, y: number, z: number, width: number, height: number, depth: number, color: string, turnZ = 0, turnX = 0) => {
    placer.position.set(x, y, z);
    placer.scale.set(width, height, depth);
    placer.rotation.set(turnX, 0, turnZ);
    placer.updateMatrix();
    const key = `${Math.floor(x / BLOCK)}|${shape}|${finish}`;
    const list = parts.get(key) ?? [];
    list.push({ matrix: placer.matrix.clone(), color: new Color(color) });
    parts.set(key, list);
  };

  /** One window: its centre, size, colour with the light off and on, and whether it starts with the light on. */
  const pane = (x: number, y: number, z: number, width: number, height: number, depth: number, off: string, on: string, lit: boolean) => {
    placer.position.set(x, y, z);
    placer.scale.set(width, height, depth);
    placer.rotation.set(0, 0, 0);
    placer.updateMatrix();
    const block = Math.floor(x / BLOCK);
    const list = glazing.get(block) ?? [];
    const one: Pane = { x, y, z, lit, glow: lit ? 1 : 0, index: list.length, lights: null };
    list.push({ pane: one, matrix: placer.matrix.clone(), off: new Color(off), on: new Color(on) });
    glazing.set(block, list);
    panes.push(one);
  };

  /** A wall of windows between two heights. `lit` is the share with the lights on. */
  const face = (x: number, front: number, width: number, bottom: number, top: number, lit: number, on = ["#dbe7ff", "#a9c6f5"], off = "#2b416b", gap = 1.05, floor = 1.35) => {
    const count = Math.max(2, Math.round((width - 0.4) / gap));
    const step = (width - 0.4) / count;
    for (let y = top - 0.9; y > bottom + 0.4; y -= floor) {
      for (let i = 0; i < count; i++) {
        const bright = chance() < lit;
        pane(x - width / 2 + 0.2 + step * (i + 0.5), y, front + 0.01, 0.5, 0.72, 0.06, off, bright ? pick(on) : on[0], bright);
      }
    }
  };

  /** A plain tower with windows on the front and a few lit ones on the sides. */
  const tower = (x: number, z: number, width: number, depth: number, bottom: number, top: number, color: string, lit = 0.2) => {
    p("box", "matte", x, (bottom + top) / 2, z, width, top - bottom, depth, color);
    face(x, z + depth / 2, width, bottom, top, lit);
    for (let y = top - 0.9; y > bottom + 0.4; y -= 1.35) {
      for (let k = 0; k < 5; k++) {
        for (const side of [-1, 1]) {
          if (chance() < lit) pane(x + (side * width) / 2, y, z + depth / 2 - (depth * (k + 0.5)) / 5, 0.06, 0.72, 0.5, color, "#a9c6f5", true);
        }
      }
    }
  };

  /** A straight bar between two points on a wall. */
  const bar = (x1: number, y1: number, x2: number, y2: number, z: number, thick: number, color: string, finish: Finish = "lit") =>
    p("box", finish, (x1 + x2) / 2, (y1 + y2) / 2, z, Math.hypot(x2 - x1, y2 - y1), thick, thick, color, Math.atan2(y2 - y1, x2 - x1));

  /** A barrel-shaped roof, round side to the front. */
  const vault = (x: number, z: number, width: number, depth: number, y: number, color: string) => p("cyl", "matte", x, y, z, width, depth, width, color, 0, Math.PI / 2);

  const pole = (x: number, bottom: number, top: number, z: number, thick: number, color = "#7f9fd2") => p("cyl", "matte", x, (bottom + top) / 2, z, thick, top - bottom, thick, color);

  /** Adds an object that is not made of parts. `at` is where it stands along the trip. */
  const solid = (object: Object3D, at: number) => {
    pieces.push({ object, at, offset: object.position.x });
  };

  /** A building with slanted sides, from its corner points. */
  const hull = (corners: Point[], color: string, at: number) =>
    solid(new Mesh(new ConvexGeometry(corners.map((corner) => new Vector3(...corner))), new MeshStandardMaterial({ color, roughness: 0.6, flatShading: true })), at);

  /** Everything built so far, ready to add to a scene. */
  const finish = () => {
    const blocks = new Map<string, Group>();
    for (const [key, list] of parts) {
      const [block, shape, look] = key.split("|") as [string, Shape, Finish];
      const mesh = new InstancedMesh(shapes[shape], finishes[look], list.length);
      list.forEach(({ matrix, color }, index) => {
        mesh.setMatrixAt(index, matrix);
        mesh.setColorAt(index, color);
      });
      mesh.computeBoundingSphere();
      const group = blocks.get(block) ?? new Group();
      group.add(mesh);
      blocks.set(block, group);
    }
    const windows = glass();
    for (const [block, list] of glazing) {
      const geometry = shapes.box.clone();
      const mesh = new InstancedMesh(geometry, windows, list.length);
      const colors = new Float32Array(list.length * 3);
      const lights = new InstancedBufferAttribute(new Float32Array(list.length), 1);
      list.forEach(({ pane: one, matrix, off, on }, index) => {
        mesh.setMatrixAt(index, matrix);
        mesh.setColorAt(index, off);
        on.toArray(colors, index * 3);
        one.lights = lights;
        setGlow(one, one.glow);
      });
      geometry.setAttribute("light", new InstancedBufferAttribute(colors, 3));
      geometry.setAttribute("glow", lights);
      mesh.computeBoundingSphere();
      const group = blocks.get(String(block)) ?? new Group();
      group.add(mesh);
      blocks.set(String(block), group);
    }
    return [...pieces, ...[...blocks].map(([block, object]) => ({ object, at: (Number(block) + 0.5) * BLOCK, offset: 0 }))];
  };

  return { panes, p, pane, chance, between, pick, face, tower, bar, vault, pole, solid, hull, finish };
}
