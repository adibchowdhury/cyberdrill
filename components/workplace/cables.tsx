"use client";

import { Line } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import { CatmullRomCurve3, Color, TubeGeometry, Vector3 } from "three";
import { useWorkplace } from "@/components/workplace/context";
import { inRackCable } from "@/lib/workplace/placement";
import { linkRoute } from "@/lib/workplace/routes";
import type { Link } from "@/lib/workplace/types";

const MEDIUM = { cat6: "#3b82f6", fiber: "#2dd4bf", power: "#ef4444" };

function Tube({ points, radius, color, emissiveIntensity }: { points: [number, number, number][]; radius: number; color: string; emissiveIntensity: number }) {
  const geometry = useMemo(() => {
    const curve = new CatmullRomCurve3(points.map((point) => new Vector3(point[0], point[1], point[2])));
    return new TubeGeometry(curve, Math.max(points.length * 3, 6), radius, 5, false);
  }, [points, radius]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} raycast={() => null}>
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={emissiveIntensity} toneMapped={emissiveIntensity < 1.2} roughness={0.45} metalness={0.15} />
    </mesh>
  );
}

export function Cables() {
  const { env, highlightedLinkId, network } = useWorkplace();
  const sameRoom = useMemo(() => {
    if (network !== "topology") return [];
    return env.config.links
      .map((link) => ({ link, points: inRackCable(env.config, link) }))
      .filter((item): item is { link: Link; points: [number, number, number][] } => Boolean(item.points && item.points.length > 1));
  }, [env.config, network]);
  const highlightPoints = useMemo(() => {
    if (network === "off") return [];
    const highlighted = env.config.links.find((link) => link.id === highlightedLinkId);
    return highlighted ? linkRoute(env.config, highlighted) : [];
  }, [env.config, highlightedLinkId, network]);
  const routed = useMemo(() => {
    if (network !== "topology") return { points: [] as [number, number, number][], colors: [] as [number, number, number][] };
    const points: [number, number, number][] = [];
    const colors: [number, number, number][] = [];
    const tint = new Color();
    for (const link of env.config.links) {
      if (inRackCable(env.config, link)) continue;
      const path = linkRoute(env.config, link);
      tint.set(MEDIUM[link.medium]);
      const rgb: [number, number, number] = [tint.r, tint.g, tint.b];
      for (let index = 0; index < path.length - 1; index += 1) {
        const start = path[index];
        const end = path[index + 1];
        if (!start || !end) continue;
        points.push(start, end);
        colors.push(rgb, rgb);
      }
    }
    return { points, colors };
  }, [env.config, network]);

  if (network === "off") return null;

  return (
    <group>
      {sameRoom.map(({ link, points }) => (
        <Tube key={link.id} points={points} radius={0.008} color={MEDIUM[link.medium]} emissiveIntensity={0.25} />
      ))}
      {highlightPoints.length > 1 ? (
        <Line points={highlightPoints} color="#f8fafc" lineWidth={4} transparent opacity={1} depthTest={false} depthWrite={false} toneMapped={false} renderOrder={44} raycast={() => null} />
      ) : null}
      {routed.points.length > 1 ? (
        <group>
          <Line points={routed.points} segments color="#0b0d12" lineWidth={5} transparent opacity={0.5} depthTest={false} depthWrite={false} toneMapped={false} renderOrder={40} raycast={() => null} />
          <Line points={routed.points} segments vertexColors={routed.colors} lineWidth={3} transparent opacity={0.85} depthTest={false} depthWrite={false} toneMapped={false} renderOrder={41} raycast={() => null} />
        </group>
      ) : null}
    </group>
  );
}
