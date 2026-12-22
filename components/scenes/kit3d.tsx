"use client";

/**
 * The 3D scene kit shared by every path's "place and inspect" projects.
 * Same look as Agent HQ (`components/hq/`) and the Virtual Workplace (`components/workplace/`): React Three Fiber,
 * lit rooms, standard materials, soft shadows, the same warm oak and white palette, the same figure model.
 * Units are metres: x east, z south (towards the camera), y up.
 */

import { Component, Suspense, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactNode, Ref } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, OrbitControls, RoundedBox, useCursor, useGLTF } from "@react-three/drei";
import { ACESFilmicToneMapping, CanvasTexture, Color, DoubleSide, EdgesGeometry, BoxGeometry, PCFShadowMap, PerspectiveCamera, RepeatWrapping, SRGBColorSpace, Raycaster, Vector2 } from "three";
import type { Group, Mesh, MeshStandardMaterial, Object3D } from "three";
import type { ThreeEvent } from "@react-three/fiber";

export type V3 = [number, number, number];

export const WALL_COLOR = "#f1eee8";
export const OAK = "#c49a6c";
export const WHITE = "#f4f3f0";
export const FRAME = "#2c2c30";
/** Partition frames are lighter than door frames, so the glass reads as glass. */
const GLASS_FRAME = "#8b919b";

/* ---------- textures ---------- */

function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

function useCanvasTexture(draw: (context: CanvasRenderingContext2D, size: number) => void, repeat: [number, number], size = 512) {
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

/** Light oak planks, like the HQ floor. */
function drawOak(context: CanvasRenderingContext2D, size: number) {
  const random = seeded(3);
  context.fillStyle = "#d9b48a";
  context.fillRect(0, 0, size, size);
  const plank = size / 8;
  for (let row = 0; row < 8; row += 1) {
    const tone = 0.92 + random() * 0.16;
    context.fillStyle = `rgb(${Math.round(217 * tone)} ${Math.round(180 * tone)} ${Math.round(138 * tone)})`;
    context.fillRect(0, row * plank, size, plank - 2);
    context.strokeStyle = "rgb(150 110 70 / 28%)";
    for (let grain = 0; grain < 5; grain += 1) {
      context.beginPath();
      const y = row * plank + random() * plank;
      context.moveTo(0, y);
      context.bezierCurveTo(size * 0.3, y + random() * 4 - 2, size * 0.6, y + random() * 4 - 2, size, y);
      context.stroke();
    }
    context.fillStyle = "rgb(110 80 50 / 55%)";
    context.fillRect(((row * 3) % 4) * (size / 4) + random() * 10, row * plank, 2, plank);
  }
}

/** Mid-grey carpet tile, used in the lobby and offices. */
function drawCarpet(context: CanvasRenderingContext2D, size: number) {
  const random = seeded(11);
  context.fillStyle = "#b9bfc7";
  context.fillRect(0, 0, size, size);
  for (let i = 0; i < 2600; i += 1) {
    const shade = 150 + Math.round(random() * 60);
    context.fillStyle = `rgb(${shade} ${shade + 3} ${shade + 8} / 40%)`;
    context.fillRect(random() * size, random() * size, 2, 2);
  }
  context.strokeStyle = "rgb(90 100 115 / 35%)";
  context.lineWidth = 2;
  context.strokeRect(1, 1, size - 2, size - 2);
}

/** Raised-floor style tile for the server cupboard. */
function drawTile(context: CanvasRenderingContext2D, size: number) {
  context.fillStyle = "#cfd2d8";
  context.fillRect(0, 0, size, size);
  context.strokeStyle = "#8d929c";
  context.lineWidth = 3;
  context.strokeRect(0, 0, size, size);
  context.strokeStyle = "rgb(255 255 255 / 40%)";
  context.strokeRect(6, 6, size - 12, size - 12);
}

export type FloorKind = "oak" | "carpet" | "tile";
const FLOOR_DRAW = { oak: drawOak, carpet: drawCarpet, tile: drawTile } as const;

/** A floor rectangle from (x0,z0) to (x1,z1). */
export function Floor({ area, kind }: { area: [number, number, number, number]; kind: FloorKind }) {
  const [x0, z0, x1, z1] = area;
  const map = useCanvasTexture(FLOOR_DRAW[kind], kind === "oak" ? [(x1 - x0) / 4, (z1 - z0) / 4] : [(x1 - x0) / 1, (z1 - z0) / 1], kind === "oak" ? 1024 : 256);
  return (
    <mesh rotation-x={-Math.PI / 2} position={[(x0 + x1) / 2, 0.005, (z0 + z1) / 2]} receiveShadow>
      <planeGeometry args={[x1 - x0, z1 - z0]} />
      <meshStandardMaterial map={map} roughness={kind === "tile" ? 0.35 : 0.6} />
    </mesh>
  );
}

/** A text label on a canvas, for signs, screens and tags. */
export function useTextTexture(text: string, color: string, background: string | null, width = 256, height = 96, font = "bold 38px system-ui, sans-serif") {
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
    context.font = font;
    context.textAlign = "center";
    context.textBaseline = "middle";
    const lines = text.split("\n");
    lines.forEach((line, index) => context.fillText(line, width / 2, height / 2 + (index - (lines.length - 1) / 2) * 42));
    const result = new CanvasTexture(canvas);
    result.colorSpace = SRGBColorSpace;
    return result;
  }, [text, color, background, width, height, font]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

/* ---------- structure ---------- */

/** A wall run along x or z. `gaps` are doorways as [from, to] along the run. Optional glass above `solidHeight`. */
export function Wall({
  from,
  to,
  height = 2.8,
  thickness = 0.12,
  gaps = [],
  solidHeight,
  color = WALL_COLOR,
}: {
  from: [number, number];
  to: [number, number];
  height?: number;
  thickness?: number;
  gaps?: [number, number][];
  /** Below this height the wall is solid; above it, glass. Defaults to a solid wall. */
  solidHeight?: number;
  color?: string;
}) {
  const alongX = Math.abs(to[0] - from[0]) > Math.abs(to[1] - from[1]);
  const start = alongX ? from[0] : from[1];
  const end = alongX ? to[0] : to[1];
  const fixed = alongX ? from[1] : from[0];
  const sorted = [...gaps].sort((a, b) => a[0] - b[0]);
  const pieces: [number, number][] = [];
  let cursor = start;
  for (const [a, b] of sorted) {
    if (a > cursor) pieces.push([cursor, a]);
    cursor = b;
  }
  if (cursor < end) pieces.push([cursor, end]);
  const solid = solidHeight ?? height;
  const place = (a: number, b: number, y0: number, y1: number): { position: V3; size: V3 } => {
    const mid = (a + b) / 2;
    const length = b - a;
    return alongX ? { position: [mid, (y0 + y1) / 2, fixed], size: [length, y1 - y0, thickness] } : { position: [fixed, (y0 + y1) / 2, mid], size: [thickness, y1 - y0, length] };
  };
  return (
    <group>
      {pieces.map(([a, b]) => {
        const lower = place(a, b, 0, solid);
        return (
          <mesh key={`s${a}`} position={lower.position} castShadow receiveShadow>
            <boxGeometry args={lower.size} />
            <meshStandardMaterial color={color} roughness={0.92} />
          </mesh>
        );
      })}
      {solid < height
        ? pieces.map(([a, b]) => {
            const glass = place(a, b, solid, height);
            return (
              <group key={`g${a}`}>
                <mesh position={glass.position}>
                  <boxGeometry args={[glass.size[0], glass.size[1], Math.min(glass.size[2], 0.04)]} />
                  <meshStandardMaterial color="#dbeafe" transparent opacity={0.14} roughness={0.04} metalness={0.2} envMapIntensity={1.6} depthWrite={false} />
                </mesh>
                <mesh position={[glass.position[0], height + 0.015, glass.position[2]]}>
                  <boxGeometry args={alongX ? [glass.size[0], 0.03, 0.06] : [0.06, 0.03, glass.size[2]]} />
                  <meshStandardMaterial color={GLASS_FRAME} roughness={0.5} metalness={0.3} />
                </mesh>
                {/* a mullion at each end of the glass, so it reads as a framed window */}
                {[a, b].map((edge) => (
                  <mesh key={edge} position={alongX ? [edge, (solid + height) / 2, fixed] : [fixed, (solid + height) / 2, edge]}>
                    <boxGeometry args={[alongX ? 0.03 : 0.06, height - solid, alongX ? 0.06 : 0.03]} />
                    <meshStandardMaterial color={GLASS_FRAME} roughness={0.5} metalness={0.3} />
                  </mesh>
                ))}
              </group>
            );
          })
        : null}
    </group>
  );
}

/** A skirting board on the inside of a wall, to make the room read as a room. */
export function Skirting({ from, to }: { from: [number, number]; to: [number, number] }) {
  const alongX = Math.abs(to[0] - from[0]) > Math.abs(to[1] - from[1]);
  const length = alongX ? to[0] - from[0] : to[1] - from[1];
  return (
    <mesh position={alongX ? [(from[0] + to[0]) / 2, 0.06, from[1]] : [from[0], 0.06, (from[1] + to[1]) / 2]}>
      <boxGeometry args={alongX ? [length, 0.12, 0.14] : [0.14, 0.12, length]} />
      <meshStandardMaterial color="#e7e2da" roughness={0.6} />
    </mesh>
  );
}

/** A door frame and leaf in a wall running along z at fixed x (rotation 0) or along x (rotation pi/2). */
export function DoorLeaf({ position, rotation = 0, width = 1.2, open = 0, glass = false, color = "#7c5a3a" }: { position: V3; rotation?: number; width?: number; open?: number; glass?: boolean; color?: string }) {
  return (
    <group position={position} rotation-y={rotation}>
      {/* frame */}
      <mesh position={[0, 2.1, 0]} castShadow>
        <boxGeometry args={[0.16, 0.08, width + 0.16]} />
        <meshStandardMaterial color="#6b7280" roughness={0.5} metalness={0.3} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[0, 1.05, (side * (width + 0.08)) / 2]} castShadow>
          <boxGeometry args={[0.16, 2.1, 0.08]} />
          <meshStandardMaterial color="#6b7280" roughness={0.5} metalness={0.3} />
        </mesh>
      ))}
      {/* leaf, hinged at the far end */}
      <group position={[0, 0, -width / 2]} rotation-y={open}>
        <mesh position={[0, 1.02, width / 2]} castShadow>
          <boxGeometry args={[0.05, 2.02, width - 0.04]} />
          {glass ? <meshStandardMaterial color="#cfe3f0" transparent opacity={0.35} roughness={0.08} metalness={0.2} /> : <meshStandardMaterial color={color} roughness={0.6} />}
        </mesh>
        <mesh position={[0.05, 1.0, width - 0.14]}>
          <boxGeometry args={[0.05, 0.05, 0.16]} />
          <meshStandardMaterial color="#d4d4d8" metalness={0.8} roughness={0.25} />
        </mesh>
      </group>
    </group>
  );
}

/* ---------- furniture and equipment ---------- */

export function Desk({ position, rotation = 0, width = 1.6, depth = 0.8, color = OAK }: { position: V3; rotation?: number; width?: number; depth?: number; color?: string }) {
  return (
    <group position={position} rotation-y={rotation}>
      <mesh position={[0, 0.74, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, 0.04, depth]} />
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>
      {/* keyboard and mouse on the near side, where the chair is */}
      <mesh position={[0, 0.772, depth / 2 - 0.2]} castShadow>
        <boxGeometry args={[0.44, 0.022, 0.14]} />
        <meshStandardMaterial color="#27272a" roughness={0.6} />
      </mesh>
      <mesh position={[0.36, 0.772, depth / 2 - 0.2]}>
        <boxGeometry args={[0.06, 0.022, 0.1]} />
        <meshStandardMaterial color="#27272a" roughness={0.6} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[(side * (width - 0.12)) / 2, 0.36, 0]} castShadow>
          <boxGeometry args={[0.04, 0.72, depth - 0.1]} />
          <meshStandardMaterial color={WHITE} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

/** A monitor whose screen faces local +z. */
export function Monitor({ position, rotation = 0, color = "#93c5fd", screen }: { position: V3; rotation?: number; color?: string; screen?: CanvasTexture | null }) {
  return (
    <group position={position} rotation-y={rotation}>
      <mesh position={[0, 0.3, 0]} castShadow>
        <boxGeometry args={[0.62, 0.38, 0.03]} />
        <meshStandardMaterial color="#111113" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.3, 0.017]}>
        <planeGeometry args={[0.58, 0.34]} />
        {screen ? <meshBasicMaterial map={screen} toneMapped={false} /> : <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} roughness={0.3} />}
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
export function Chair({ position, rotation = 0, color = "#4b5563" }: { position: V3; rotation?: number; color?: string }) {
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

const GREENS = ["#3e7d3c", "#4d8f45", "#2f6b36", "#5a9a4c", "#36753f"];

export function Plant({ position, scale = 1, pot = "#c0704a" }: { position: V3; scale?: number; pot?: string }) {
  const parts = useMemo(() => {
    const random = seeded(position[0] * 3.1 + position[2] * 7.7 + 1);
    return Array.from({ length: 7 }, () => [random(), random(), random()]);
  }, [position]);
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.24, 0.18, 0.4, 16]} />
        <meshStandardMaterial color={pot} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.38, 0]}>
        <cylinderGeometry args={[0.22, 0.22, 0.03, 16]} />
        <meshStandardMaterial color="#3b2a1d" roughness={1} />
      </mesh>
      <mesh position={[0, 0.7, 0]} castShadow>
        <cylinderGeometry args={[0.025, 0.035, 0.6, 6]} />
        <meshStandardMaterial color="#6b4a2b" />
      </mesh>
      {parts.map(([a, b, c], index) => (
        <mesh key={index} position={[(a - 0.5) * 0.5, 0.7 + b * 0.55, (c - 0.5) * 0.5]} castShadow>
          <icosahedronGeometry args={[0.2 + a * 0.08, 0]} />
          <meshStandardMaterial color={GREENS[index % GREENS.length]} roughness={0.85} flatShading />
        </mesh>
      ))}
    </group>
  );
}

/** A server rack whose front faces local +z, with blinking lights like the HQ one. */
export function ServerRack({ position, rotation = 0 }: { position: V3; rotation?: number }) {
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
      {/* the 1U units on the front */}
      {Array.from({ length: 9 }, (_, index) => (
        <mesh key={index} position={[0, 0.3 + index * 0.18, 0.352]}>
          <boxGeometry args={[0.52, 0.14, 0.01]} />
          <meshStandardMaterial color={index === 8 ? "#27272a" : "#3f3f46"} metalness={0.4} roughness={0.4} />
        </mesh>
      ))}
      <group ref={lights}>
        {Array.from({ length: 12 }, (_, index) => (
          <mesh key={index} position={[-0.18 + (index % 3) * 0.12, 0.3 + Math.floor(index / 3) * 0.4, 0.36]}>
            <planeGeometry args={[0.05, 0.03]} />
            <meshBasicMaterial color={index % 4 === 0 ? "#f59e0b" : "#22c55e"} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** A steel filing cabinet whose drawers face local +z. */
export function FilingCabinet({ position, rotation = 0, width = 0.9, height = 1.7, drawers = 4 }: { position: V3; rotation?: number; width?: number; height?: number; drawers?: number }) {
  const step = height / drawers;
  return (
    <group position={position} rotation-y={rotation}>
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, height, 0.6]} />
        <meshStandardMaterial color="#9aa3ae" metalness={0.35} roughness={0.45} />
      </mesh>
      {Array.from({ length: drawers }, (_, index) => (
        <group key={index} position={[0, index * step + step / 2, 0.302]}>
          <mesh>
            <boxGeometry args={[width - 0.06, step - 0.04, 0.01]} />
            <meshStandardMaterial color="#b4bcc6" metalness={0.3} roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.02, 0.02]}>
            <boxGeometry args={[0.28, 0.025, 0.025]} />
            <meshStandardMaterial color="#52525b" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0, step / 2 - 0.1, 0.01]}>
            <boxGeometry args={[0.2, 0.07, 0.005]} />
            <meshStandardMaterial color="#f4f4f5" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** A low sideboard whose front faces local +z. */
export function Sideboard({ position, rotation = 0, width = 1.4 }: { position: V3; rotation?: number; width?: number }) {
  return (
    <group position={position} rotation-y={rotation}>
      <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, 0.76, 0.45]} />
        <meshStandardMaterial color={WHITE} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.78, 0]} castShadow>
        <boxGeometry args={[width + 0.04, 0.04, 0.49]} />
        <meshStandardMaterial color={OAK} roughness={0.55} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (width / 4), 0.45, 0.23]}>
          <boxGeometry args={[0.1, 0.02, 0.02]} />
          <meshStandardMaterial color="#a1a1aa" metalness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

/** A framed board on a wall. `rotation` turns its face: 0 faces +z, pi/2 faces +x. */
export function WallBoard({ position, rotation = 0, size = [1.2, 0.8], color = "#a16207", text }: { position: V3; rotation?: number; size?: [number, number]; color?: string; text?: string }) {
  const label = useTextTexture(text ?? " ", "#fef3c7", null, 256, 96);
  return (
    <group position={position} rotation-y={rotation}>
      <mesh castShadow>
        <boxGeometry args={[size[0] + 0.1, size[1] + 0.1, 0.05]} />
        <meshStandardMaterial color="#5b3a1e" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0, 0.03]}>
        <planeGeometry args={size} />
        <meshStandardMaterial color={color} roughness={0.95} />
      </mesh>
      {text ? (
        <mesh position={[0, size[1] / 2 - 0.1, 0.035]}>
          <planeGeometry args={[size[0] * 0.8, 0.16]} />
          <meshBasicMaterial map={label} transparent toneMapped={false} />
        </mesh>
      ) : null}
    </group>
  );
}

/** A sofa whose seat faces local +z. */
export function Sofa({ position, rotation = 0, color = "#64748b", length = 1.9 }: { position: V3; rotation?: number; color?: string; length?: number }) {
  return (
    <group position={position} rotation-y={rotation}>
      <RoundedBox args={[length, 0.4, 0.8]} radius={0.05} position={[0, 0.25, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={color} roughness={0.95} />
      </RoundedBox>
      <RoundedBox args={[length, 0.5, 0.2]} radius={0.05} position={[0, 0.65, -0.3]} castShadow>
        <meshStandardMaterial color={color} roughness={0.95} />
      </RoundedBox>
      {[-1, 1].map((side) => (
        <RoundedBox key={side} args={[0.18, 0.3, 0.8]} radius={0.05} position={[(side * (length - 0.18)) / 2, 0.55, 0]} castShadow>
          <meshStandardMaterial color={color} roughness={0.95} />
        </RoundedBox>
      ))}
    </group>
  );
}

export function CoffeeTable({ position, size = [1.0, 0.55] }: { position: V3; size?: [number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[size[0], 0.04, size[1]]} />
        <meshStandardMaterial color={OAK} roughness={0.5} />
      </mesh>
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => (
        <mesh key={`${sx}${sz}`} position={[sx * (size[0] / 2 - 0.05), 0.2, sz * (size[1] / 2 - 0.05)]}>
          <boxGeometry args={[0.04, 0.4, 0.04]} />
          <meshStandardMaterial color="#27272a" />
        </mesh>
      )))}
    </group>
  );
}

export function Rug({ position, size, color }: { position: V3; size: [number, number]; color: string }) {
  return (
    <mesh position={position} rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={size} />
      <meshStandardMaterial color={color} roughness={1} />
    </mesh>
  );
}

export function Crate({ position, size = [0.5, 0.4, 0.4], rotation = 0 }: { position: V3; size?: V3; rotation?: number }) {
  return (
    <mesh position={[position[0], position[1] + size[1] / 2, position[2]]} rotation-y={rotation} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color="#b08a5a" roughness={0.9} />
    </mesh>
  );
}

/** A name plate on a wall. `rotation` turns its face: 0 faces +z, pi/2 faces +x. */
export function Sign({ position, rotation = 0, text, width = 1.1 }: { position: V3; rotation?: number; text: string; width?: number }) {
  const label = useTextTexture(text, "#f4f4f5", "#27272a", 320, 72, "bold 36px system-ui, sans-serif");
  return (
    <mesh position={position} rotation-y={rotation}>
      <planeGeometry args={[width, width * (72 / 320)]} />
      <meshBasicMaterial map={label} toneMapped={false} />
    </mesh>
  );
}

/* ---------- people ---------- */

const FIGURE = "/models/agents/base_figure.glb";
useGLTF.preload(FIGURE);

export type PersonPose = "stand" | "sit";

/**
 * A person, from the same base figure the HQ agents use. Faces local +z. `sit` puts the legs forward, for a chair.
 * The colours are the clothes: shirt, trousers, skin.
 */
export function Person({ position, rotation = 0, shirt = "#4f46e5", trousers = "#1f2937", skin = "#f2c94c", pose = "stand", vest = false }: { position: V3; rotation?: number; shirt?: string; trousers?: string; skin?: string; pose?: PersonPose; vest?: boolean }) {
  const { scene } = useGLTF(FIGURE);
  const model = useMemo(() => scene.clone(true), [scene]);
  useLayoutEffect(() => {
    model.traverse((object) => {
      const mesh = object as Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const material = (mesh.material as MeshStandardMaterial).clone();
        const name = material.name.toLowerCase();
        if (name.includes("torso") || name.includes("arm")) material.color.set(shirt);
        else if (name.includes("hips") || name.includes("leg")) material.color.set(trousers);
        else if (name.includes("head") || name.includes("hand")) material.color.set(skin);
        mesh.material = material;
      }
      const sitting = pose === "sit";
      if (object.name === "Leg_L" || object.name === "Leg_R") object.rotation.x = sitting ? -1.5 : 0;
      if (object.name === "Arm_L" || object.name === "Arm_R") object.rotation.x = sitting ? -0.9 : 0.04;
    });
  }, [model, shirt, trousers, skin, pose]);
  return (
    <group position={position} rotation-y={rotation}>
      <group position={[0, pose === "sit" ? 0.03 : 0, 0]}>
        <primitive object={model} scale={0.5} />
        {vest ? (
          <>
            <mesh position={[0, 0.9, 0]} castShadow>
              <boxGeometry args={[0.62, 0.46, 0.5]} />
              <meshStandardMaterial color="#f97316" roughness={0.7} />
            </mesh>
            {[-1, 1].map((side) => (
              <mesh key={side} position={[side * 0.15, 0.9, 0.252]}>
                <boxGeometry args={[0.06, 0.46, 0.005]} />
                <meshStandardMaterial color="#e5e7eb" emissive="#e5e7eb" emissiveIntensity={0.4} />
              </mesh>
            ))}
            <mesh position={[0, 0.84, 0.252]}>
              <boxGeometry args={[0.62, 0.05, 0.005]} />
              <meshStandardMaterial color="#e5e7eb" emissive="#e5e7eb" emissiveIntensity={0.4} />
            </mesh>
          </>
        ) : null}
      </group>
    </group>
  );
}

/* ---------- interaction ---------- */

/** A box outline, for hover and selection. Centre and size in the parent group's space. */
export function Outline({ center, size, color }: { center: V3; size: V3; color: string }) {
  const geometry = useMemo(() => new EdgesGeometry(new BoxGeometry(size[0], size[1], size[2])), [size]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <lineSegments position={center} geometry={geometry}>
      <lineBasicMaterial color={color} toneMapped={false} />
    </lineSegments>
  );
}

/**
 * Makes everything inside it a button of the scene. It highlights on hover or keyboard focus, and reports
 * clicks. `size` and `center` describe the highlight box.
 */
export function Interactive({
  id,
  label,
  center,
  size,
  selected,
  highlighted,
  onActivate,
  onHover,
  children,
}: {
  id: string;
  label: string;
  center: V3;
  size: V3;
  selected: boolean;
  /** True while a keyboard user has the matching button focused. */
  highlighted: boolean;
  onActivate: (id: string) => void;
  onHover: (label: string | null) => void;
  children: ReactNode;
}) {
  const [hovered, setHovered] = useState(false);
  useCursor(hovered);
  const on = hovered || highlighted;
  return (
    <group
      onClick={(event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation();
        onActivate(id);
      }}
      onPointerOver={(event: ThreeEvent<PointerEvent>) => {
        event.stopPropagation();
        setHovered(true);
        onHover(label);
      }}
      onPointerOut={() => {
        setHovered(false);
        onHover(null);
      }}
    >
      {children}
      {/* an invisible box so thin objects are easy to hit */}
      <mesh position={center}>
        <boxGeometry args={size} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {selected || on ? <Outline center={center} size={size} color={selected ? "#2563eb" : "#38bdf8"} /> : null}
    </group>
  );
}

/** A bobbing arrow over something the learner should click next. */
export function Beacon({ position, color = "#f59e0b" }: { position: V3; color?: string }) {
  const arrow = useRef<Group>(null);
  const ring = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (arrow.current) arrow.current.position.y = position[1] + Math.sin(t * 3) * 0.08;
    if (ring.current) {
      const scale = 1 + ((t * 0.9) % 1) * 0.9;
      ring.current.scale.set(scale, scale, scale);
      (ring.current.material as MeshStandardMaterial).opacity = 0.7 * (1 - ((t * 0.9) % 1));
    }
  });
  return (
    <group>
      <group ref={arrow} position={position}>
        <mesh rotation-x={Math.PI}>
          <coneGeometry args={[0.11, 0.24, 16]} />
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.2, 0]}>
          <cylinderGeometry args={[0.035, 0.035, 0.18, 8]} />
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
      </group>
      <mesh ref={ring} position={[position[0], 0.03, position[2]]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.35, 0.42, 32]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1} transparent opacity={0.6} depthWrite={false} side={DoubleSide} />
      </mesh>
    </group>
  );
}

/** A floating text label above an object, for the learner's own findings. */
export function FloatLabel({ position, text, color }: { position: V3; text: string; color: string }) {
  const texture = useTextTexture(text, "#ffffff", color, 256, 64, "bold 34px system-ui, sans-serif");
  const sprite = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (sprite.current) sprite.current.position.y = position[1] + Math.sin(clock.elapsedTime * 1.5) * 0.04;
  });
  return (
    <group ref={sprite} position={position}>
      <sprite scale={[1.1, 0.28, 1]}>
        <spriteMaterial map={texture} toneMapped={false} depthTest={false} />
      </sprite>
    </group>
  );
}

/** A drop target: a glowing marker where a held item can go. `hit` meshes are what drops are tested against. */
export function SlotMarker({ id, position, active, onChoose, onHover }: { id: string; position: V3; active: boolean; onChoose: (id: string) => void; onHover: (id: string | null) => void }) {
  const pulse = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (pulse.current) {
      const scale = active ? 1.25 : 1 + Math.sin(clock.elapsedTime * 4) * 0.08;
      pulse.current.scale.set(scale, scale, scale);
    }
  });
  return (
    <group position={position}>
      {/* a generous invisible target around the marker, so a drop does not have to be exact */}
      <mesh
        userData={{ slotHit: id }}
        onClick={(event: ThreeEvent<MouseEvent>) => {
          event.stopPropagation();
          onChoose(id);
        }}
        onPointerOver={(event: ThreeEvent<PointerEvent>) => {
          event.stopPropagation();
          onHover(id);
        }}
        onPointerOut={() => onHover(null)}
      >
        <sphereGeometry args={[0.5, 12, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh ref={pulse}>
        <sphereGeometry args={[0.2, 20, 14]} />
        <meshStandardMaterial color={active ? "#22c55e" : "#38bdf8"} emissive={active ? "#22c55e" : "#38bdf8"} emissiveIntensity={active ? 1.2 : 0.7} transparent opacity={active ? 0.65 : 0.45} depthWrite={false} />
      </mesh>
      <mesh rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.3, 0.015, 8, 40]} />
        <meshBasicMaterial color={active ? "#22c55e" : "#38bdf8"} toneMapped={false} />
      </mesh>
    </group>
  );
}

/* ---------- stage ---------- */

export type StageHandle = {
  /** The id of the slot marker under a screen point, or null. Used when an item is dropped from the tray. */
  pickSlot: (clientX: number, clientY: number) => string | null;
};

function Bridge({ handle }: { handle: Ref<StageHandle> }) {
  const { gl, camera, scene } = useThree();
  const raycaster = useMemo(() => new Raycaster(), []);
  useImperativeHandle(
    handle,
    () => ({
      pickSlot(clientX, clientY) {
        const rect = gl.domElement.getBoundingClientRect();
        if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
        raycaster.setFromCamera(new Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1), camera);
        const hits: Object3D[] = [];
        scene.traverse((object) => {
          if (object.userData.slotHit) hits.push(object);
        });
        const found = raycaster.intersectObjects(hits, false)[0];
        return found ? (found.object.userData.slotHit as string) : null;
      },
    }),
    [gl, camera, scene, raycaster],
  );
  return null;
}

const FOV = 32;
const ELEVATION = 0.78;

/** Moves the camera back just far enough to fit the whole place, on any screen shape. */
function FitCamera({ target, radius, azimuth }: { target: V3; radius: number; azimuth: number }) {
  const size = useThree((state) => state.size);
  const get = useThree((state) => state.get);
  useLayoutEffect(() => {
    const { camera, controls } = get();
    const lens = camera as PerspectiveCamera;
    const half = Math.tan(((FOV / 2) * Math.PI) / 180);
    const aspect = size.width / Math.max(1, size.height);
    const distance = (radius / half) * (aspect < 1 ? 1 / aspect : 1) * 0.93;
    const direction: V3 = [Math.sin(azimuth) * Math.cos(ELEVATION), Math.sin(ELEVATION), Math.cos(azimuth) * Math.cos(ELEVATION)];
    lens.position.set(target[0] + direction[0] * distance, target[1] + direction[1] * distance, target[2] + direction[2] * distance);
    lens.lookAt(target[0], target[1], target[2]);
    lens.updateProjectionMatrix();
    const orbit = controls as unknown as { target: { set: (x: number, y: number, z: number) => void }; update: () => void } | null;
    if (orbit) {
      orbit.target.set(target[0], target[1], target[2]);
      orbit.update();
    }
  }, [size, get, target, radius, azimuth]);
  return null;
}

function Lighting({ size }: { size: [number, number] }) {
  const cx = size[0] / 2;
  const cz = size[1] / 2;
  return (
    <>
      <color attach="background" args={["#dbe6f2"]} />
      <Environment frames={1} resolution={128} environmentIntensity={0.3}>
        <Lightformer form="rect" intensity={2.2} color="#fff4e0" position={[0, 8, 0]} rotation-x={Math.PI / 2} scale={[14, 6, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#fff4e0" position={[-8, 8, 4]} rotation-x={Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#fff4e0" position={[8, 8, -4]} rotation-x={Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={1.1} color="#dbeafe" position={[0, 3, -12]} scale={[24, 3, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#dbeafe" position={[-12, 3, 0]} rotation-y={Math.PI / 2} scale={[20, 3, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#dbeafe" position={[12, 3, 0]} rotation-y={-Math.PI / 2} scale={[20, 3, 1]} />
        <Lightformer form="rect" intensity={0.5} color="#e7e5e4" position={[0, -4, 0]} rotation-x={-Math.PI / 2} scale={[30, 30, 1]} />
      </Environment>
      <hemisphereLight args={["#eef5ff", "#d6c3a5", 1.0]} />
      <directionalLight
        position={[cx + 12, 22, cz + 14]}
        intensity={2.6}
        color="#fff4e2"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-camera-near={1}
        shadow-camera-far={60}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        target-position={[cx, 0, cz]}
      />
      {[
        [cx - 3, cz - 2],
        [cx + 3, cz - 2],
        [cx - 3, cz + 2],
        [cx + 3, cz + 2],
      ].map(([x, z]) => (
        <pointLight key={`${x}${z}`} position={[x, 2.6, z]} intensity={4} distance={9} decay={1.7} color="#ffe6c4" />
      ))}
    </>
  );
}

class StageBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/**
 * The 3D stage: the angled "dollhouse" camera, HQ lighting and shadows, orbit controls limited to a few angles.
 * `size` is the floor footprint in metres (x, z). Children are the place and what is in it.
 */
export function Stage({ size, azimuth = 0.5, handle, children, onBackground, label }: { size: [number, number]; azimuth?: number; handle: Ref<StageHandle>; children: ReactNode; onBackground?: () => void; label: string }) {
  const target = useMemo<V3>(() => [size[0] / 2, 0.6, size[1] / 2], [size]);
  const radius = Math.hypot(size[0], size[1]) / 2 + 0.3;
  return (
    <div className="h-full w-full" role="img" aria-label={label}>
      <StageBoundary fallback={<p className="p-4 text-sm text-muted">The 3D view could not start in this browser. Use the list of objects and spots below the scene to do the same things.</p>}>
        <Canvas
          shadows
          dpr={[1, 1.5]}
          camera={{ fov: FOV, near: 0.5, far: 200, position: [20, 20, 20] }}
          onPointerMissed={() => onBackground?.()}
          onCreated={({ gl }) => {
            gl.shadowMap.type = PCFShadowMap;
            gl.toneMapping = ACESFilmicToneMapping;
            gl.outputColorSpace = SRGBColorSpace;
            gl.toneMappingExposure = 1.2;
          }}
        >
          <Lighting size={size} />
          <FitCamera target={target} radius={radius} azimuth={azimuth} />
          <OrbitControls makeDefault enablePan={false} minPolarAngle={0.55} maxPolarAngle={1.2} minAzimuthAngle={azimuth - 0.7} maxAzimuthAngle={azimuth + 0.7} minDistance={9} maxDistance={32} target={target} />
          <Bridge handle={handle} />
          <Suspense fallback={null}>{children}</Suspense>
        </Canvas>
      </StageBoundary>
    </div>
  );
}

export { Color };
