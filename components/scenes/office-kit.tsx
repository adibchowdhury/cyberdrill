"use client";

/**
 * The building kit of the Agent HQ office (`components/hq/office-scene.tsx`): its walls, glass, floors,
 * furniture, lighting set-up and figures. HQ is drawn from these, and so are the projects that take
 * place in an office (for example `components/sims/cyber/office-scene3d.tsx`), so a project office is a
 * small version of the HQ office, not a new style. Units are metres: x east, z south, y up.
 */

import { Environment, Lightformer, RoundedBox, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  CanvasTexture,
  Color,
  PCFShadowMap,
  RepeatWrapping,
  SRGBColorSpace,
  type Group,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
  type Texture,
  type WebGLRenderer,
} from "three";
import { LIVE } from "@/components/hq/static-batch";

/** A point on the floor: x, z. */
export type Point = [number, number];

/* ---------- renderer and light ---------- */

/** The renderer settings HQ uses: soft shadows, filmic tone mapping, a slightly bright exposure. */
export function setUpRenderer(gl: WebGLRenderer) {
  gl.shadowMap.type = PCFShadowMap;
  gl.toneMapping = ACESFilmicToneMapping;
  gl.outputColorSpace = SRGBColorSpace;
  gl.toneMappingExposure = 1.25;
}

/** The daytime sky behind the building. */
export const DAY_SKY = "#bcd4e8";

/**
 * Soft reflections and fill: a small studio of light panels, rendered once into an environment
 * map (no downloads, nothing per frame). Ceiling panels overhead, daylight strips at the windows.
 */
export function OfficeEnvironment({ intensity }: { intensity: number }) {
  return (
    <Environment frames={1} resolution={128} environmentIntensity={intensity}>
      <Lightformer form="rect" intensity={2.2} color="#fff4e0" position={[0, 8, 0]} rotation-x={Math.PI / 2} scale={[14, 6, 1]} />
      <Lightformer form="rect" intensity={1.4} color="#fff4e0" position={[-8, 8, 4]} rotation-x={Math.PI / 2} scale={[8, 3, 1]} />
      <Lightformer form="rect" intensity={1.4} color="#fff4e0" position={[8, 8, -4]} rotation-x={Math.PI / 2} scale={[8, 3, 1]} />
      <Lightformer form="rect" intensity={1.1} color="#dbeafe" position={[0, 3, -12]} scale={[24, 3, 1]} />
      <Lightformer form="rect" intensity={0.8} color="#dbeafe" position={[-12, 3, 0]} rotation-y={Math.PI / 2} scale={[20, 3, 1]} />
      <Lightformer form="rect" intensity={0.8} color="#dbeafe" position={[12, 3, 0]} rotation-y={-Math.PI / 2} scale={[20, 3, 1]} />
      <Lightformer form="rect" intensity={0.5} color="#e7e5e4" position={[0, -4, 0]} rotation-x={-Math.PI / 2} scale={[30, 30, 1]} />
    </Environment>
  );
}

/* ---------- text ---------- */

/**
 * A flat text texture drawn on a 2D canvas, so labels live inside the 3D scene. Without a `font`,
 * one line is sized to fill the canvas; with one, the text is drawn in that font and may have
 * several lines.
 */
export function useTextTexture(text: string, color: string, background: string | null, width = 256, height = 96, font?: string) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d")!;
    if (background) {
      context.fillStyle = background;
      context.fillRect(0, 0, width, height);
    }
    context.fillStyle = color;
    context.textAlign = "center";
    context.textBaseline = "middle";
    if (font) {
      context.font = font;
      const size = Number(/(\d+)px/.exec(font)?.[1] ?? 38);
      const lines = text.split("\n");
      lines.forEach((line, index) => context.fillText(line, width / 2, height / 2 + (index - (lines.length - 1) / 2) * size * 1.1));
    } else {
      let fontSize = Math.round(height * 0.55);
      context.font = `bold ${fontSize}px system-ui, sans-serif`;
      const fits = width * 0.9;
      const measured = context.measureText(text).width;
      if (measured > fits) {
        fontSize = Math.floor((fontSize * fits) / measured);
        context.font = `bold ${fontSize}px system-ui, sans-serif`;
      }
      context.fillText(text, width / 2, height / 2 + 2);
    }
    const result = new CanvasTexture(canvas);
    result.colorSpace = SRGBColorSpace;
    return result;
  }, [text, color, background, width, height, font]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

let glow: Texture | null = null;

/** A soft pool of light, bright in the middle and fading to nothing: painted light instead of real lights, which cost every frame. */
export function glowTexture() {
  if (glow) return glow;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const context = canvas.getContext("2d")!;
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.5, "rgba(255,255,255,0.35)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  glow = new CanvasTexture(canvas);
  glow.colorSpace = SRGBColorSpace;
  return glow;
}

/* ---------- dimensions and palette ---------- */

/** Floor to ceiling. Interior glass walls run the full height. */
export const WALL_H = 3.8;
export const WALL_T = 0.3;
/** Window sill and head heights, and the top of a door. */
export const SILL = 0.6;
export const HEAD = 3.2;
export const DOOR_HEAD = 2.4;

export const WALL_COLOR = "#f1eee8";
export const FRAME = "#2c2c30";
export const OAK = "#c49a6c";
export const WHITE = "#f4f3f0";
/** Desk tops everywhere but the founder's and operations offices are white, as in the plan. */
export const DESK_WHITE = "#eeeeec";
export const STEEL = "#3f3f46";

/** Objects on this layer cast shadows but are never drawn: the roof and the walls cut away for the view. */
export const SHADOW_LAYER = 1;
export const noRaycast = () => undefined;

export function seeded(seed: number) {
  let state = Math.abs(Math.floor(seed * 9973)) % 2147483646 || 1;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** Children cast shadows (so sunlight only comes in through the windows) but are not drawn. */
export function ShadowOnly({ children }: { children: ReactNode }) {
  const group = useRef<Group>(null);
  useLayoutEffect(() => {
    group.current?.traverse((object) => {
      object.layers.set(SHADOW_LAYER);
      if ((object as Mesh).isMesh) object.castShadow = true;
    });
  });
  return <group ref={group}>{children}</group>;
}

/* ---------- textures ---------- */

export function useCanvasTexture(draw: (context: CanvasRenderingContext2D, size: number) => void, repeat: [number, number], size = 1024) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    draw(canvas.getContext("2d")!, size);
    const result = new CanvasTexture(canvas);
    result.wrapS = RepeatWrapping;
    result.wrapT = RepeatWrapping;
    result.repeat.set(repeat[0], repeat[1]);
    result.colorSpace = SRGBColorSpace;
    result.anisotropy = 8;
    return result;
    // draw is a module-level function; repeat values are stable numbers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repeat[0], repeat[1], size]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

/** Light oak planks; one canvas tile is 4 m square. */
export function drawOak(context: CanvasRenderingContext2D, size: number) {
  const random = seeded(3);
  const rows = 20;
  const rowHeight = size / rows;
  for (let row = 0; row < rows; row += 1) {
    let x = -random() * 500;
    while (x < size) {
      const length = 300 + random() * 380;
      const tone = 0.9 + random() * 0.14;
      context.fillStyle = `rgb(${Math.round(214 * tone)},${Math.round(182 * tone)},${Math.round(140 * tone)})`;
      context.fillRect(x, row * rowHeight, length, rowHeight);
      context.strokeStyle = "rgba(130,90,50,0.12)";
      context.lineWidth = 1;
      for (let grain = 0; grain < 5; grain += 1) {
        const y = row * rowHeight + random() * rowHeight;
        context.beginPath();
        context.moveTo(x, y);
        context.bezierCurveTo(x + length / 3, y + (random() - 0.5) * 6, x + (2 * length) / 3, y + (random() - 0.5) * 6, x + length, y);
        context.stroke();
      }
      context.fillStyle = "rgba(90,60,30,0.35)";
      context.fillRect(x, row * rowHeight, 2, rowHeight);
      x += length;
    }
    context.fillStyle = "rgba(90,60,30,0.28)";
    context.fillRect(0, row * rowHeight, size, 1.5);
  }
}

/** Pale polished stone tiles, 1 m square; one canvas tile is 4 m square. */
export function drawStone(context: CanvasRenderingContext2D, size: number) {
  const random = seeded(7);
  const tiles = 4;
  const step = size / tiles;
  for (let row = 0; row < tiles; row += 1)
    for (let column = 0; column < tiles; column += 1) {
      const tone = 0.95 + random() * 0.05;
      context.fillStyle = `rgb(${Math.round(212 * tone)},${Math.round(207 * tone)},${Math.round(199 * tone)})`;
      context.fillRect(column * step, row * step, step, step);
      for (let fleck = 0; fleck < 40; fleck += 1) {
        context.fillStyle = `rgba(120,115,105,${0.04 + random() * 0.05})`;
        context.fillRect(column * step + random() * step, row * step + random() * step, 2, 2);
      }
    }
  context.fillStyle = "rgba(140,135,125,0.45)";
  for (let line = 0; line <= tiles; line += 1) {
    context.fillRect(line * step - 1, 0, 2, size);
    context.fillRect(0, line * step - 1, size, 2);
  }
}

/** Oak planks over part of the floor, for the founder's and operations offices. */
export function WoodFloor({ area }: { area: [number, number, number, number] }) {
  const [x0, x1, z0, z1] = area;
  const map = useCanvasTexture(drawOak, [(x1 - x0) / 4, (z1 - z0) / 4]);
  return (
    <mesh rotation-x={-Math.PI / 2} position={[(x0 + x1) / 2, 0.005, (z0 + z1) / 2]} receiveShadow>
      <planeGeometry args={[x1 - x0, z1 - z0]} />
      <meshStandardMaterial map={map} roughness={0.5} />
    </mesh>
  );
}

/** Soft carpet tiles: a pale speckle the colour tints. One canvas tile is 2 m square. */
export function drawCarpet(context: CanvasRenderingContext2D, size: number) {
  const random = seeded(11);
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, size, size);
  for (let dot = 0; dot < 26000; dot += 1) {
    const shade = 200 + Math.floor(random() * 55);
    context.fillStyle = `rgb(${shade},${shade},${shade})`;
    context.fillRect(random() * size, random() * size, 2, 2);
  }
  context.strokeStyle = "rgba(0,0,0,0.06)";
  context.lineWidth = 2;
  for (let line = 0; line <= 4; line += 1) {
    const at = (line * size) / 4;
    context.beginPath();
    context.moveTo(at, 0);
    context.lineTo(at, size);
    context.moveTo(0, at);
    context.lineTo(size, at);
    context.stroke();
  }
}

/** Large pale porcelain tiles for the kitchen. One canvas tile is 2.4 m square. */
export function drawTile(context: CanvasRenderingContext2D, size: number) {
  const random = seeded(5);
  const tiles = 4;
  const step = size / tiles;
  for (let row = 0; row < tiles; row += 1) {
    for (let column = 0; column < tiles; column += 1) {
      const shade = 226 + Math.floor(random() * 14);
      context.fillStyle = `rgb(${shade},${shade - 3},${shade - 8})`;
      context.fillRect(column * step, row * step, step, step);
    }
  }
  context.fillStyle = "#b8b2a8";
  for (let line = 0; line <= tiles; line += 1) {
    context.fillRect(line * step - 2, 0, 4, size);
    context.fillRect(0, line * step - 2, size, 4);
  }
}

/* ---------- building shell ---------- */

/** An opening in an outside wall: a window (sill to head) or a door (floor to door head). */
export type Opening = { at: number; width: number; door?: boolean };

/**
 * An outside wall built around its openings. Local x runs along the wall and local +z faces into
 * the building. A cut-away wall is drawn only up to the window sills, so you can see in, while its
 * full height still blocks the sun.
 */
export function OuterWall({
  length,
  openings,
  position,
  rotation,
  cutaway = false,
}: {
  length: number;
  openings: Opening[];
  position: [number, number, number];
  rotation: number;
  cutaway?: boolean;
}) {
  const sorted = [...openings].sort((a, b) => a.at - b.at);
  const piers: [number, number][] = [];
  let cursor = -length / 2;
  for (const opening of sorted) {
    piers.push([cursor, opening.at - opening.width / 2]);
    cursor = opening.at + opening.width / 2;
  }
  piers.push([cursor, length / 2]);
  const solid = piers.filter(([from, to]) => to - from > 0.01);
  const wall = <meshStandardMaterial color={WALL_COLOR} roughness={0.92} />;

  const lower = (
    <group>
      {solid.map(([from, to]) => (
        <mesh key={from} position={[(from + to) / 2, SILL / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[to - from, SILL, WALL_T]} />
          {wall}
        </mesh>
      ))}
      {sorted
        .filter((opening) => !opening.door)
        .map((opening) => (
          <group key={opening.at}>
            <mesh position={[opening.at, SILL / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[opening.width, SILL, WALL_T]} />
              {wall}
            </mesh>
            <mesh position={[opening.at, SILL + 0.02, WALL_T / 2 + 0.06]} castShadow receiveShadow>
              <boxGeometry args={[opening.width + 0.16, 0.04, 0.16]} />
              <meshStandardMaterial color="#e7e2da" roughness={0.6} />
            </mesh>
          </group>
        ))}
    </group>
  );

  const upper = (
    <group>
      {solid.map(([from, to]) => (
        <mesh key={from} position={[(from + to) / 2, SILL + (WALL_H - SILL) / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[to - from, WALL_H - SILL, WALL_T]} />
          {wall}
        </mesh>
      ))}
      {sorted.map((opening) => {
        const top = opening.door ? DOOR_HEAD : HEAD;
        return (
          <mesh key={opening.at} position={[opening.at, top + (WALL_H - top) / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[opening.width, WALL_H - top, WALL_T]} />
            {wall}
          </mesh>
        );
      })}
      {/* window frames: outer frame, a centre mullion and a transom */}
      {sorted.map((opening) => {
        const bottom = opening.door ? 0 : SILL;
        const top = opening.door ? DOOR_HEAD : HEAD;
        const height = top - bottom;
        const frame = <meshStandardMaterial color={FRAME} roughness={0.5} metalness={0.3} />;
        return (
          <group key={`f${opening.at}`} position={[opening.at, bottom, 0]}>
            {[-1, 1].map((side) => (
              <mesh key={side} position={[(side * opening.width) / 2, height / 2, 0]} castShadow>
                <boxGeometry args={[0.07, height, WALL_T + 0.02]} />
                {frame}
              </mesh>
            ))}
            <mesh position={[0, height - 0.035, 0]} castShadow>
              <boxGeometry args={[opening.width, 0.07, WALL_T + 0.02]} />
              {frame}
            </mesh>
            <mesh position={[0, height / 2, 0]} castShadow>
              <boxGeometry args={[0.05, height, 0.08]} />
              {frame}
            </mesh>
            {opening.door ? null : (
              <mesh position={[0, height * 0.78, 0]} castShadow>
                <boxGeometry args={[opening.width, 0.05, 0.08]} />
                {frame}
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );

  const cap = (
    <mesh position={[0, WALL_H + 0.06, 0]} castShadow>
      <boxGeometry args={[length + 0.1, 0.12, WALL_T + 0.08]} />
      <meshStandardMaterial color="#3a3a40" roughness={0.6} />
    </mesh>
  );

  return (
    <group position={position} rotation-y={rotation}>
      {lower}
      {cutaway ? null : cap}
      {cutaway ? (
        <ShadowOnly>{upper}</ShadowOnly>
      ) : (
        <>
          {upper}
          {sorted.map((opening) => {
            const bottom = opening.door ? 0 : SILL;
            const top = opening.door ? DOOR_HEAD : HEAD;
            return (
              <mesh key={`g${opening.at}`} position={[opening.at, (bottom + top) / 2, 0]} raycast={noRaycast}>
                <planeGeometry args={[opening.width, top - bottom]} />
                <meshStandardMaterial color="#cfe3f0" transparent opacity={0.12} roughness={0.05} side={2} depthWrite={false} />
              </mesh>
            );
          })}
        </>
      )}
    </group>
  );
}

/* ---------- interior building blocks ---------- */

/** A floor-to-ceiling glass wall from one floor point to another, with an optional door (distance along the wall). */
export function GlassWall({ from, to, door }: { from: [number, number]; to: [number, number]; door?: number }) {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const length = Math.hypot(dx, dz);
  const angle = -Math.atan2(dz, dx);
  const doorWidth = 1;
  const segments: [number, number][] =
    door === undefined
      ? [[0, length]]
      : [
          [0, door - doorWidth / 2],
          [door + doorWidth / 2, length],
        ];
  const panes = segments.filter(([a, b]) => b - a > 0.05);
  const posts = panes.flatMap(([a, b]) => {
    const count = Math.max(1, Math.round((b - a) / 1.4));
    return Array.from({ length: count + 1 }, (_, index) => a + ((b - a) * index) / count);
  });
  const frame = <meshStandardMaterial color={FRAME} roughness={0.5} metalness={0.3} />;
  return (
    <group position={[from[0], 0, from[1]]} rotation-y={angle}>
      {panes.map(([a, b]) => (
        <group key={a}>
          <mesh position={[(a + b) / 2, WALL_H / 2, 0]} raycast={noRaycast}>
            <boxGeometry args={[b - a, WALL_H, 0.02]} />
            <meshStandardMaterial color="#dbeafe" transparent opacity={0.14} roughness={0.04} metalness={0.2} envMapIntensity={1.6} depthWrite={false} />
          </mesh>
          {/* frosted privacy band */}
          <mesh position={[(a + b) / 2, 1.3, 0]} raycast={noRaycast}>
            <boxGeometry args={[b - a, 0.32, 0.025]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={0.55} depthWrite={false} />
          </mesh>
          <mesh position={[(a + b) / 2, 0.04, 0]} castShadow receiveShadow>
            <boxGeometry args={[b - a, 0.08, 0.08]} />
            {frame}
          </mesh>
        </group>
      ))}
      <mesh position={[length / 2, WALL_H - 0.04, 0]} castShadow>
        <boxGeometry args={[length, 0.08, 0.08]} />
        {frame}
      </mesh>
      {posts.map((x) => (
        <mesh key={x} position={[x, WALL_H / 2, 0]} castShadow>
          <boxGeometry args={[0.05, WALL_H, 0.07]} />
          {frame}
        </mesh>
      ))}
      {door === undefined ? null : (
        <group>
          {/* glass above the door and the door itself, standing open */}
          <mesh position={[door, DOOR_HEAD, 0]} castShadow>
            <boxGeometry args={[doorWidth, 0.06, 0.07]} />
            {frame}
          </mesh>
          <mesh position={[door, (DOOR_HEAD + WALL_H) / 2, 0]} raycast={noRaycast}>
            <boxGeometry args={[doorWidth, WALL_H - DOOR_HEAD, 0.02]} />
            <meshStandardMaterial color="#dbeafe" transparent opacity={0.14} roughness={0.04} metalness={0.2} envMapIntensity={1.6} depthWrite={false} />
          </mesh>
          <group position={[door - doorWidth / 2, 0, 0]} rotation-y={-1.15}>
            <mesh position={[doorWidth / 2, DOOR_HEAD / 2, 0]} raycast={noRaycast}>
              <boxGeometry args={[doorWidth - 0.04, DOOR_HEAD - 0.04, 0.03]} />
              <meshStandardMaterial color="#dbeafe" transparent opacity={0.16} roughness={0.05} depthWrite={false} />
            </mesh>
            <mesh position={[doorWidth - 0.12, 1.05, 0.04]}>
              <boxGeometry args={[0.03, 0.5, 0.03]} />
              <meshStandardMaterial color="#d4d4d8" metalness={0.8} roughness={0.25} />
            </mesh>
          </group>
        </group>
      )}
    </group>
  );
}

export const GREENS = ["#3e7d3c", "#4d8f45", "#2f6b36", "#5a9a4c", "#36753f"];

export type PlantKind = "bush" | "tall" | "snake" | "palm";

export function Plant({
  position,
  kind = "bush",
  scale = 1,
  pot = "#c0704a",
}: {
  position: [number, number, number];
  kind?: PlantKind;
  scale?: number;
  pot?: string;
}) {
  const parts = useMemo(() => {
    const random = seeded(position[0] * 3.1 + position[2] * 7.7 + 1);
    return Array.from({ length: 10 }, () => [random(), random(), random(), random()]);
  }, [position]);
  const potHeight = kind === "tall" || kind === "palm" ? 0.5 : 0.4;
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, potHeight / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.24, 0.18, potHeight, 16]} />
        <meshStandardMaterial color={pot} roughness={0.8} />
      </mesh>
      <mesh position={[0, potHeight - 0.02, 0]}>
        <cylinderGeometry args={[0.22, 0.22, 0.03, 16]} />
        <meshStandardMaterial color="#3b2a1d" roughness={1} />
      </mesh>
      {kind === "bush"
        ? parts.slice(0, 5).map(([a, b, c, d], index) => (
            <mesh key={index} position={[(a - 0.5) * 0.3, potHeight + 0.2 + b * 0.3, (c - 0.5) * 0.3]} castShadow>
              <icosahedronGeometry args={[0.2 + d * 0.1, 1]} />
              <meshStandardMaterial color={GREENS[index % GREENS.length]} roughness={0.85} flatShading />
            </mesh>
          ))
        : null}
      {kind === "tall" ? (
        <>
          <mesh position={[0, potHeight + 0.7, 0]} castShadow>
            <cylinderGeometry args={[0.025, 0.035, 1.4, 6]} />
            <meshStandardMaterial color="#6b4a2b" />
          </mesh>
          {parts.map(([a, b, c, d], index) => {
            const angle = a * Math.PI * 2;
            const height = potHeight + 0.6 + b * 1.1;
            return (
              <mesh
                key={index}
                position={[Math.cos(angle) * (0.12 + d * 0.12), height, Math.sin(angle) * (0.12 + d * 0.12)]}
                rotation={[c - 0.5, angle, 0.6]}
                scale={[1, 0.35, 0.7]}
                castShadow
              >
                <sphereGeometry args={[0.2, 8, 6]} />
                <meshStandardMaterial color={GREENS[index % GREENS.length]} roughness={0.7} />
              </mesh>
            );
          })}
        </>
      ) : null}
      {kind === "snake"
        ? parts.slice(0, 8).map(([a, b, c], index) => (
            <mesh
              key={index}
              position={[(a - 0.5) * 0.22, potHeight + 0.3 + b * 0.1, (c - 0.5) * 0.22]}
              rotation={[(c - 0.5) * 0.3, a * 3, (a - 0.5) * 0.3]}
              castShadow
            >
              <boxGeometry args={[0.07, 0.6 + b * 0.35, 0.015]} />
              <meshStandardMaterial color={index % 2 ? "#3f6b2e" : "#557d3a"} roughness={0.7} />
            </mesh>
          ))
        : null}
      {kind === "palm"
        ? parts.map(([a, b], index) => {
            const angle = (index / parts.length) * Math.PI * 2 + a;
            return (
              <group key={index} position={[0, potHeight + 0.1, 0]} rotation={[0, angle, 0]}>
                <mesh position={[0, 0.55 + b * 0.25, 0.25]} rotation-x={0.55 + b * 0.3} castShadow>
                  <boxGeometry args={[0.16, 1.1 + b * 0.3, 0.015]} />
                  <meshStandardMaterial color={GREENS[index % GREENS.length]} roughness={0.75} />
                </mesh>
              </group>
            );
          })
        : null}
    </group>
  );
}

export function Desk({
  position,
  rotation = 0,
  width = 1.6,
  depth = 0.8,
  color = OAK,
}: {
  position: [number, number, number];
  rotation?: number;
  width?: number;
  depth?: number;
  color?: string;
}) {
  return (
    <group position={position} rotation-y={rotation}>
      <mesh position={[0, 0.74, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, 0.04, depth]} />
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>
      {/* keyboard and mouse on the near side, where the chair is */}
      <mesh position={[0, 0.772, -depth / 2 + 0.2]} castShadow>
        <boxGeometry args={[0.44, 0.022, 0.14]} />
        <meshStandardMaterial color="#27272a" roughness={0.6} />
      </mesh>
      <mesh position={[0.36, 0.772, -depth / 2 + 0.2]}>
        <boxGeometry args={[0.06, 0.022, 0.1]} />
        <meshStandardMaterial color="#27272a" roughness={0.6} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[(side * (width - 0.12)) / 2, 0, 0]}>
          <mesh position={[0, 0.36, 0]} castShadow>
            <boxGeometry args={[0.04, 0.72, depth - 0.1]} />
            <meshStandardMaterial color={WHITE} roughness={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** A monitor whose screen faces local +z. */
export function Monitor({
  position,
  rotation = 0,
  color = "#93c5fd",
  screen,
}: {
  position: [number, number, number];
  rotation?: number;
  color?: string;
  /** Shown instead of the plain colour, like scrolling code while its agent works. */
  screen?: Texture | null;
}) {
  return (
    <group position={position} rotation-y={rotation}>
      <mesh position={[0, 0.3, 0]} castShadow>
        <boxGeometry args={[0.62, 0.38, 0.03]} />
        <meshStandardMaterial color="#111113" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.3, 0.017]}>
        <planeGeometry args={[0.58, 0.34]} />
        {screen ? (
          <meshBasicMaterial map={screen} toneMapped={false} />
        ) : (
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} roughness={0.3} />
        )}
      </mesh>
      <mesh position={[0, 0.07, -0.03]}>
        <boxGeometry args={[0.04, 0.14, 0.04]} />
        <meshStandardMaterial color="#a1a1aa" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.005, -0.02]}>
        <boxGeometry args={[0.22, 0.01, 0.16]} />
        <meshStandardMaterial color="#a1a1aa" metalness={0.6} roughness={0.3} />
      </mesh>
    </group>
  );
}

/** An office chair whose seat faces local +z. */
export function Chair({ position, rotation = 0, color = "#4b5563" }: { position: [number, number, number]; rotation?: number; color?: string }) {
  return (
    <group position={position} rotation-y={rotation}>
      <RoundedBox args={[0.5, 0.08, 0.48]} radius={0.03} position={[0, 0.48, 0]} castShadow>
        <meshStandardMaterial color={color} roughness={0.9} />
      </RoundedBox>
      <RoundedBox args={[0.48, 0.55, 0.06]} radius={0.03} position={[0, 0.82, -0.24]} rotation-x={-0.1} castShadow>
        <meshStandardMaterial color={color} roughness={0.9} />
      </RoundedBox>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.44, 6]} />
        <meshStandardMaterial color="#9ca3af" metalness={0.7} roughness={0.3} />
      </mesh>
      {[0, 1, 2, 3, 4].map((leg) => (
        <mesh key={leg} position={[Math.cos((leg * Math.PI * 2) / 5) * 0.15, 0.04, Math.sin((leg * Math.PI * 2) / 5) * 0.15]} rotation-y={(-leg * Math.PI * 2) / 5}>
          <boxGeometry args={[0.3, 0.03, 0.04]} />
          <meshStandardMaterial color="#27272a" />
        </mesh>
      ))}
    </group>
  );
}

/** A sofa facing local +z. */
export function Sofa({ position, rotation = 0, color, length = 2.1 }: { position: [number, number, number]; rotation?: number; color: string; length?: number }) {
  return (
    <group position={position} rotation-y={rotation}>
      <RoundedBox args={[length, 0.42, 0.9]} radius={0.08} position={[0, 0.3, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={color} roughness={0.95} />
      </RoundedBox>
      <RoundedBox args={[length, 0.5, 0.22]} radius={0.08} position={[0, 0.7, -0.34]} castShadow>
        <meshStandardMaterial color={color} roughness={0.95} />
      </RoundedBox>
      {[-1, 1].map((side) => (
        <RoundedBox key={side} args={[0.2, 0.36, 0.9]} radius={0.06} position={[side * (length / 2 - 0.1), 0.6, 0]} castShadow>
          <meshStandardMaterial color={color} roughness={0.95} />
        </RoundedBox>
      ))}
      {[-0.45, 0.45].map((x) => (
        <RoundedBox key={x} args={[0.4, 0.34, 0.12]} radius={0.05} position={[x * (length / 2.1), 0.68, -0.2]} rotation-x={-0.25} castShadow>
          <meshStandardMaterial color="#f5efe6" roughness={1} />
        </RoundedBox>
      ))}
    </group>
  );
}

export function Armchair({ position, rotation = 0, color }: { position: [number, number, number]; rotation?: number; color: string }) {
  return <Sofa position={position} rotation={rotation} color={color} length={0.95} />;
}

export function CoffeeTable({ position, round = false, size = [1.1, 0.6] }: { position: [number, number, number]; round?: boolean; size?: [number, number] }) {
  return (
    <group position={position}>
      {round ? (
        <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[size[0] / 2, size[0] / 2, 0.04, 28]} />
          <meshStandardMaterial color={OAK} roughness={0.5} />
        </mesh>
      ) : (
        <RoundedBox args={[size[0], 0.04, size[1]]} radius={0.015} position={[0, 0.4, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={OAK} roughness={0.5} />
        </RoundedBox>
      )}
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.04, 0.12, 0.4, 10]} />
        <meshStandardMaterial color="#27272a" />
      </mesh>
    </group>
  );
}

export function Rug({ position, size, color }: { position: [number, number, number]; size: [number, number]; color: string }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[position[0], 0.012, position[2]]} receiveShadow>
      <planeGeometry args={size} />
      <meshStandardMaterial color={color} roughness={1} />
    </mesh>
  );
}

export function FloorLamp({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.02, 0]}>
        <cylinderGeometry args={[0.16, 0.16, 0.03, 14]} />
        <meshStandardMaterial color="#27272a" />
      </mesh>
      <mesh position={[0, 0.8, 0]}>
        <cylinderGeometry args={[0.015, 0.015, 1.6, 6]} />
        <meshStandardMaterial color="#27272a" />
      </mesh>
      <mesh position={[0, 1.62, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.22, 0.26, 16, 1, true]} />
        <meshStandardMaterial color="#f3e8d2" emissive="#fde7b0" emissiveIntensity={0.5} side={2} />
      </mesh>
    </group>
  );
}

/** A framed print on a wall, facing local +z. */
export function Art({ position, rotation = 0, size = [1, 0.7], colors }: { position: [number, number, number]; rotation?: number; size?: [number, number]; colors: string[] }) {
  return (
    <group position={position} rotation-y={rotation}>
      <mesh castShadow>
        <boxGeometry args={[size[0] + 0.08, size[1] + 0.08, 0.03]} />
        <meshStandardMaterial color="#1c1917" />
      </mesh>
      <mesh position={[0, 0, 0.017]}>
        <planeGeometry args={size} />
        <meshStandardMaterial color="#f5f0e8" />
      </mesh>
      {colors.map((color, index) => (
        <mesh key={index} position={[(index - (colors.length - 1) / 2) * (size[0] / (colors.length + 0.5)), (index % 2 ? 0.08 : -0.06) * size[1], 0.02]}>
          <circleGeometry args={[size[1] * (0.22 + (index % 3) * 0.05), 24]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ))}
    </group>
  );
}

export function Bookshelf({ position, rotation = 0, width = 1.6 }: { position: [number, number, number]; rotation?: number; width?: number }) {
  const books = useMemo(() => {
    const random = seeded(position[0] + position[2] * 2 + 5);
    const result: { shelf: number; x: number; h: number; w: number; color: string }[] = [];
    for (let shelf = 0; shelf < 4; shelf += 1) {
      let x = -width / 2 + 0.08;
      while (x < width / 2 - 0.2) {
        const w = 0.05 + random() * 0.05;
        if (random() > 0.15) {
          result.push({ shelf, x: x + w / 2, h: 0.24 + random() * 0.1, w, color: ["#7c2d12", "#1e3a8a", "#365314", "#a16207", "#57534e", "#9f1239", "#e7e5e4"][Math.floor(random() * 7)] });
        }
        x += w + 0.01;
      }
    }
    return result;
  }, [position, width]);
  return (
    <group position={position} rotation-y={rotation}>
      {[0, 1, 2, 3, 4].map((shelf) => (
        <mesh key={shelf} position={[0, 0.04 + shelf * 0.48, 0]} castShadow receiveShadow>
          <boxGeometry args={[width, 0.03, 0.35]} />
          <meshStandardMaterial color={WHITE} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[(side * width) / 2, 1, 0]} castShadow>
          <boxGeometry args={[0.03, 2, 0.35]} />
          <meshStandardMaterial color={WHITE} />
        </mesh>
      ))}
      {books.map((book, index) => (
        <mesh key={index} position={[book.x, 0.06 + book.shelf * 0.48 + book.h / 2, 0.02]} castShadow>
          <boxGeometry args={[book.w, book.h, 0.24]} />
          <meshStandardMaterial color={book.color} roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

/** A flat screen facing local +z with text drawn on it. */
export function Screen({ position, rotation = 0, size, text, color }: { position: [number, number, number]; rotation?: number; size: [number, number]; text: string; color: string }) {
  const texture = useTextTexture(text, color, "#0f172a", 512, Math.round((512 * size[1]) / size[0]));
  return (
    <group position={position} rotation-y={rotation}>
      <mesh castShadow>
        <boxGeometry args={[size[0] + 0.08, size[1] + 0.08, 0.05]} />
        <meshStandardMaterial color="#09090b" />
      </mesh>
      <mesh position={[0, 0, 0.027]}>
        <planeGeometry args={size} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** A name sign hung on the outside of an office's glass wall, facing local +z. */
export function Nameplate({ position, rotation = 0, text, color }: { position: [number, number, number]; rotation?: number; text: string; color: string }) {
  const texture = useTextTexture(text, "#1c1917", "#ffffff", 512, 88);
  return (
    <group position={position} rotation-y={rotation}>
      <mesh>
        <boxGeometry args={[1.9, 0.34, 0.03]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0, 0, 0.017]}>
        <planeGeometry args={[1.8, 0.28]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}

export function Cabinet({ position, rotation = 0, height = 1.2 }: { position: [number, number, number]; rotation?: number; height?: number }) {
  return (
    <group position={position} rotation-y={rotation}>
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.5, height, 0.6]} />
        <meshStandardMaterial color="#d4d4d8" metalness={0.2} roughness={0.5} />
      </mesh>
      {Array.from({ length: Math.round(height / 0.4) }, (_, index) => (
        <mesh key={index} position={[0, 0.25 + index * 0.4, 0.305]}>
          <boxGeometry args={[0.16, 0.025, 0.02]} />
          <meshStandardMaterial color="#71717a" metalness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

/** A screen on a floor stand. */
export function StandScreen({ position, text, color }: { position: [number, number, number]; text: string; color: string }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.6, 0]} castShadow>
        <boxGeometry args={[0.06, 1.2, 0.06]} />
        <meshStandardMaterial color={STEEL} metalness={0.5} />
      </mesh>
      <mesh position={[0, 0.03, 0]}>
        <boxGeometry args={[0.5, 0.06, 0.4]} />
        <meshStandardMaterial color={STEEL} />
      </mesh>
      <Screen position={[0, 1.55, 0]} size={[0.95, 0.55]} text={text} color={color} />
    </group>
  );
}

/** A server rack with blinking lights. */
export function ServerRack({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  const lights = useRef<Group>(null);
  useFrame(({ clock }) => {
    lights.current?.children.forEach((child, index) => {
      child.visible = Math.sin(clock.elapsedTime * (2 + (index % 3)) + index * 1.7) > -0.3;
    });
  });
  return (
    <group position={position} rotation-y={rotation}>
      <mesh position={[0, 0.95, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.6, 1.9, 0.7]} />
        <meshStandardMaterial color="#18181b" roughness={0.4} />
      </mesh>
      <group ref={lights} userData={LIVE}>
        {Array.from({ length: 12 }, (_, index) => (
          <mesh key={index} position={[-0.18 + (index % 3) * 0.12, 0.35 + Math.floor(index / 3) * 0.38, 0.36]}>
            <planeGeometry args={[0.05, 0.03]} />
            <meshBasicMaterial color={index % 4 === 0 ? "#f59e0b" : "#22c55e"} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** Raised-floor tiles: light grey squares with dark seams. */
export function drawTiles(context: CanvasRenderingContext2D, size: number) {
  context.fillStyle = "#d4d4d8";
  context.fillRect(0, 0, size, size);
  context.fillStyle = "#c4c4c9";
  context.fillRect(size / 2, 0, size / 2, size / 2);
  context.fillRect(0, size / 2, size / 2, size / 2);
  context.strokeStyle = "#71717a";
  context.lineWidth = size / 64;
  for (const at of [0, size / 2, size]) {
    context.beginPath();
    context.moveTo(at, 0);
    context.lineTo(at, size);
    context.moveTo(0, at);
    context.lineTo(size, at);
    context.stroke();
  }
  // a perforated vent tile
  context.fillStyle = "#a1a1aa";
  for (let x = 0; x < 6; x += 1) for (let y = 0; y < 6; y += 1) context.fillRect(size * 0.07 + x * size * 0.065, size * 0.07 + y * size * 0.065, size * 0.03, size * 0.03);
}

/** An open network rack: switches with blinking port lights and colourful patch cables. */
export function NetworkRack({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  const ports = useRef<Group>(null);
  useFrame(({ clock }) => {
    ports.current?.children.forEach((child, index) => {
      child.visible = Math.sin(clock.elapsedTime * (5 + (index % 7)) + index * 2.3) > -0.6;
    });
  });
  const cables = ["#3b82f6", "#eab308", "#ef4444", "#22c55e", "#3b82f6", "#f97316", "#a855f7", "#3b82f6"];
  return (
    <group position={position} rotation-y={rotation}>
      {/* frame */}
      {[-0.28, 0.28].flatMap((x) =>
        [-0.3, 0.3].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 0.95, z]} castShadow>
            <boxGeometry args={[0.04, 1.9, 0.04]} />
            <meshStandardMaterial color="#27272a" metalness={0.6} roughness={0.4} />
          </mesh>
        )),
      )}
      {[0.02, 1.88].map((y) => (
        <mesh key={y} position={[0, y, 0]} castShadow>
          <boxGeometry args={[0.6, 0.04, 0.64]} />
          <meshStandardMaterial color="#27272a" metalness={0.6} roughness={0.4} />
        </mesh>
      ))}
      {/* switches and patch panels */}
      {[0.55, 0.75, 0.95, 1.15, 1.35, 1.55].map((y, row) => (
        <mesh key={y} position={[0, y, 0.02]} castShadow>
          <boxGeometry args={[0.52, 0.09, 0.5]} />
          <meshStandardMaterial color={row % 2 ? "#e4e4e7" : "#3f3f46"} metalness={0.4} roughness={0.45} />
        </mesh>
      ))}
      {/* patch cables looping between panels */}
      {cables.map((cable, index) => (
        <mesh key={index} position={[-0.21 + index * 0.06, 0.85 + (index % 3) * 0.2, 0.3]} castShadow>
          <boxGeometry args={[0.018, 0.3 + (index % 2) * 0.12, 0.05]} />
          <meshStandardMaterial color={cable} roughness={0.6} />
        </mesh>
      ))}
      <group ref={ports} userData={LIVE}>
        {Array.from({ length: 24 }, (_, index) => (
          <mesh key={index} position={[-0.22 + (index % 12) * 0.04, index < 12 ? 0.57 : 0.97, 0.275]}>
            <planeGeometry args={[0.018, 0.014]} />
            <meshBasicMaterial color={index % 5 === 0 ? "#f59e0b" : "#4ade80"} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** A tiled machine-room floor. */
export function TileFloor({ area }: { area: [number, number, number, number] }) {
  const [x0, x1, z0, z1] = area;
  const tiles = useCanvasTexture(drawTiles, [(x1 - x0) / 1.2, (z1 - z0) / 1.2], 256);
  return (
    <mesh rotation-x={-Math.PI / 2} position={[(x0 + x1) / 2, 0.01, (z0 + z1) / 2]} receiveShadow>
      <planeGeometry args={[x1 - x0, z1 - z0]} />
      <meshStandardMaterial map={tiles} roughness={0.7} />
    </mesh>
  );
}

/** A yellow cable tray overhead, along x. */
export function CableTray({ x0, x1, z }: { x0: number; x1: number; z: number }) {
  return (
    <mesh position={[(x0 + x1) / 2, 2.15, z]} castShadow>
      <boxGeometry args={[x1 - x0, 0.06, 0.4]} />
      <meshStandardMaterial color="#facc15" metalness={0.3} roughness={0.5} />
    </mesh>
  );
}

/** Cold blue light in a machine-room aisle. */
export function AisleGlow({ x, z, size }: { x: number; z: number; size: [number, number] }) {
  const cool = glowTexture();
  return (
    <mesh rotation-x={-Math.PI / 2} position={[x, 0.02, z]} raycast={noRaycast}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={cool} color="#38bdf8" transparent opacity={0.4} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

export function tint(color: string, toward: string, amount: number) {
  return `#${new Color(color).lerp(new Color(toward), amount).getHexString()}`;
}

/** A floor area with its own carpet. */
export function Carpet({ area, color }: { area: [number, number, number, number]; color: string }) {
  const [x0, x1, z0, z1] = area;
  const map = useCanvasTexture(drawCarpet, [(x1 - x0) / 2, (z1 - z0) / 2], 512);
  return (
    <mesh rotation-x={-Math.PI / 2} position={[(x0 + x1) / 2, 0.006, (z0 + z1) / 2]} receiveShadow>
      <planeGeometry args={[x1 - x0, z1 - z0]} />
      <meshStandardMaterial map={map} color={color} roughness={1} />
    </mesh>
  );
}

/** A low white cubicle panel between two floor points, topped with a strip of frosted glass. */
export function Panel({ from, to, height = 1.05, rail = "#a1a1aa" }: { from: Point; to: Point; height?: number; rail?: string }) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const angle = -Math.atan2(to[1] - from[1], to[0] - from[0]);
  return (
    <group position={[(from[0] + to[0]) / 2, 0, (from[1] + to[1]) / 2]} rotation-y={angle}>
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[length, height, 0.06]} />
        <meshStandardMaterial color="#e7e7e4" roughness={0.9} />
      </mesh>
      <mesh position={[0, height + 0.15, 0]}>
        <boxGeometry args={[length, 0.3, 0.025]} />
        <meshStandardMaterial color="#dbeafe" transparent opacity={0.35} roughness={0.2} />
      </mesh>
      <mesh position={[0, height + 0.305, 0]}>
        <boxGeometry args={[length, 0.02, 0.05]} />
        <meshStandardMaterial color={rail} roughness={0.5} />
      </mesh>
    </group>
  );
}

/** A linear LED pendant: a slim dark housing on two wires with a glowing diffuser underneath. */
export function Pendant({ position, length, rotation = 0 }: { position: [number, number]; length: number; rotation?: number }) {
  const y = 3.05;
  return (
    <group position={[position[0], 0, position[1]]} rotation-y={rotation}>
      <mesh position={[0, y, 0]} castShadow>
        <boxGeometry args={[length, 0.07, 0.16]} />
        <meshStandardMaterial color="#2b2b30" metalness={0.5} roughness={0.35} />
      </mesh>
      <mesh position={[0, y - 0.04, 0]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[length - 0.06, 0.12]} />
        <meshBasicMaterial color="#fff7e6" toneMapped={false} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (length / 2 - 0.15), (y + WALL_H) / 2, 0]}>
          <boxGeometry args={[0.01, WALL_H - y, 0.01]} />
          <meshStandardMaterial color="#52525b" />
        </mesh>
      ))}
    </group>
  );
}

/** A tall oak planter box full of shrubs, standing on end between the pods. */
export function TallPlanter({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.7, 0.9, 2.2]} />
        <meshStandardMaterial color={OAK} roughness={0.7} />
      </mesh>
      {[-0.75, -0.25, 0.25, 0.75].map((z, index) => (
        <mesh key={z} position={[(index % 2) * 0.1 - 0.05, 1.15 + (index % 2) * 0.12, z]} castShadow>
          <icosahedronGeometry args={[0.36, 1]} />
          <meshStandardMaterial color={GREENS[index % GREENS.length]} roughness={0.85} flatShading />
        </mesh>
      ))}
    </group>
  );
}

/** Draws the company's shield with a check mark, on a transparent canvas. */
export function drawShield(context: CanvasRenderingContext2D, size: number) {
  const s = size;
  context.clearRect(0, 0, s, s);
  const shield = () => {
    context.beginPath();
    context.moveTo(s * 0.5, s * 0.06);
    context.lineTo(s * 0.88, s * 0.2);
    context.lineTo(s * 0.86, s * 0.52);
    context.quadraticCurveTo(s * 0.8, s * 0.82, s * 0.5, s * 0.95);
    context.quadraticCurveTo(s * 0.2, s * 0.82, s * 0.14, s * 0.52);
    context.lineTo(s * 0.12, s * 0.2);
    context.closePath();
  };
  shield();
  context.fillStyle = "#f8fafc";
  context.fill();
  context.lineWidth = s * 0.05;
  context.strokeStyle = "#2563eb";
  context.stroke();
  context.beginPath();
  context.moveTo(s * 0.33, s * 0.5);
  context.lineTo(s * 0.46, s * 0.63);
  context.lineTo(s * 0.69, s * 0.37);
  context.lineWidth = s * 0.075;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = "#1e3a8a";
  context.stroke();
}

/** The view looks at the front of the building from above the car park, like the plan it is based on. */
export const VIEW_TILT = 0.9;
/** The lens: a narrow-ish vertical field of view keeps the perspective gentle. */
export const VIEW_FOV = 32;

/* ---------- outside ---------- */

/** A tree on the grounds: a trunk and a few clumps of leaves. */
export function Tree({ x, z, scale, leaves }: { x: number; z: number; scale: number; leaves: string }) {
  return (
    <group position={[x, 0, z]} scale={scale}>
      <mesh position={[0, 1, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.22, 2, 7]} />
        <meshStandardMaterial color="#5b3a1e" roughness={1} />
      </mesh>
      {[
        [0, 2.8, 0, 1.4],
        [0.7, 2.4, 0.3, 1],
        [-0.6, 2.5, -0.3, 1.05],
        [0.1, 3.6, -0.1, 0.95],
      ].map(([cx, cy, cz, radius]) => (
        <mesh key={`${cx}${cy}`} position={[cx, cy, cz]} castShadow>
          <icosahedronGeometry args={[radius, 1]} />
          <meshStandardMaterial color={leaves} roughness={0.95} flatShading />
        </mesh>
      ))}
    </group>
  );
}

/** A planting bed in front of a wall whose outside face is at `z`: a low hedge with round shrubs in front. */
export function HedgeBed({ x, z, paving, leaves }: { x: number; z: number; paving: string; leaves: string }) {
  return (
    <group>
      <mesh position={[x, 0.08, z + 1.35]} receiveShadow>
        <boxGeometry args={[3.8, 0.16, 1.6]} />
        <meshStandardMaterial color={paving} roughness={0.9} />
      </mesh>
      <RoundedBox args={[3.4, 0.55, 0.55]} radius={0.2} position={[x, 0.35, z + 1.0]} castShadow>
        <meshStandardMaterial color={leaves} roughness={1} />
      </RoundedBox>
      {[-1.1, 0, 1.1].map((dx) => (
        <mesh key={dx} position={[x + dx, 0.42, z + 1.7]} castShadow>
          <icosahedronGeometry args={[0.32, 1]} />
          <meshStandardMaterial color={leaves} roughness={0.9} flatShading />
        </mesh>
      ))}
    </group>
  );
}

/* ---------- figures ---------- */

/** The plain figure model; HQ agents without their own model wear it in their colours. */
export const BASE_FIGURE = "/models/agents/base_figure.glb";

export type FigureParts = Partial<Record<"Hips" | "Torso" | "Head" | "Arm_L" | "Arm_R" | "Hand_L" | "Hand_R" | "Leg_L" | "Leg_R", Object3D>>;

/** Clothes for the plain figure: shirt (torso and arms), trousers (hips and legs), skin (head and hands). */
export type Outfit = { shirt: string; trousers: string; skin: string };

/**
 * Readies a cloned figure model: shadows on, dressed in `outfit` if given (own models keep their
 * colours), and returns its joints for posing.
 */
export function prepareFigure(model: Object3D, outfit?: Outfit): FigureParts {
  const found: FigureParts = {};
  model.traverse((object) => {
    const mesh = object as Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (outfit) {
        const material = (mesh.material as MeshStandardMaterial).clone();
        const name = material.name.toLowerCase();
        if (name.includes("torso") || name.includes("arm")) material.color.set(outfit.shirt);
        else if (name.includes("hips") || name.includes("leg")) material.color.set(outfit.trousers);
        else if (name.includes("head") || name.includes("hand")) material.color.set(outfit.skin);
        mesh.material = material;
      }
    }
    if (object.name in { Hips: 1, Torso: 1, Head: 1, Arm_L: 1, Arm_R: 1, Hand_L: 1, Hand_R: 1, Leg_L: 1, Leg_R: 1 }) {
      found[object.name as keyof FigureParts] = object;
    }
  });
  return found;
}

export type PersonPose = "stand" | "sit" | "type";

/**
 * A still figure for an office that is not HQ: the HQ figure model, dressed and posed like an HQ
 * agent. `sit` and `type` sit it on a chair at its position (legs forward, as at an HQ desk);
 * `type` has its hands on the keyboard. Faces local +z.
 */
export function Person({ position, rotation = 0, outfit, pose = "stand", children }: { position: [number, number, number]; rotation?: number; outfit: Outfit; pose?: PersonPose; children?: ReactNode }) {
  const { scene } = useGLTF(BASE_FIGURE);
  const model = useMemo(() => scene.clone(true), [scene]);
  useLayoutEffect(() => {
    const { Arm_L, Arm_R, Hand_L, Hand_R, Leg_L, Leg_R } = prepareFigure(model, outfit);
    const seated = pose !== "stand";
    const arms = pose === "type" ? -1.15 : seated ? 0.15 : 0.04;
    if (Leg_L) Leg_L.rotation.x = seated ? -1.5 : 0;
    if (Leg_R) Leg_R.rotation.x = seated ? -1.5 : 0;
    if (Arm_L) Arm_L.rotation.x = arms;
    if (Arm_R) Arm_R.rotation.x = arms;
    if (Hand_L) Hand_L.rotation.z = pose === "type" ? 0.4 : 0;
    if (Hand_R) Hand_R.rotation.z = pose === "type" ? -0.4 : 0;
  }, [model, outfit, pose]);
  return (
    <group position={position} rotation-y={rotation}>
      <group position={[0, pose === "stand" ? 0 : 0.03, 0]}>
        <primitive object={model} scale={0.5} />
        {children}
      </group>
    </group>
  );
}

/* ---------- groups of furniture ---------- */

/**
 * A workspace pod: four desks around a spine panel along x, split by a cross panel and closed at the
 * ends, so the panels meet in T-junctions. North-side desks (`half` -1) face south, south-side desks
 * face north; each chair stands 1.5 m from the spine. `skip` leaves a desk out.
 */
export function Pod({ x: px, z: pz, half: podHalf, rail, skip }: { x: number; z: number; half: number; rail: string; skip?: (side: -1 | 1, half: -1 | 1) => boolean }) {
  return (
    <group>
      <Panel from={[px - podHalf, pz]} to={[px + podHalf, pz]} height={1.25} rail={rail} />
      <Panel from={[px, pz - 1.25]} to={[px, pz + 1.25]} rail={rail} />
      {[-1, 1].map((side) => (
        <Panel key={side} from={[px + side * podHalf, pz - 1.25]} to={[px + side * podHalf, pz + 1.25]} rail={rail} />
      ))}
      {/* free desks: the north side faces south, the south side faces north */}
      {([-1, 1] as const).flatMap((side) =>
        ([-1, 1] as const)
          .filter((half) => !skip?.(side, half))
          .map((half) => {
            const x = px + side * 0.85;
            const facing = half === -1 ? 0 : Math.PI;
            return (
              <group key={`${side}${half}`}>
                <Desk position={[x, 0, pz + half * 0.45]} rotation={facing} width={1.5} depth={0.75} color={DESK_WHITE} />
                <Monitor position={[x, 0.76, pz + half * 0.35]} rotation={facing + Math.PI} color="#cbd5e1" />
                <Chair position={[x, 0, pz + half * 1.5]} rotation={facing} color="#1f1f23" />
              </group>
            );
          }),
      )}
    </group>
  );
}

/**
 * The HQ front desk: white, with an oak top and the shield on its face (local +z), two monitors
 * and the receptionist's chair behind it. `half` is half its length; `screen` shows on one monitor.
 */
export function FrontDesk({ position, rotation = 0, half, shield, screen }: { position: [number, number, number]; rotation?: number; half: number; shield: Texture; screen?: Texture | null }) {
  return (
    <group position={position} rotation-y={rotation}>
      <RoundedBox args={[half * 2, 1.05, 0.8]} radius={0.06} position={[0, 0.525, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={WHITE} roughness={0.5} />
      </RoundedBox>
      <mesh position={[0, 1.08, -0.05]} castShadow>
        <boxGeometry args={[half * 2 + 0.1, 0.05, 0.95]} />
        <meshStandardMaterial color={OAK} roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.55, 0.41]}>
        <planeGeometry args={[0.45, 0.45]} />
        <meshBasicMaterial map={shield} transparent toneMapped={false} />
      </mesh>
      <Monitor position={[0.5, 1.1, -0.15]} rotation={Math.PI} screen={screen} />
      <Monitor position={[-0.5, 1.1, -0.15]} rotation={Math.PI} />
      <Chair position={[0, 0, -0.95]} color="#1c1917" />
    </group>
  );
}
