"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import { ACESFilmicToneMapping, CatmullRomCurve3, MathUtils, PerspectiveCamera, SRGBColorSpace, Vector3 } from "three";
import { Cables } from "@/components/workplace/cables";
import { WorkplaceStageProvider } from "@/components/workplace/context";
import { DeviceMesh, RackMesh } from "@/components/workplace/hardware";
import { DatacenterPopulation } from "@/components/workplace/population";
import { WorkplaceRooms } from "@/components/workplace/rooms";
import { Site } from "@/components/workplace/site";
import { resolveEnvironment } from "@/lib/workplace/environment";
import { BUILDING_CENTER } from "@/lib/workplace/placement";
import type { Rack } from "@/lib/workplace/types";

/** Seconds from the first frame to the camera reaching the server. */
export const FLIGHT_SECONDS = 6.6;
/** The share of the flight after which the target rack's door stands open. */
const OPEN_AT = 0.76;

/** The data center rack the camera flies into: the middle of row A, facing the first cold aisle. */
function pickRack(): Rack | null {
  const env = resolveEnvironment(null);
  const candidates = env.config.racks.filter((rack) => rack.roomId === "datacenter" && rack.kind === "four-post");
  let best: Rack | null = null;
  let bestDistance = Infinity;
  for (const rack of candidates) {
    const distance = Math.hypot(rack.position[0] - 25.15, rack.position[2] - 12.4);
    if (distance < bestDistance) {
      best = rack;
      bestDistance = distance;
    }
  }
  return best;
}

type Key = { at: number; position: [number, number, number]; look: [number, number, number] };

/** Camera keyframes (seconds): outside, in through the entrance, over the office, the data center door, the aisle, the rack. */
function flightKeys(rack: Rack | null): Key[] {
  const rx = rack?.position[0] ?? 25.15;
  const rz = rack?.position[2] ?? 12.4;
  const dx = rack ? Math.sin(rack.rotationY) : -1;
  const dz = rack ? Math.cos(rack.rotationY) : 0;
  const aisle = (out: number, y: number): [number, number, number] => [rx + dx * out, y, rz + dz * out];
  const aisleX = rx + dx * 1.12;
  return [
    { at: 0, position: [-27, 34, 51], look: [17, 0, 11] },
    { at: 1.4, position: [-6, 4.6, 12.2], look: [3, 1.4, 12.2] },
    { at: 2.5, position: [4, 3.4, 13.4], look: [12, 1, 15.5] },
    { at: 3.5, position: [13.5, 2.1, 17.45], look: [21.2, 1.5, 17.3] },
    { at: 4.3, position: [19.6, 1.7, 17.3], look: [22.6, 1.5, 17.1] },
    { at: 5.1, position: [aisleX, 1.6, 15.9], look: [aisleX, 1.3, rz] },
    { at: 5.85, position: aisle(1.12, 1.3), look: [rx, 1.2, rz] },
    { at: FLIGHT_SECONDS, position: aisle(0.5, 1.15), look: [rx, 1.15, rz] },
  ];
}

const smooth = (t: number) => t * t * (3 - 2 * t);

function FlightCamera({ rack, onProgress }: { rack: Rack | null; onProgress: (t: number) => void }) {
  const keys = useMemo(() => {
    const raw = flightKeys(rack);
    const points = raw.map((key) => new Vector3(...key.position));
    const looks = raw.map((key) => new Vector3(...key.look));
    return { times: raw.map((key) => key.at), path: new CatmullRomCurve3(points, false, "centripetal"), looks, count: raw.length };
  }, [rack]);
  const start = useRef<number | null>(null);
  const position = useRef(new Vector3());
  const look = useRef(new Vector3());
  const last = useRef(-1);

  useFrame(({ clock, camera }) => {
    if (start.current === null) start.current = clock.elapsedTime;
    const seconds = Math.min(clock.elapsedTime - start.current, FLIGHT_SECONDS);
    let segment = 0;
    while (segment < keys.count - 2 && seconds > keys.times[segment + 1]) segment += 1;
    const local = MathUtils.clamp((seconds - keys.times[segment]) / (keys.times[segment + 1] - keys.times[segment]), 0, 1);
    const eased = smooth(local);
    keys.path.getPoint((segment + eased) / (keys.count - 1), position.current);
    look.current.lerpVectors(keys.looks[segment], keys.looks[segment + 1], eased);
    camera.position.copy(position.current);
    camera.lookAt(look.current);
    const raw = seconds / FLIGHT_SECONDS;
    if (camera instanceof PerspectiveCamera) {
      const fov = MathUtils.lerp(40, 62, MathUtils.smoothstep(raw, 0.15, 0.4)) + MathUtils.lerp(0, 8, MathUtils.smoothstep(raw, 0.9, 1));
      if (Math.abs(camera.fov - fov) > 0.01) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
    }
    const step = Math.round(raw * 100) / 100;
    if (step !== last.current) {
      last.current = step;
      onProgress(raw);
    }
  });
  return null;
}

export function PathIntroScene({ onProgress, onReady }: { onProgress: (t: number) => void; onReady: () => void }) {
  // Client only (loaded without server rendering), so the window is available here.
  const [quality] = useState<"high" | "low">(() => (window.innerWidth >= 900 && (navigator.hardwareConcurrency ?? 8) > 4 ? "high" : "low"));
  const rack = useMemo(() => pickRack(), []);
  const [open, setOpen] = useState(false);
  const env = resolveEnvironment(null);
  const rooms = env.config.rooms;

  function progress(t: number) {
    if (t >= OPEN_AT && !open) setOpen(true);
    onProgress(t);
  }

  return (
    <Canvas
      shadows={quality === "high"}
      dpr={quality === "high" ? [1, 1.5] : 1}
      camera={{ fov: 40, near: 0.05, far: 400, position: [-27, 34, 51] }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      style={{ pointerEvents: "none" }}
      onCreated={({ gl }) => {
        gl.toneMapping = ACESFilmicToneMapping;
        gl.outputColorSpace = SRGBColorSpace;
        gl.toneMappingExposure = 1.15;
        gl.setClearColor(0x0b0d10, 1);
        requestAnimationFrame(onReady);
      }}
    >
      <WorkplaceStageProvider openRackId={open && rack ? rack.id : null} quality={quality}>
        <fog attach="fog" args={["#0b0d10", 40, 120]} />
        <hemisphereLight args={["#ffffff", "#c9beb2", 0.7]} />
        <ambientLight intensity={0.1} />
        <directionalLight position={[BUILDING_CENTER[0] - 18, 24, BUILDING_CENTER[1] + 10]} intensity={1.5} castShadow={quality === "high"} />
        <directionalLight position={[BUILDING_CENTER[0] - 12, 9, BUILDING_CENTER[1] - 10]} intensity={0.3} color="#b9cbe6" />
        <pointLight position={[24, 2.9, 12.4]} intensity={6} distance={7} color="#dbe7ff" />
        <pointLight position={[20.5, 2.6, 17.3]} intensity={3} distance={5} color="#dbe7ff" />
        <Site />
        <WorkplaceRooms rooms={rooms} onRoom={() => {}} onHover={() => {}} />
        <DatacenterPopulation />
        {env.config.racks.map((item) =>
          item.roomId === "datacenter" && item.kind === "four-post" && !(open && rack && item.id === rack.id) ? null : (
            <RackMesh key={item.id} rack={item} open={Boolean(open && rack && item.id === rack.id)} reduced={false} />
          ),
        )}
        {env.config.devices.map((item) => (
          <DeviceMesh key={item.id} device={item} />
        ))}
        <Cables />
        <FlightCamera rack={rack} onProgress={progress} />
      </WorkplaceStageProvider>
    </Canvas>
  );
}
