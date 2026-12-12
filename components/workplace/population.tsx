"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { InstancedMesh, Matrix4, Quaternion, Vector3 } from "three";
import { useWorkplace } from "@/components/workplace/context";
import { COLD_AISLES, rackDepth, rackHeight, rackWidth } from "@/lib/workplace/placement";
import { U, isRackPlacement, type Rack } from "@/lib/workplace/types";

type Stamp = { position: [number, number, number]; rotationY: number; scale: [number, number, number] };

const matrix = new Matrix4();
const position = new Vector3();
const quaternion = new Quaternion();
const scale = new Vector3();
const up = new Vector3(0, 1, 0);

function front(rack: Rack, localZ: number, y: number, localX = 0): [number, number, number] {
  const rot = rack.rotationY;
  return [
    rack.position[0] + localX * Math.cos(rot) + localZ * Math.sin(rot),
    y,
    rack.position[2] - localX * Math.sin(rot) + localZ * Math.cos(rot),
  ];
}

function Field({ items, color, max, emissive, roughness = 0.55, metalness = 0.2, opacity = 1 }: { items: Stamp[]; color: string; max: number; emissive?: string; roughness?: number; metalness?: number; opacity?: number }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    items.forEach((item, index) => {
      position.set(item.position[0], item.position[1], item.position[2]);
      quaternion.setFromAxisAngle(up, item.rotationY);
      scale.set(item.scale[0], item.scale[1], item.scale[2]);
      matrix.compose(position, quaternion, scale);
      mesh.setMatrixAt(index, matrix);
    });
    mesh.count = items.length;
    mesh.instanceMatrix.needsUpdate = true;
  }, [items]);
  if (max === 0) return null;
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, max]} frustumCulled={false} raycast={() => null}>
      <boxGeometry />
      <meshStandardMaterial color={color} emissive={emissive ?? "#000000"} emissiveIntensity={emissive ? 1.4 : 0} toneMapped={!emissive} roughness={roughness} metalness={metalness} transparent={opacity < 1} opacity={opacity} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
    </instancedMesh>
  );
}

export function DatacenterPopulation() {
  const { env, openRackId, level, device } = useWorkplace();
  const activeRack = device && isRackPlacement(device.placement) ? device.placement.rackId : null;
  const closed = useMemo(
    () => env.config.racks.filter((rack) => rack.roomId === "datacenter" && rack.kind === "four-post" && openRackId !== rack.id && !(level === "equipment" && activeRack === rack.id)),
    [activeRack, env.config.racks, level, openRackId],
  );
  const stamps = useMemo(() => {
    const cabinets: Stamp[] = [];
    const doors: Stamp[] = [];
    const blanks: Stamp[] = [];
    const blueLeds: Stamp[] = [];
    const whiteLeds: Stamp[] = [];
    const bays: Stamp[] = [];
    const occupied = new Map<string, Set<number>>();
    for (const item of env.config.devices) {
      if (!isRackPlacement(item.placement)) continue;
      const units = occupied.get(item.placement.rackId) ?? new Set<number>();
      for (let unit = item.placement.uPosition; unit < item.placement.uPosition + item.placement.uHeight; unit += 1) units.add(unit);
      occupied.set(item.placement.rackId, units);
    }
    for (const rack of closed) {
      const height = rackHeight(rack.units);
      const depth = rackDepth(rack.kind);
      const width = rackWidth();
      cabinets.push({ position: [rack.position[0], height / 2, rack.position[2]], rotationY: rack.rotationY, scale: [width, height, depth] });
      doors.push({ position: front(rack, depth / 2 + 0.01, height / 2), rotationY: rack.rotationY, scale: [width * 0.92, height * 0.9, 0.02] });
      const used = occupied.get(rack.id) ?? new Set<number>();
      for (let unit = 1; unit <= 40; unit += 1) {
        if (used.has(unit)) continue;
        const y = 0.04 + (unit - 1) * U + U / 2;
        blanks.push({ position: front(rack, depth / 2 - 0.02, y), rotationY: rack.rotationY, scale: [width * 0.82, U * 0.82, 0.012] });
      }
    }
    for (const item of env.config.devices) {
      const placement = item.placement;
      if (!isRackPlacement(placement)) continue;
      const rack = closed.find((entry) => entry.id === placement.rackId);
      if (!rack || item.kind === "cable-manager" || item.kind === "patch-panel") continue;
      const depth = rackDepth(rack.kind);
      const y = 0.04 + (placement.uPosition - 1) * U + (placement.uHeight * U) / 2;
      blueLeds.push({ position: front(rack, depth / 2 + 0.02, y, -0.22), rotationY: rack.rotationY, scale: [0.012, 0.012, 0.012] });
      whiteLeds.push({ position: front(rack, depth / 2 + 0.02, y, 0.22), rotationY: rack.rotationY, scale: [0.012, 0.012, 0.012] });
      const drives = item.components.filter((component) => component.kind === "drive").length;
      for (let index = 0; index < Math.min(drives, 4); index += 1) {
        bays.push({ position: front(rack, depth / 2 + 0.015, y, -0.12 + index * 0.07), rotationY: rack.rotationY, scale: [0.05, 0.03, 0.01] });
      }
    }
    const tiles: Stamp[] = [];
    for (const aisle of COLD_AISLES) {
      for (let x = aisle.minX + 0.3; x < aisle.maxX; x += 0.6) {
        for (let z = aisle.minZ + 0.3; z < aisle.maxZ; z += 0.6) {
          tiles.push({ position: [x, 0.028, z], rotationY: 0, scale: [0.56, 0.008, 0.56] });
        }
      }
    }
    return { cabinets, doors, blanks, blueLeds, whiteLeds, bays, tiles };
  }, [closed, env.config.devices]);

  return (
    <group>
      <Field items={stamps.cabinets} max={32} color="#16181c" roughness={0.62} metalness={0.2} />
      <Field items={stamps.doors} max={32} color="#0e1013" roughness={0.7} metalness={0.15} opacity={0.72} />
      <Field items={stamps.blanks} max={700} color="#1c2128" roughness={0.6} metalness={0.25} />
      <Field items={stamps.blueLeds} max={500} color="#60a5fa" emissive="#93c5fd" />
      <Field items={stamps.whiteLeds} max={500} color="#f8fafc" emissive="#e2e8f0" />
      <Field items={stamps.bays} max={900} color="#dbe4ee" roughness={0.35} metalness={0.4} />
      <Field items={stamps.tiles} max={80} color="#d5dbe3" roughness={0.45} metalness={0.15} />
    </group>
  );
}
