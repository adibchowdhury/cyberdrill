"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useThree } from "@react-three/fiber";
import { CanvasTexture, Color, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Quaternion, SRGBColorSpace, Vector3 } from "three";
import { useWorkplace } from "@/components/workplace/context";
import { building, SITE_CENTER } from "@/lib/workplace/building";

type Stamp = { position: [number, number, number]; scale: [number, number, number]; rotationY?: number; color?: string };

const matrix = new Matrix4();
const position = new Vector3();
const quaternion = new Quaternion();
const scale = new Vector3();
const up = new Vector3(0, 1, 0);
const tint = new Color();

const SITE = building.site;
const SITE_W = SITE.max[0] - SITE.min[0];
const SITE_D = SITE.max[1] - SITE.min[1];

function InstancedBoxes({ items, color = "#ffffff", map, basic, roughness = 0.7, metalness = 0.04, opacity = 1, castShadow = false, offset = false }: { items: Stamp[]; color?: string; map?: CanvasTexture | null; basic?: boolean; roughness?: number; metalness?: number; opacity?: number; castShadow?: boolean; offset?: boolean }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    items.forEach((item, index) => {
      position.set(item.position[0], item.position[1], item.position[2]);
      quaternion.setFromAxisAngle(up, item.rotationY ?? 0);
      scale.set(item.scale[0], item.scale[1], item.scale[2]);
      matrix.compose(position, quaternion, scale);
      mesh.setMatrixAt(index, matrix);
      if (item.color) mesh.setColorAt(index, tint.set(item.color));
    });
    mesh.count = items.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [items]);
  if (items.length === 0) return null;
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} frustumCulled={false} castShadow={castShadow} receiveShadow={false} raycast={() => null}>
      <boxGeometry />
      {basic ? (
        <meshBasicMaterial color={color} map={map ?? undefined} transparent={opacity < 1} opacity={opacity} toneMapped={false} polygonOffset={offset} polygonOffsetFactor={offset ? -1 : 0} polygonOffsetUnits={offset ? -1 : 0} />
      ) : (
        <meshStandardMaterial color={color} map={map ?? undefined} roughness={roughness} metalness={metalness} transparent={opacity < 1} opacity={opacity} polygonOffset={offset} polygonOffsetFactor={offset ? -1 : 0} polygonOffsetUnits={offset ? -1 : 0} />
      )}
    </instancedMesh>
  );
}

function useCanvas(width: number, height: number, paint: (context: CanvasRenderingContext2D, width: number, height: number) => void) {
  const gl = useThree((state) => state.gl);
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return null;
    paint(context, width, height);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.generateMipmaps = true;
    map.minFilter = LinearMipmapLinearFilter;
    map.magFilter = LinearFilter;
    map.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    map.needsUpdate = true;
    return map;
  }, [gl, height, paint, width]);
  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

function paintLawn(context: CanvasRenderingContext2D, width: number, height: number) {
  const inner = (50 / 90) * (width / 2);
  const gradient = context.createRadialGradient(width / 2, height / 2, inner, width / 2, height / 2, width / 2);
  gradient.addColorStop(0, "rgba(143, 175, 112, 1)");
  gradient.addColorStop(1, "rgba(143, 175, 112, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);
}

function paintSign(context: CanvasRenderingContext2D, width: number, height: number) {
  context.fillStyle = "#1c2430";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#f4efe6";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = "600 42px sans-serif";
  context.fillText("Harborline Financial", width / 2, height / 2);
}

function paintAccess(context: CanvasRenderingContext2D, width: number, height: number) {
  context.fillStyle = "#2f6fed";
  context.fillRect(0, 0, width, height);
  context.strokeStyle = "#f8fafc";
  context.lineWidth = 10;
  context.strokeRect(16, 16, width - 32, height - 32);
  context.beginPath();
  context.arc(width * 0.38, height * 0.32, 18, 0, Math.PI * 2);
  context.stroke();
  context.beginPath();
  context.moveTo(width * 0.38, height * 0.42);
  context.lineTo(width * 0.38, height * 0.68);
  context.moveTo(width * 0.22, height * 0.52);
  context.lineTo(width * 0.62, height * 0.52);
  context.moveTo(width * 0.38, height * 0.68);
  context.lineTo(width * 0.24, height * 0.86);
  context.moveTo(width * 0.38, height * 0.68);
  context.lineTo(width * 0.54, height * 0.86);
  context.stroke();
}

function Ground() {
  const lawn = useCanvas(512, 512, paintLawn);
  return (
    <group>
      <mesh position={[SITE_CENTER[0], -0.05, SITE_CENTER[1]]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-2} raycast={() => null}>
        <planeGeometry args={[180, 180]} />
        <meshBasicMaterial map={lawn ?? undefined} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh position={[SITE_CENTER[0], 0, SITE_CENTER[1]]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow raycast={() => null}>
        <planeGeometry args={[SITE_W, SITE_D]} />
        <meshStandardMaterial color="#8faf70" roughness={0.95} />
      </mesh>
    </group>
  );
}

function slab(pos: [number, number], size: [number, number], color: string, y = 0.01) {
  return (
    <mesh position={[pos[0], y, pos[1]]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow raycast={() => null}>
      <planeGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.86} />
    </mesh>
  );
}

function Paving() {
  return (
    <group>
      {slab([17, 11], [37, 25], "#cfc9bf")}
      {slab([-5.85, 11], [8.7, 11], "#c9c3b6")}
      {slab([-14, 11], [7.6, 2.4], "#d4cfc6")}
      <mesh position={[-6.4, 0.42, 7.5]} raycast={() => null}>
        <boxGeometry args={[1.5, 0.08, 0.46]} />
        <meshStandardMaterial color="#6d645c" roughness={0.7} />
      </mesh>
      <mesh position={[-6.4, 0.62, 7.28]} raycast={() => null}>
        <boxGeometry args={[1.5, 0.36, 0.06]} />
        <meshStandardMaterial color="#6d645c" roughness={0.7} />
      </mesh>
      <mesh position={[-6.4, 0.42, 14.5]} raycast={() => null}>
        <boxGeometry args={[1.5, 0.08, 0.46]} />
        <meshStandardMaterial color="#6d645c" roughness={0.7} />
      </mesh>
      <mesh position={[-6.4, 0.62, 14.28]} raycast={() => null}>
        <boxGeometry args={[1.5, 0.36, 0.06]} />
        <meshStandardMaterial color="#6d645c" roughness={0.7} />
      </mesh>
      <mesh position={[-4.2, 0.28, 6.6]} raycast={() => null}>
        <boxGeometry args={[0.7, 0.42, 0.7]} />
        <meshStandardMaterial color="#b7b1a6" roughness={0.8} />
      </mesh>
      <mesh position={[-4.2, 0.28, 15.4]} raycast={() => null}>
        <boxGeometry args={[0.7, 0.42, 0.7]} />
        <meshStandardMaterial color="#b7b1a6" roughness={0.8} />
      </mesh>
    </group>
  );
}

function Road() {
  const marks = useMemo(() => {
    const items: Stamp[] = [];
    for (let z = SITE.min[1] + 1; z < SITE.max[1]; z += 4.5) {
      items.push({ position: [-23, 0.02, z], scale: [0.12, 0.012, 2] });
    }
    items.push({ position: [-26.4, 0.02, SITE_CENTER[1]], scale: [0.1, 0.012, SITE_D] });
    items.push({ position: [-19.6, 0.02, SITE_CENTER[1]], scale: [0.1, 0.012, SITE_D] });
    return items;
  }, []);
  return (
    <group>
      {slab([-23, SITE_CENTER[1]], [7, SITE_D], "#3a3d40")}
      {slab([-27.25, SITE_CENTER[1]], [1.5, SITE_D], "#d5d0c8")}
      {slab([-18.65, SITE_CENTER[1]], [1.7, SITE_D], "#d5d0c8")}
      <InstancedBoxes items={marks} color="#e7e2d6" roughness={0.6} offset />
    </group>
  );
}

const STALL = 2.6;
const LOT_X = 3;

function stallCenter(index: number) {
  return LOT_X + STALL * index + STALL / 2;
}

function Parking() {
  const { quality } = useWorkplace();
  const lines = useMemo(() => {
    const items: Stamp[] = [];
    for (let index = 0; index <= 15; index += 1) {
      const x = LOT_X + STALL * index;
      items.push({ position: [x, 0.02, -4.7], scale: [0.08, 0.01, 4.8] });
      items.push({ position: [x, 0.02, -15.4], scale: [0.08, 0.01, 4.8] });
    }
    items.push({ position: [(LOT_X + LOT_X + STALL * 15) / 2, 0.02, -2.3], scale: [STALL * 15, 0.01, 0.08] });
    items.push({ position: [(LOT_X + LOT_X + STALL * 15) / 2, 0.02, -7.1], scale: [STALL * 15, 0.01, 0.08] });
    items.push({ position: [(LOT_X + LOT_X + STALL * 15) / 2, 0.02, -13], scale: [STALL * 15, 0.01, 0.08] });
    items.push({ position: [(LOT_X + LOT_X + STALL * 15) / 2, 0.02, -17.8], scale: [STALL * 15, 0.01, 0.08] });
    return items;
  }, []);
  const cars = useMemo(() => {
    const colors = ["#6e7378", "#8a847c", "#4e5960", "#9a938a", "#3f4c55", "#7a6758"];
    const bodies: Stamp[] = [];
    const cabins: Stamp[] = [];
    const seats: { row: "n" | "s"; index: number }[] = [
      { row: "n", index: 2 },
      { row: "n", index: 4 },
      { row: "n", index: 6 },
      { row: "n", index: 8 },
      { row: "n", index: 10 },
      { row: "n", index: 12 },
      { row: "n", index: 14 },
      { row: "s", index: 1 },
      { row: "s", index: 3 },
      { row: "s", index: 5 },
      { row: "s", index: 7 },
      { row: "s", index: 9 },
      { row: "s", index: 11 },
      { row: "s", index: 13 },
    ];
    const variants: [number, number, number][] = [
      [1.75, 1.25, 4.1],
      [1.65, 1.32, 3.65],
      [1.85, 1.55, 4.3],
    ];
    seats.forEach((seat, order) => {
      const variant = variants[order % variants.length] ?? variants[0];
      const x = stallCenter(seat.index);
      const z = seat.row === "n" ? -4.7 : -15.4;
      const facing = seat.row === "n" ? Math.PI : 0;
      bodies.push({ position: [x, variant[1] / 2 + 0.08, z], scale: variant, rotationY: facing, color: colors[order % colors.length] });
      cabins.push({
        position: [x, variant[1] + 0.22, z + (seat.row === "n" ? -0.25 : 0.25)],
        scale: [variant[0] * 0.86, variant[1] * 0.55, variant[2] * 0.42],
        rotationY: facing,
      });
    });
    return { bodies, cabins };
  }, []);
  const poles = useMemo(() => {
    const spots: [number, number][] = [
      [2.2, -2.4],
      [42.2, -2.4],
      [2.2, -17.6],
      [42.2, -17.6],
      [22, -10],
    ];
    return {
      shafts: spots.map(([x, z]) => ({ position: [x, 2.6, z] as [number, number, number], scale: [0.12, 5.2, 0.12] as [number, number, number] })),
      heads: spots.map(([x, z]) => ({ position: [x, 5.25, z] as [number, number, number], scale: [0.7, 0.08, 0.28] as [number, number, number] })),
    };
  }, []);
  const access = useCanvas(256, 256, paintAccess);
  return (
    <group>
      {slab([LOT_X + (STALL * 15) / 2, -10], [STALL * 15 + 1.2, 16.4], "#3a3d40")}
      <InstancedBoxes items={lines} color="#e6e1d6" roughness={0.55} offset />
      <mesh position={[stallCenter(0), 0.02, -4.7]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <planeGeometry args={[2.2, 4.2]} />
        <meshBasicMaterial map={access ?? undefined} toneMapped={false} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
      </mesh>
      <mesh position={[stallCenter(1), 0.02, -4.7]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <planeGeometry args={[2.2, 4.2]} />
        <meshBasicMaterial map={access ?? undefined} toneMapped={false} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
      </mesh>
      {quality === "low" ? null : (
        <group>
          <InstancedBoxes items={cars.bodies} castShadow={quality === "high"} roughness={0.55} metalness={0.35} />
          <InstancedBoxes items={cars.cabins} color="#9eb4c6" roughness={0.12} metalness={0.1} opacity={0.85} />
        </group>
      )}
      <InstancedBoxes items={poles.shafts} color="#4b5158" metalness={0.45} roughness={0.4} />
      <InstancedBoxes items={poles.heads} color="#d9dde2" metalness={0.3} roughness={0.35} />
    </group>
  );
}

function fenceRun(x0: number, z0: number, x1: number, z1: number, gap?: { start: number; end: number }) {
  const vertical = Math.abs(x1 - x0) < 0.2;
  const length = vertical ? z1 - z0 : x1 - x0;
  const panels: Stamp[] = [];
  const posts: Stamp[] = [];
  const step = 2.2;
  for (let cursor = 0; cursor < length - 0.2; cursor += step) {
    const span = Math.min(step, length - cursor);
    const mid = cursor + span / 2;
    const along = vertical ? z0 + mid : x0 + mid;
    const cross = vertical ? x0 : z0;
    if (gap && along > gap.start && along < gap.end) continue;
    panels.push({
      position: vertical ? [cross, 0.95, along] : [along, 0.95, cross],
      scale: vertical ? [0.04, 1.7, span * 0.92] : [span * 0.92, 1.7, 0.04],
    });
  }
  const count = Math.round(length / step);
  for (let index = 0; index <= count; index += 1) {
    const along = (vertical ? z0 : x0) + (index * length) / count;
    if (gap && along > gap.start - 0.2 && along < gap.end + 0.2) continue;
    posts.push({
      position: vertical ? [x0, 0.95, along] : [along, 0.95, z0],
      scale: [0.08, 1.9, 0.08],
    });
  }
  return { panels, posts };
}

function Yard() {
  const fence = useMemo(() => {
    const west = fenceRun(35.8, 10.4, 35.8, 21.2);
    const north = fenceRun(35.8, 21.2, 48, 21.2);
    const east = fenceRun(48, 10.4, 48, 21.2);
    const south = fenceRun(35.8, 10.4, 48, 10.4, { start: 40.2, end: 43.8 });
    const panels = [...west.panels, ...north.panels, ...east.panels, ...south.panels];
    const posts = [...west.posts, ...north.posts, ...east.posts, ...south.posts];
    panels.push({ position: [40.5, 0.95, 10.7], scale: [0.04, 1.7, 1.5], rotationY: 0.5 });
    return { panels, posts };
  }, []);
  return (
    <group>
      {slab([41.9, 15.8], [12.6, 11.2], "#b7b2a8")}
      <InstancedBoxes items={fence.posts} color="#5c656c" metalness={0.55} roughness={0.35} />
      <InstancedBoxes items={fence.panels} color="#aeb6bc" metalness={0.35} roughness={0.4} opacity={0.35} />
    </group>
  );
}

function treeSpots() {
  const spots: { x: number; z: number; kind: number }[] = [];
  for (let z = -16; z <= 36; z += 9) {
    spots.push({ x: -27.2, z, kind: 0 });
    spots.push({ x: -18.3, z: z + 4.2, kind: 1 });
  }
  [
    [6, 24.2, 2],
    [16, 24.6, 0],
    [27, 24.3, 1],
    [4, -1.2, 2],
    [30, -1.2, 0],
    [-3.2, 3.2, 1],
    [-3.2, 18.6, 2],
    [50.2, 8, 0],
    [50.4, 18, 1],
    [50, 28, 2],
    [10, -19.1, 1],
    [24, -19.1, 0],
    [38, -19.1, 2],
    [44.5, -9.5, 0],
  ].forEach(([x, z, kind]) => spots.push({ x: x ?? 0, z: z ?? 0, kind: kind ?? 0 }));
  return spots;
}

function treeSet(spots: { x: number; z: number; kind: number }[]) {
  const trunks: Stamp[] = [];
  const crowns: Stamp[][] = [[], [], []];
  const crownScale: [number, number, number][] = [
    [1.5, 2.5, 1.5],
    [2.3, 1.7, 2.3],
    [2.7, 1.25, 2.7],
  ];
  const trunkH = [2.3, 1.7, 1.5];
  spots.forEach((spot) => {
    const kind = spot.kind % 3;
    const height = trunkH[kind] ?? 1.8;
    trunks.push({ position: [spot.x, height / 2, spot.z], scale: [0.28, height, 0.28] });
    const crown = crownScale[kind] ?? crownScale[0];
    crowns[kind]?.push({ position: [spot.x, height + crown[1] / 2 - 0.2, spot.z], scale: crown });
  });
  return { trunks, crowns };
}

function shrubs() {
  const items: Stamp[] = [];
  for (let x = 2; x <= 32; x += 3.4) items.push({ position: [x, 0.28, 23.7], scale: [0.85, 0.46, 0.7] });
  for (let z = 2; z <= 8; z += 2.2) items.push({ position: [-1.7, 0.26, z], scale: [0.7, 0.42, 0.7] });
  for (let z = 15; z <= 20; z += 2.2) items.push({ position: [-1.7, 0.26, z], scale: [0.7, 0.42, 0.7] });
  items.push({ position: [-4.2, 0.55, 6.6], scale: [0.55, 0.4, 0.55] });
  items.push({ position: [-4.2, 0.55, 15.4], scale: [0.55, 0.4, 0.55] });
  for (let x = 36; x <= 47; x += 3.2) items.push({ position: [x, 0.26, 22.2], scale: [0.8, 0.4, 0.7] });
  return items;
}

function Planting() {
  const { quality } = useWorkplace();
  const spots = useMemo(() => treeSpots(), []);
  const grown = useMemo(() => treeSet(quality === "low" ? spots.filter((_, index) => index % 3 === 0) : spots), [quality, spots]);
  const bush = useMemo(() => shrubs(), []);
  return (
    <group>
      <InstancedBoxes items={grown.trunks} color="#6a4e38" roughness={0.9} castShadow={quality === "high"} />
      <InstancedBoxes items={grown.crowns[0] ?? []} color="#3f6a45" roughness={0.85} castShadow={quality === "high"} />
      <InstancedBoxes items={grown.crowns[1] ?? []} color="#4d7a4e" roughness={0.85} castShadow={quality === "high"} />
      <InstancedBoxes items={grown.crowns[2] ?? []} color="#2f5a40" roughness={0.88} castShadow={quality === "high"} />
      {quality === "low" ? null : <InstancedBoxes items={bush} color="#5d7d52" roughness={0.9} />}
    </group>
  );
}

function Entrance() {
  const sign = useCanvas(512, 128, paintSign);
  const leaf = (x: number, z: number) => (
    <mesh key={`${x}-${z}`} position={[x, 1.1, z]} raycast={() => null}>
      <boxGeometry args={[0.04, 2.1, 0.84]} />
      <meshStandardMaterial color="#d5eaf6" transparent opacity={0.45} roughness={0.08} metalness={0.2} />
    </mesh>
  );
  return (
    <group>
      {leaf(-2.15, 10.52)}
      {leaf(-2.15, 11.48)}
      {leaf(-0.04, 10.52)}
      {leaf(-0.04, 11.48)}
      <mesh position={[-1.1, 1.1, 10.1]} raycast={() => null}>
        <boxGeometry args={[2.15, 2.15, 0.04]} />
        <meshStandardMaterial color="#d5eaf6" transparent opacity={0.35} roughness={0.08} metalness={0.15} />
      </mesh>
      <mesh position={[-1.1, 1.1, 11.9]} raycast={() => null}>
        <boxGeometry args={[2.15, 2.15, 0.04]} />
        <meshStandardMaterial color="#d5eaf6" transparent opacity={0.35} roughness={0.08} metalness={0.15} />
      </mesh>
      <mesh position={[-1.15, 2.48, 11]} raycast={() => null}>
        <boxGeometry args={[2.4, 0.08, 2.2]} />
        <meshStandardMaterial color="#3a4048" metalness={0.4} roughness={0.4} />
      </mesh>
      <mesh position={[-0.2, 3.05, 11]} rotation={[0, -Math.PI / 2, 0]} raycast={() => null}>
        <planeGeometry args={[2.6, 0.42]} />
        <meshBasicMaterial map={sign ?? undefined} toneMapped={false} />
      </mesh>
      <mesh position={[-16.6, 0.85, 8.6]} rotation={[0, -Math.PI / 2, 0]} raycast={() => null}>
        <planeGeometry args={[2.4, 0.7]} />
        <meshBasicMaterial map={sign ?? undefined} toneMapped={false} />
      </mesh>
      <mesh position={[-16.6, 0.35, 8.6]} raycast={() => null}>
        <boxGeometry args={[0.16, 0.7, 2.5]} />
        <meshStandardMaterial color="#4a4038" roughness={0.7} />
      </mesh>
    </group>
  );
}

export function Site() {
  return (
    <group>
      <Ground />
      <Paving />
      <Road />
      <Parking />
      <Yard />
      <Planting />
      <Entrance />
    </group>
  );
}
