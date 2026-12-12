"use client";

import { useEffect, useMemo } from "react";
import { BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, TubeGeometry, Vector3 } from "three";
import { useWorkplace } from "@/components/workplace/context";
import { externalDrops, linkRoute, sameRoomCable } from "@/lib/workplace/placement";
import type { Link } from "@/lib/workplace/types";

function Tube({ points, radius, color, emissiveIntensity, opacity = 1 }: { points: [number, number, number][]; radius: number; color: string; emissiveIntensity: number; opacity?: number }) {
  const geometry = useMemo(() => {
    const curve = new CatmullRomCurve3(points.map((point) => new Vector3(point[0], point[1], point[2])));
    return new TubeGeometry(curve, Math.max(points.length * 3, 6), radius, 5, false);
  }, [points, radius]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} raycast={() => null}>
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={emissiveIntensity} toneMapped={emissiveIntensity < 1.2} roughness={0.45} metalness={0.15} transparent={opacity < 1} opacity={opacity} />
    </mesh>
  );
}

export function Cables() {
  const { env, highlightedLinkId, topology } = useWorkplace();
  const sameRoom = useMemo(() => {
    return env.config.links
      .map((link) => ({ link, points: sameRoomCable(env.config, link) }))
      .filter((item): item is { link: Link; points: [number, number, number][] } => Boolean(item.points && item.points.length > 1));
  }, [env.config]);

  const drops = useMemo(() => externalDrops(env.config), [env.config]);

  const highlightPoints = useMemo(() => {
    const highlighted = env.config.links.find((link) => link.id === highlightedLinkId);
    return highlighted ? linkRoute(env.config, highlighted) : [];
  }, [env.config, highlightedLinkId]);
  const lines = useMemo(() => {
    if (!topology) return null;
    const positions: number[] = [];
    const colors: number[] = [];
    const tint = new Color();
    for (const link of env.config.links) {
      const points = linkRoute(env.config, link);
      tint.set(link.color);
      for (let index = 0; index < points.length - 1; index += 1) {
        const start = points[index];
        const end = points[index + 1];
        if (!start || !end) continue;
        positions.push(start[0], start[1], start[2], end[0], end[1], end[2]);
        colors.push(tint.r, tint.g, tint.b, tint.r, tint.g, tint.b);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
    return geometry;
  }, [env.config, topology]);
  useEffect(() => () => lines?.dispose(), [lines]);

  if (!topology) return null;

  return (
    <group>
      {sameRoom.map(({ link, points }) => (
        <Tube key={link.id} points={points} radius={0.008} color={link.color} emissiveIntensity={0.25} />
      ))}
      {drops.map((drop) => (
        <Tube key={drop.id} points={drop.points} radius={0.007} color={drop.color} emissiveIntensity={0.35} />
      ))}
      {highlightPoints.length > 1 ? <Tube points={highlightPoints} radius={0.016} color="#f8fafc" emissiveIntensity={2} /> : null}
      {lines ? (
        <lineSegments geometry={lines} raycast={() => null}>
          <lineBasicMaterial vertexColors toneMapped={false} />
        </lineSegments>
      ) : null}
    </group>
  );
}
