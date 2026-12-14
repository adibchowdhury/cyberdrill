"use client";

import { Html, Line, useCursor } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { AdditiveBlending, CanvasTexture, InstancedMesh, Matrix4, Object3D, Quaternion, SRGBColorSpace, Vector3 } from "three";
import { useWorkplace } from "@/components/workplace/context";
import { usePress } from "@/components/workplace/press";
import { pointAlong } from "@/lib/workplace/routes";
import { FLOW_COLOR, FLOW_TYPES, flowCaption, flowRoute, flowSpeed, packetScale, trafficFlows, type Flow, type FlowType } from "@/lib/workplace/traffic";

const packetDummy = new Object3D();
const haloDummy = new Object3D();
const HALO = 0.54;

function haloTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  if (!context) return null;
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.35, "rgba(255,255,255,0.45)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function RouteLine({ flow, points, opacity, onHover, onSelect }: { flow: Flow; points: [number, number, number][]; opacity: number; onHover: (flow: Flow | null) => void; onSelect: (id: string) => void }) {
  const press = usePress(() => onSelect(flow.id));
  return (
    <group>
      <Line
        points={points}
        color="#0b0d12"
        lineWidth={5}
        transparent
        opacity={0.5}
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
        renderOrder={40}
        onPointerDown={press.onPointerDown}
        onPointerUp={press.onPointerUp}
        onPointerOver={(event) => {
          event.stopPropagation();
          onHover(flow);
        }}
        onPointerOut={() => onHover(null)}
      />
      <Line points={points} color={FLOW_COLOR[flow.type]} lineWidth={3} transparent opacity={opacity} depthTest={false} depthWrite={false} toneMapped={false} renderOrder={41} raycast={() => null} />
    </group>
  );
}

function Packets({ items, color, motion }: { items: { points: [number, number, number][]; length: number; type: FlowType; phase: number }[]; color: string; motion: boolean }) {
  const { suspended } = useWorkplace();
  const body = useRef<InstancedMesh>(null);
  const halo = useRef<InstancedMesh>(null);
  const map = useMemo(() => haloTexture(), []);
  useEffect(() => () => map?.dispose(), [map]);
  useFrame(({ clock, camera }) => {
    const spheres = body.current;
    const glows = halo.current;
    if (suspended || !spheres || !glows || !motion) return;
    items.forEach((item, index) => {
      const point = pointAlong(item.points, clock.elapsedTime * flowSpeed(item.type) + item.phase * item.length);
      const scale = packetScale(item.type);
      packetDummy.position.set(point[0], point[1], point[2]);
      packetDummy.quaternion.identity();
      packetDummy.scale.setScalar(scale);
      packetDummy.updateMatrix();
      spheres.setMatrixAt(index, packetDummy.matrix);
      haloDummy.position.copy(packetDummy.position);
      haloDummy.quaternion.copy(camera.quaternion);
      haloDummy.scale.setScalar(HALO * scale);
      haloDummy.updateMatrix();
      glows.setMatrixAt(index, haloDummy.matrix);
    });
    spheres.instanceMatrix.needsUpdate = true;
    glows.instanceMatrix.needsUpdate = true;
  });
  if (items.length === 0) return null;
  return (
    <group>
      <instancedMesh ref={halo} args={[undefined, undefined, items.length]} frustumCulled={false} renderOrder={49} raycast={() => null}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={map ?? undefined} color={color} transparent opacity={0.4} blending={AdditiveBlending} depthTest={false} depthWrite={false} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={body} args={[undefined, undefined, items.length]} frustumCulled={false} renderOrder={50} raycast={() => null}>
        <sphereGeometry args={[0.18, 16, 12]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={3} toneMapped={false} depthTest={false} depthWrite={false} />
      </instancedMesh>
    </group>
  );
}

function Arrows({ items, color }: { items: { points: [number, number, number][] }[]; color: string }) {
  const mesh = useRef<InstancedMesh>(null);
  const marks = useMemo(() => {
    const dummy = new Object3D();
    const direction = new Vector3();
    const quaternion = new Quaternion();
    const up = new Vector3(0, 1, 0);
    const matrices: Matrix4[] = [];
    for (const item of items) {
      for (let index = 1; index < item.points.length; index += 1) {
        const start = item.points[index - 1];
        const end = item.points[index];
        if (!start || !end) continue;
        const span = Math.hypot(end[0] - start[0], end[1] - start[1], end[2] - start[2]);
        direction.set(end[0] - start[0], end[1] - start[1], end[2] - start[2]);
        if (direction.lengthSq() > 0) {
          direction.normalize();
          quaternion.setFromUnitVectors(up, direction);
        }
        const steps = Math.max(1, Math.floor(span / 1.8));
        for (let step = 1; step <= steps; step += 1) {
          const t = step / (steps + 1);
          dummy.position.set(start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t, start[2] + (end[2] - start[2]) * t);
          dummy.quaternion.copy(quaternion);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          matrices.push(dummy.matrix.clone());
        }
      }
    }
    return matrices;
  }, [items]);
  useEffect(() => {
    const current = mesh.current;
    if (!current) return;
    marks.forEach((matrix, index) => current.setMatrixAt(index, matrix));
    current.count = marks.length;
    current.instanceMatrix.needsUpdate = true;
  }, [marks]);
  if (marks.length === 0) return null;
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, marks.length]} frustumCulled={false} renderOrder={50} raycast={() => null}>
      <coneGeometry args={[0.09, 0.28, 6]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.2} toneMapped={false} depthTest={false} depthWrite={false} />
    </instancedMesh>
  );
}

export function TrafficView() {
  const { env, network, level, room, device, quality, reduced, selectedFlowId, selectFlow, flowTypes } = useWorkplace();
  const [hovered, setHovered] = useState<Flow | null>(null);
  useCursor(Boolean(hovered));
  const visible = useMemo(() => {
    if (network !== "traffic") return [];
    return trafficFlows(env.config).filter((flow) => {
      if (!flowTypes[flow.type]) return false;
      if (selectedFlowId && flow.id !== selectedFlowId) return false;
      const from = env.devices.get(flow.from);
      const to = flow.to === "internet" ? null : env.devices.get(flow.to);
      if (level === "equipment" && device) return flow.from === device.id || flow.to === device.id;
      if (level === "room" && room) return from?.roomId === room.id || to?.roomId === room.id;
      return true;
    });
  }, [device, env, flowTypes, level, network, room, selectedFlowId]);
  const drawn = useMemo(() => visible.map((flow) => ({ flow, route: flowRoute(env.config, flow) })).filter((item) => item.route.points.length > 1 && item.route.length > 0.2), [env.config, visible]);
  const packets = useMemo(() => {
    const cap = quality === "low" ? 200 : 600;
    const allotted = drawn.map((item) => ({ ...item, count: Math.max(3, Math.round(item.flow.rate * 4)) }));
    let total = allotted.reduce((sum, item) => sum + item.count, 0);
    while (total > cap) {
      const donor = allotted.filter((item) => item.count > 3).sort((a, b) => a.flow.rate - b.flow.rate || a.count - b.count)[0];
      if (donor) {
        donor.count -= 1;
        total -= 1;
        continue;
      }
      const drop = allotted.filter((item) => item.count > 0).sort((a, b) => a.flow.rate - b.flow.rate)[0];
      if (!drop) break;
      total -= drop.count;
      drop.count = 0;
    }
    return FLOW_TYPES.map((type) => ({
      type,
      color: FLOW_COLOR[type],
      items: allotted.flatMap((item) => {
        if (item.flow.type !== type || item.count <= 0) return [];
        return Array.from({ length: item.count }, (_, index) => ({
          points: item.route.points,
          length: item.route.length,
          type,
          phase: index / item.count,
        }));
      }),
    })).filter((group) => group.items.length > 0);
  }, [drawn, quality]);
  const hoveredPoint = hovered ? flowRoute(env.config, hovered).points : [];
  const tip = hoveredPoint[Math.floor(hoveredPoint.length / 2)];
  if (network !== "traffic") return null;
  return (
    <group>
      {drawn.map(({ flow, route }) => (
        <RouteLine key={flow.id} flow={flow} points={route.points} opacity={selectedFlowId === flow.id ? 1 : 0.7} onHover={setHovered} onSelect={selectFlow} />
      ))}
      {reduced
        ? packets.map((group) => <Arrows key={group.type} items={group.items} color={group.color} />)
        : packets.map((group) => <Packets key={group.type} items={group.items} color={group.color} motion />)}
      {hovered && tip ? (
        <Html position={tip} center zIndexRange={[40, 0]} style={{ pointerEvents: "none" }} wrapperClass="pointer-events-none">
          <div className="pointer-events-none max-w-xs rounded-lg border border-line bg-surface px-2.5 py-1 text-center text-[12px] leading-4 font-semibold text-foreground shadow-sm">{flowCaption(hovered, env.devices)}</div>
        </Html>
      ) : null}
    </group>
  );
}
