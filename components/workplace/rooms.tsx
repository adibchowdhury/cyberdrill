"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { CanvasTexture, CatmullRomCurve3, SRGBColorSpace, TubeGeometry, Vector3 } from "three";
import { useWorkplace } from "@/components/workplace/context";
import { useFloorMap, useRoomLabel } from "@/components/workplace/textures";
import { building } from "@/lib/workplace/building";
import { BUILDING, BUILDING_CENTER, COLD_AISLES, ROOM_TRAYS, TRAY_Y, deviceFrame, worldPoint } from "@/lib/workplace/placement";
import { isRackPlacement, type Device, type Room, type RoomKind } from "@/lib/workplace/types";

const THICK = 0.15;
const TALL = 1;
const LOW = building.cutHeight;
const EXTERIOR_THICK = building.wallThick;
const EXTERIOR_TALL = building.wallHeight;
const FACADE = "#f3e7d6";
const CAP = "#2a2d32";
const OPEN = (70 * Math.PI) / 180;

type Opening = { center: number; width: number; kind: "door" | "window" | "double"; swing?: number };

type WallSpec = {
  axis: "x" | "z";
  at: number;
  from: number;
  to: number;
  exterior: boolean;
  openings: Opening[];
};

const WALLS: WallSpec[] = [
  { axis: "z", at: 0, from: 0, to: 34, exterior: true, openings: [{ center: 3.5, width: 4.4, kind: "window" }, { center: 10.4, width: 4.2, kind: "window" }, { center: 17.3, width: 4.6, kind: "window" }, { center: 23.65, width: 3.4, kind: "window" }, { center: 30.25, width: 5.2, kind: "window" }] },
  { axis: "z", at: 22, from: 0, to: 34, exterior: true, openings: [{ center: 3.15, width: 2.4, kind: "window" }, { center: 10, width: 3.6, kind: "window" }, { center: 17.5, width: 3.2, kind: "window" }] },
  { axis: "x", at: 0, from: 0, to: 22, exterior: true, openings: [{ center: 3.5, width: 3.6, kind: "window" }, { center: 11, width: 1.8, kind: "double", swing: 1 }, { center: 14.8, width: 2.4, kind: "window" }, { center: 19.2, width: 2.6, kind: "window" }] },
  { axis: "x", at: 34, from: 0, to: 22, exterior: true, openings: [{ center: 3.5, width: 4.4, kind: "window" }] },
  { axis: "z", at: 7, from: 0, to: 34, exterior: false, openings: [{ center: 3.5, width: 0.9, kind: "door", swing: 1 }, { center: 10.4, width: 0.9, kind: "door", swing: 1 }, { center: 17.3, width: 0.9, kind: "door", swing: 1 }, { center: 23.65, width: 0.9, kind: "door", swing: 1 }, { center: 30.25, width: 0.9, kind: "door", swing: 1 }] },
  { axis: "z", at: 9, from: 6.3, to: 21.2, exterior: false, openings: [{ center: 18.7, width: 0.9, kind: "door", swing: -1 }] },
  { axis: "z", at: 16.7, from: 6.3, to: 21.2, exterior: false, openings: [{ center: 11.25, width: 0.9, kind: "door", swing: 1 }] },
  { axis: "z", at: 18.2, from: 6.3, to: 21.2, exterior: false, openings: [{ center: 10.05, width: 0.9, kind: "door", swing: -1 }, { center: 17.5, width: 0.9, kind: "door", swing: -1 }] },
  { axis: "x", at: 7, from: 0, to: 7, exterior: false, openings: [] },
  { axis: "x", at: 13.8, from: 0, to: 7, exterior: false, openings: [] },
  { axis: "x", at: 20.8, from: 0, to: 7, exterior: false, openings: [] },
  { axis: "x", at: 26.5, from: 0, to: 7, exterior: false, openings: [] },
  { axis: "x", at: 6.3, from: 9, to: 16.7, exterior: false, openings: [] },
  { axis: "x", at: 16.2, from: 9, to: 16.7, exterior: false, openings: [] },
  { axis: "x", at: 21.2, from: 9, to: 22, exterior: false, openings: [{ center: 17.45, width: 0.9, kind: "door", swing: 1 }] },
  { axis: "x", at: 23.3, from: 16.7, to: 18.2, exterior: false, openings: [{ center: 17.45, width: 0.9, kind: "door", swing: 1 }] },
  { axis: "z", at: 16.7, from: 21.2, to: 23.3, exterior: false, openings: [] },
  { axis: "z", at: 18.2, from: 21.2, to: 23.3, exterior: false, openings: [] },
  { axis: "x", at: 6.3, from: 18.2, to: 22, exterior: false, openings: [] },
  { axis: "x", at: 13.8, from: 18.2, to: 22, exterior: false, openings: [] },
];

function cut(from: number, to: number, gaps: { start: number; end: number }[]) {
  const ordered = gaps.filter((gap) => gap.end > from && gap.start < to).sort((a, b) => a.start - b.start);
  const parts: [number, number][] = [];
  let cursor = from;
  for (const gap of ordered) {
    const start = Math.max(gap.start, from);
    const end = Math.min(gap.end, to);
    if (start - cursor > 0.05) parts.push([cursor, start]);
    cursor = Math.max(cursor, end);
  }
  if (to - cursor > 0.05) parts.push([cursor, to]);
  return parts;
}

function band(wall: WallSpec, center: number, y: number, length: number, height: number, thick: number): { position: [number, number, number]; size: [number, number, number] } {
  return {
    position: wall.axis === "z" ? [center, y, wall.at] : [wall.at, y, center],
    size: wall.axis === "z" ? [length, height, thick] : [thick, height, length],
  };
}

function WallField({ lowX, lowZ }: { lowX: number; lowZ: number }) {
  return (
    <group>
      {WALLS.map((wall) => {
        const near = wall.exterior && (wall.at === lowX || wall.at === lowZ);
        const height = wall.exterior ? (near ? LOW : EXTERIOR_TALL) : TALL;
        const thick = wall.exterior ? EXTERIOR_THICK : THICK;
        const tall = height > 1.5;
        const openings = near ? wall.openings.filter((opening) => opening.kind === "double") : wall.openings;
        const gaps = openings.map((opening) => ({ start: opening.center - opening.width / 2, end: opening.center + opening.width / 2 }));
        const pieces = cut(wall.from, wall.to, gaps);
        return (
          <group key={`${wall.axis}-${wall.at}-${wall.from}`}>
            {pieces.map(([start, end]) => {
              const position: [number, number, number] = wall.axis === "z" ? [(start + end) / 2, height / 2, wall.at] : [wall.at, height / 2, (start + end) / 2];
              const size: [number, number, number] = wall.axis === "z" ? [end - start, height, thick] : [thick, height, end - start];
              return (
                <group key={`${start}-${end}`}>
                  <mesh position={position} castShadow raycast={() => null}>
                    <boxGeometry args={size} />
                    <meshStandardMaterial color={wall.exterior ? FACADE : "#e7e4de"} roughness={0.86} />
                  </mesh>
                  <mesh position={[position[0], height + (wall.exterior && !near ? 0.06 : 0.016), position[2]]} raycast={() => null}>
                    <boxGeometry args={[size[0] + 0.06, wall.exterior && !near ? 0.1 : 0.03, size[2] + 0.06]} />
                    <meshStandardMaterial color={wall.exterior ? "#2c3138" : CAP} roughness={0.45} metalness={0.25} />
                  </mesh>
                </group>
              );
            })}
            {wall.exterior ? null : (
              <mesh position={wall.axis === "z" ? [(wall.from + wall.to) / 2, 3.2, wall.at] : [wall.at, 3.2, (wall.from + wall.to) / 2]} raycast={() => null}>
                <boxGeometry args={wall.axis === "z" ? [wall.to - wall.from, 0.02, 0.04] : [0.04, 0.02, wall.to - wall.from]} />
                <meshStandardMaterial color="#c8c4bc" roughness={0.6} />
              </mesh>
            )}
            {openings.map((opening) => {
              const hinge = opening.center - opening.width / 2;
              if (opening.kind === "window") {
                const glassBottom = 0.95;
                const glassTop = 2.55;
                const glassH = glassTop - glassBottom;
                const glass = band(wall, opening.center, (glassBottom + glassTop) / 2, opening.width - 0.06, glassH, 0.04);
                const sill = band(wall, opening.center, glassBottom / 2, opening.width, glassBottom, thick);
                const headerH = Math.max(height - glassTop, 0.05);
                const header = band(wall, opening.center, glassTop + headerH / 2, opening.width, headerH, thick);
                const start = opening.center - opening.width / 2;
                const end = opening.center + opening.width / 2;
                const mullions = [start];
                for (let cursor = start + building.mullionSpacing; cursor < end - 0.2; cursor += building.mullionSpacing) mullions.push(cursor);
                mullions.push(end);
                return (
                  <group key={`win-${opening.center}`}>
                    <mesh position={glass.position} raycast={() => null}>
                      <boxGeometry args={glass.size} />
                      <meshStandardMaterial color="#b9d4ea" transparent opacity={0.4} roughness={0.06} metalness={0.16} />
                    </mesh>
                    <mesh position={sill.position} castShadow raycast={() => null}>
                      <boxGeometry args={sill.size} />
                      <meshStandardMaterial color={FACADE} roughness={0.86} />
                    </mesh>
                    <mesh position={header.position} castShadow raycast={() => null}>
                      <boxGeometry args={header.size} />
                      <meshStandardMaterial color={FACADE} roughness={0.86} />
                    </mesh>
                    <mesh position={[header.position[0], height + 0.06, header.position[2]]} raycast={() => null}>
                      <boxGeometry args={[header.size[0] + 0.06, 0.1, header.size[2] + 0.06]} />
                      <meshStandardMaterial color="#2c3138" roughness={0.45} metalness={0.25} />
                    </mesh>
                    {mullions.map((at) => {
                      const mullion = band(wall, at, (glassBottom + glassTop) / 2, 0.05, glassH, 0.1);
                      return (
                        <mesh key={at} position={mullion.position} raycast={() => null}>
                          <boxGeometry args={mullion.size} />
                          <meshStandardMaterial color="#2a3038" metalness={0.7} roughness={0.32} />
                        </mesh>
                      );
                    })}
                  </group>
                );
              }
              const doorH = tall ? 2.2 : height;
              const headerH = height - doorH;
              const header = band(wall, opening.center, doorH + headerH / 2, opening.width, Math.max(headerH, 0.02), thick);
              if (opening.kind === "double") {
                return headerH > 0.05 ? (
                  <group key={`dbl-${opening.center}`}>
                    <mesh position={header.position} castShadow raycast={() => null}>
                      <boxGeometry args={header.size} />
                      <meshStandardMaterial color={FACADE} roughness={0.86} />
                    </mesh>
                    <mesh position={[header.position[0], height + 0.06, header.position[2]]} raycast={() => null}>
                      <boxGeometry args={[header.size[0] + 0.06, 0.1, header.size[2] + 0.06]} />
                      <meshStandardMaterial color="#2c3138" roughness={0.45} metalness={0.25} />
                    </mesh>
                  </group>
                ) : null;
              }
              const closed = wall.axis === "x" ? -Math.PI / 2 : 0;
              const swing = (opening.swing ?? 1) * OPEN;
              return (
                <group key={`door-${opening.center}`}>
                  <DoorLeaf hinge={wall.axis === "z" ? [hinge, wall.at] : [wall.at, hinge]} width={opening.width} height={doorH} rotation={closed + swing} />
                  {headerH > 0.05 ? (
                    <>
                      <mesh position={header.position} castShadow raycast={() => null}>
                        <boxGeometry args={header.size} />
                        <meshStandardMaterial color="#e7e4de" roughness={0.9} />
                      </mesh>
                      <mesh position={[header.position[0], height + 0.016, header.position[2]]} raycast={() => null}>
                        <boxGeometry args={[header.size[0] + 0.04, 0.03, header.size[2] + 0.04]} />
                        <meshStandardMaterial color={CAP} roughness={0.55} metalness={0.2} />
                      </mesh>
                    </>
                  ) : null}
                </group>
              );
            })}
          </group>
        );
      })}
    </group>
  );
}

function DoorLeaf({ hinge, width, height, rotation, flip, glass }: { hinge: [number, number]; width: number; height: number; rotation: number; flip?: boolean; glass?: boolean }) {
  const position: [number, number, number] = [hinge[0], 0, hinge[1]];
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[(flip ? -1 : 1) * width / 2, height * 0.48, 0]} raycast={() => null}>
        <boxGeometry args={[width * 0.98, height * 0.92, 0.04]} />
        <meshStandardMaterial color={glass ? "#d5eaf6" : "#f4f1ea"} roughness={glass ? 0.08 : 0.72} metalness={glass ? 0.2 : 0} transparent={glass} opacity={glass ? 0.45 : 1} />
      </mesh>
    </group>
  );
}

function Tray({ a, b }: { a: [number, number, number]; b: [number, number, number] }) {
  const dx = b[0] - a[0];
  const dz = b[2] - a[2];
  const length = Math.hypot(dx, dz);
  return (
    <mesh position={[(a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2]} rotation={[0, Math.atan2(dx, dz), 0]} raycast={() => null}>
      <boxGeometry args={[0.22, 0.04, Math.max(length, 0.2)]} />
      <meshStandardMaterial color="#8b939c" metalness={0.78} roughness={0.34} />
    </mesh>
  );
}

function floorColor(kind: RoomKind) {
  if (kind === "manager" || kind === "break") return "#e6d3b0";
  if (kind === "network") return "#9aa1a8";
  if (kind === "datacenter") return "#ffffff";
  return "#e4e0d8";
}

function RoomFloor({ room }: { room: Room }) {
  const raised = room.kind === "datacenter" || room.kind === "network" || room.kind === "manager" || room.kind === "break";
  const width = room.bounds.max[0] - room.bounds.min[0] - 0.24;
  const depth = room.bounds.max[1] - room.bounds.min[1] - 0.24;
  const map = useFloorMap(room.kind, width, depth, room.bounds.min[0] + 0.12, room.bounds.min[1] + 0.12);
  if (!raised) return null;
  const centerX = (room.bounds.min[0] + room.bounds.max[0]) / 2;
  const centerZ = (room.bounds.min[1] + room.bounds.max[1]) / 2;
  return (
    <mesh position={[centerX, 0.026, centerZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow raycast={() => null}>
      <planeGeometry args={[Math.max(width, 0.4), Math.max(depth, 0.4)]} />
      <meshStandardMaterial
        color={floorColor(room.kind)}
        map={map ?? undefined}
        roughness={room.kind === "network" ? 0.35 : room.kind === "datacenter" ? 0.55 : 0.78}
        metalness={0.02}
        polygonOffset
        polygonOffsetFactor={-1}
        polygonOffsetUnits={-1}
      />
    </mesh>
  );
}

const FLOOR_COPY: Record<string, string> = {
  finance: "Finance (12)",
  sales: "Sales (12)",
  operations: "Operations (12)",
  hr: "HR (6)",
  conference: "Conference Room",
  reception: "Reception",
  "it-operations": "IT Operations\n(IT Department)",
  network: "Network Room",
  datacenter: "Data Center",
  break: "Break Room",
  manager: "Manager Office",
  "service-yard": "Service Yard",
};

function RoomDecal({ room }: { room: Room }) {
  const map = useRoomLabel(FLOOR_COPY[room.id] ?? room.name);
  const width = Math.min(room.bounds.max[0] - room.bounds.min[0] - 0.8, Math.max(1.6, room.name.length * 0.22));
  const x = (room.bounds.min[0] + room.bounds.max[0]) / 2;
  const z = room.bounds.min[1] + 0.62;
  if (!map) return null;
  return (
    <mesh position={[x, 0.04, z]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
      <planeGeometry args={[width, 0.42]} />
      <meshBasicMaterial map={map} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
    </mesh>
  );
}

function Plant({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.12, 0]} raycast={() => null}>
        <cylinderGeometry args={[0.1, 0.12, 0.16, 8]} />
        <meshStandardMaterial color="#d7d2c8" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.38, 0]} raycast={() => null}>
        <sphereGeometry args={[0.2, 10, 8]} />
        <meshStandardMaterial color="#6f8f62" roughness={0.8} />
      </mesh>
    </group>
  );
}

function Decor() {
  const chair = "#2a2e33";
  return (
    <group>
      {[
        [0.75, 0.75],
        [6.25, 0.75],
        [0.75, 6.25],
        [6.25, 6.25],
        [7.75, 0.75],
        [13.05, 0.75],
        [7.75, 6.25],
        [13.05, 6.25],
        [14.55, 0.75],
        [20.05, 0.75],
        [14.55, 6.25],
        [20.05, 6.25],
        [21.55, 0.75],
        [25.75, 0.75],
        [21.55, 6.25],
        [25.75, 6.25],
        [27.25, 0.75],
        [33.25, 0.75],
        [27.25, 6.25],
        [33.25, 6.25],
        [1.15, 8.6],
        [5.15, 8.4],
        [1.1, 16.2],
        [5.15, 20.6],
        [7.05, 9.75],
        [15.45, 9.75],
        [14.4, 21.4],
        [7.05, 18.95],
      ].map(([x, z]) => (
        <Plant key={`${x}-${z}`} position={[x ?? 0, 0, z ?? 0]} />
      ))}
      <group position={[4.5, 0, 19.2]}>
        <mesh position={[-0.45, 0.32, 0]} raycast={() => null}>
          <boxGeometry args={[0.55, 0.42, 0.55]} />
          <meshStandardMaterial color={chair} roughness={0.7} />
        </mesh>
        <mesh position={[0.45, 0.32, 0.15]} raycast={() => null}>
          <boxGeometry args={[0.55, 0.42, 0.55]} />
          <meshStandardMaterial color={chair} roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.28, -0.45]} raycast={() => null}>
          <boxGeometry args={[0.42, 0.32, 0.42]} />
          <meshStandardMaterial color="#cbb89a" roughness={0.6} />
        </mesh>
      </group>
      <group position={[20.35, 0, 21.15]}>
        <mesh position={[0, 0.45, 0]} raycast={() => null}>
          <boxGeometry args={[1.3, 0.9, 0.55]} />
          <meshStandardMaterial color="#ece7df" roughness={0.7} />
        </mesh>
        <mesh position={[-0.2, 0.95, 1.1]} raycast={() => null}>
          <boxGeometry args={[0.7, 1.5, 0.65]} />
          <meshStandardMaterial color="#d5d8de" roughness={0.45} />
        </mesh>
      </group>
      {[
        [15.4, 19.7],
        [18.6, 19.7],
      ].map(([x, z]) => (
        <group key={`table-${x}`} position={[x ?? 0, 0, z ?? 0]}>
          <mesh position={[0, 0.38, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.42, 0.42, 0.04, 16]} />
            <meshStandardMaterial color="#e6d3b0" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.2, 0]} raycast={() => null}>
            <cylinderGeometry args={[0.04, 0.04, 0.36, 8]} />
            <meshStandardMaterial color="#2a2e33" />
          </mesh>
          {[0, 1, 2, 3].map((seat) => (
            <mesh key={seat} position={[Math.cos((seat * Math.PI) / 2) * 0.62, 0.24, Math.sin((seat * Math.PI) / 2) * 0.62]} raycast={() => null}>
              <boxGeometry args={[0.28, 0.06, 0.28]} />
              <meshStandardMaterial color={chair} />
            </mesh>
          ))}
        </group>
      ))}
      <group position={[6.82, 0, 15.45]}>
        <mesh position={[0, 0.75, 0]} raycast={() => null}>
          <boxGeometry args={[0.42, 1.5, 2.2]} />
          <meshStandardMaterial color="#9aa3ad" metalness={0.72} roughness={0.35} />
        </mesh>
      </group>
      <group position={[7.3, 0, 21.2]}>
        <mesh raycast={() => null} position={[0, 0.7, 0]}>
          <boxGeometry args={[0.9, 1.4, 0.28]} />
          <meshStandardMaterial color="#8d6b45" roughness={0.6} />
        </mesh>
      </group>
    </group>
  );
}

function ColdAisles() {
  return (
    <group>
      {COLD_AISLES.map((aisle) => {
        const width = aisle.maxX - aisle.minX;
        const depth = aisle.maxZ - aisle.minZ;
        const centerX = (aisle.minX + aisle.maxX) / 2;
        const centerZ = (aisle.minZ + aisle.maxZ) / 2;
        return (
          <group key={centerX}>
            <mesh position={[centerX, 2.12, centerZ]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
              <planeGeometry args={[width, depth]} />
              <meshStandardMaterial color="#d5e6f4" transparent opacity={0.28} roughness={0.08} depthWrite={false} />
            </mesh>
            {[aisle.minZ, aisle.maxZ].map((z) => (
              <mesh key={z} position={[centerX, 1.1, z]} raycast={() => null}>
                <boxGeometry args={[width, 2.05, 0.02]} />
                <meshStandardMaterial color="#d5e6f4" transparent opacity={0.34} roughness={0.08} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}

function usePlywood() {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 64;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.fillStyle = "#d7c4a3";
    context.fillRect(0, 0, 128, 64);
    context.strokeStyle = "rgba(110, 74, 36, 0.22)";
    for (let line = 0; line < 14; line += 1) {
      context.beginPath();
      context.moveTo(0, line * 5);
      context.bezierCurveTo(36, line * 5 + 2, 84, line * 5 - 2, 128, line * 5 + 1);
      context.stroke();
    }
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return map;
  }, []);
  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

function LadderRun({ a, b, opacity }: { a: [number, number]; b: [number, number]; opacity: number }) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const length = Math.max(Math.hypot(dx, dz), 0.05);
  const yaw = Math.atan2(dx, dz);
  const across = length < 0.001 ? 1 : 0.15 / length;
  const ox = -dz * across;
  const oz = dx * across;
  const steps = Math.max(1, Math.floor(length / 0.25));
  return (
    <group>
      {[1, -1].map((side) => (
        <mesh key={side} position={[(a[0] + b[0]) / 2 + ox * side, 2.3, (a[1] + b[1]) / 2 + oz * side]} rotation={[0, yaw, 0]} raycast={() => null}>
          <boxGeometry args={[0.025, 0.03, length]} />
          <meshStandardMaterial color="#c2a15a" metalness={0.45} roughness={0.4} transparent opacity={opacity} />
        </mesh>
      ))}
      {Array.from({ length: steps + 1 }, (_, index) => {
        const distance = Math.min(index * 0.25, length);
        const t = distance / length;
        return (
          <mesh key={index} position={[a[0] + dx * t, 2.3, a[1] + dz * t]} rotation={[0, yaw, 0]} raycast={() => null}>
            <boxGeometry args={[0.3, 0.02, 0.02]} />
            <meshStandardMaterial color="#b7b7b7" metalness={0.5} roughness={0.4} transparent opacity={opacity} />
          </mesh>
        );
      })}
      {["#3b82f6", "#eab308", "#2dd4bf"].map((color, index) => (
        <mesh key={color} position={[(a[0] + b[0]) / 2 + ox * (index - 1) * 0.35, 2.345, (a[1] + b[1]) / 2 + oz * (index - 1) * 0.35]} rotation={[0, yaw, 0]} raycast={() => null}>
          <boxGeometry args={[0.035, 0.03, Math.max(length - 0.04, 0.04)]} />
          <meshStandardMaterial color={color} roughness={0.55} transparent opacity={opacity} />
        </mesh>
      ))}
    </group>
  );
}

function Cord({ points, color }: { points: [number, number, number][]; color: string }) {
  const geometry = useMemo(() => new TubeGeometry(new CatmullRomCurve3(points.map((point) => new Vector3(...point))), 8, 0.006, 4, false), [points]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} raycast={() => null}>
      <meshStandardMaterial color={color} roughness={0.45} />
    </mesh>
  );
}

function NetworkRoom() {
  const { env, level } = useWorkplace();
  const plywood = usePlywood();
  const opacity = level === "workplace" ? 0.4 : 1;
  const cords = useMemo(() => {
    const colors = ["#3b82f6", "#eab308", "#2dd4bf", "#ef4444", "#3b82f6", "#eab308"];
    const managers = env.config.devices.filter((item) => item.roomId === "network" && item.kind === "cable-manager" && isRackPlacement(item.placement));
    const uprights = env.config.devices.filter((item) => item.id.startsWith("HL-NET-VCM"));
    const panels = env.config.devices.filter((item) => item.roomId === "network" && item.kind === "patch-panel" && isRackPlacement(item.placement));
    return panels.flatMap((panel) => {
      const placement = panel.placement;
      if (!isRackPlacement(placement)) return [];
      const mates = managers.filter((item) => isRackPlacement(item.placement) && item.placement.rackId === placement.rackId);
      const mate = [...mates].sort((a, b) => Math.abs((isRackPlacement(a.placement) ? a.placement.uPosition : 0) - placement.uPosition) - Math.abs((isRackPlacement(b.placement) ? b.placement.uPosition : 0) - placement.uPosition))[0];
      if (!mate) return [];
      const panelFrame = deviceFrame(env.config, panel);
      const mateFrame = deviceFrame(env.config, mate);
      const upright = uprights.reduce<Device | null>((best, item) => {
        if (isRackPlacement(item.placement)) return best;
        if (!best || isRackPlacement(best.placement)) return item;
        const distance = Math.abs(item.placement.position[0] - panelFrame.position[0]);
        const bestDistance = Math.abs(best.placement.position[0] - panelFrame.position[0]);
        return distance < bestDistance ? item : best;
      }, null);
      return colors.map((color, index) => {
        const x = -0.15 + index * 0.06;
        const start = worldPoint(panelFrame, [x, 0, panelFrame.size[2] / 2]);
        const out = worldPoint(panelFrame, [x, 0, panelFrame.size[2] / 2 + 0.045]);
        const tray = worldPoint(mateFrame, [x, 0, mateFrame.size[2] / 2 + 0.03]);
        const side = upright && !isRackPlacement(upright.placement) ? upright.placement.position[0] : tray[0];
        const end: [number, number, number] = [side, tray[1], tray[2]];
        return { id: `${panel.id}-${index}`, color, points: [start, out, tray, end] as [number, number, number][] };
      });
    });
  }, [env.config]);
  const drops = [17.5535, 18.3465, 19.118, 19.868];
  return (
    <group>
      <LadderRun a={[17.08, 14.88]} b={[20.32, 14.88]} opacity={opacity} />
      <LadderRun a={[20.32, 14.88]} b={[20.32, 14.2]} opacity={opacity} />
      <LadderRun a={[20.32, 14.2]} b={[21.08, 14.2]} opacity={opacity} />
      {drops.map((x) => (
        <mesh key={x} position={[x, 2.15, 14.88]} raycast={() => null}>
          <cylinderGeometry args={[0.03, 0.03, 0.3, 8]} />
          <meshStandardMaterial color="#334155" transparent opacity={opacity} />
        </mesh>
      ))}
      <mesh position={[20.7, 2.05, 14.2]} raycast={() => null}>
        <cylinderGeometry args={[0.03, 0.03, 0.5, 8]} />
        <meshStandardMaterial color="#334155" transparent opacity={opacity} />
      </mesh>
      <mesh position={[21.105, 1.2, 14.2]} raycast={() => null}>
        <boxGeometry args={[0.02, 1.2, 2.4]} />
        <meshStandardMaterial color="#d7c4a3" map={plywood ?? undefined} roughness={0.86} />
      </mesh>
      <mesh position={[21.1, 0.38, 14.2]} raycast={() => null}>
        <boxGeometry args={[0.02, 0.04, 0.45]} />
        <meshStandardMaterial color="#b87333" metalness={0.82} roughness={0.28} />
      </mesh>
      {cords.map((cord) => (
        <Cord key={cord.id} points={cord.points} color={cord.color} />
      ))}
    </group>
  );
}

export function WorkplaceRooms({
  rooms,
  onRoom,
  onHover,
}: {
  rooms: Room[];
  onRoom: (roomId: string) => void;
  onHover: (roomId: string | null) => void;
}) {
  const { level, room: active } = useWorkplace();
  const [cutaway, setCutaway] = useState("34:22");
  const cutRef = useRef(cutaway);
  useFrame(({ camera }) => {
    const lowX = camera.position.x >= BUILDING_CENTER[0] ? BUILDING.maxX : BUILDING.minX;
    const lowZ = camera.position.z >= BUILDING_CENTER[1] ? BUILDING.maxZ : BUILDING.minZ;
    const next = `${lowX}:${lowZ}`;
    if (next === cutRef.current) return;
    cutRef.current = next;
    setCutaway(next);
  });
  const [lowX, lowZ] = cutaway.split(":").map(Number);
  return (
    <group>
      <mesh position={[BUILDING_CENTER[0], 0.02, BUILDING_CENTER[1]]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow raycast={() => null}>
        <planeGeometry args={[BUILDING.maxX - BUILDING.minX, BUILDING.maxZ - BUILDING.minZ]} />
        <meshStandardMaterial color="#e4e0d8" roughness={0.86} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
      </mesh>
      <WallField lowX={lowX ?? BUILDING.maxX} lowZ={lowZ ?? BUILDING.maxZ} />
      <Decor />
      <ColdAisles />
      <NetworkRoom />
      <pointLight position={[27.6, 2.4, 14]} intensity={0.65} color="#d7e7ff" />
      <pointLight position={[18.7, 2.45, 13.2]} intensity={1.05} color="#f7f7f4" />
      {rooms.map((room) => {
        const centerX = (room.bounds.min[0] + room.bounds.max[0]) / 2;
        const centerZ = (room.bounds.min[1] + room.bounds.max[1]) / 2;
        const roomWidth = room.bounds.max[0] - room.bounds.min[0];
        const roomDepth = room.bounds.max[1] - room.bounds.min[1];
        return (
          <group key={room.id}>
            <RoomFloor room={room} />
            <RoomDecal room={room} />
            <mesh
              position={[centerX, 0.05, centerZ]}
              rotation={[-Math.PI / 2, 0, 0]}
              onClick={(event) => {
                event.stopPropagation();
                onRoom(room.id);
              }}
              onPointerOver={(event) => {
                event.stopPropagation();
                onHover(room.id);
              }}
              onPointerOut={() => onHover(null)}
            >
              <planeGeometry args={[Math.max(roomWidth - 0.3, 0.4), Math.max(roomDepth - 0.3, 0.4)]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        );
      })}
      {level === "room" && active
        ? (ROOM_TRAYS[active.id] ?? []).map((segment) => (
            <Tray key={segment.map((point) => point.join(",")).join("|")} a={segment[0] ?? [0, TRAY_Y, 0]} b={segment[1] ?? [0, TRAY_Y, 0]} />
          ))
        : null}
    </group>
  );
}

export function RoomOutline({ room }: { room: Room }) {
  const { min, max } = room.bounds;
  const y = 0.06;
  const edges: { position: [number, number, number]; size: [number, number, number] }[] = [
    { position: [(min[0] + max[0]) / 2, y, min[1]], size: [max[0] - min[0], 0.03, 0.06] },
    { position: [(min[0] + max[0]) / 2, y, max[1]], size: [max[0] - min[0], 0.03, 0.06] },
    { position: [min[0], y, (min[1] + max[1]) / 2], size: [0.06, 0.03, max[1] - min[1]] },
    { position: [max[0], y, (min[1] + max[1]) / 2], size: [0.06, 0.03, max[1] - min[1]] },
  ];
  return (
    <group>
      {edges.map((edge) => (
        <mesh key={edge.position.join(":")} position={edge.position} raycast={() => null}>
          <boxGeometry args={edge.size} />
          <meshBasicMaterial color="#60a5fa" />
        </mesh>
      ))}
    </group>
  );
}
