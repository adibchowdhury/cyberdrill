"use client";

import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode, type RefObject } from "react";
import { CanvasTexture, Color, InstancedMesh, Object3D, SRGBColorSpace, type Group, type Mesh, type MeshStandardMaterial, type Texture } from "three";
import { AGENTS } from "@/lib/hq/agents";
import { ROBOT_LOOP, parkingX, type Point } from "@/lib/hq/life";
import type { World } from "@/components/hq/office-scene";

/** A repeatable pseudo-random sequence, so the scene is the same on every render. */
function seededRandom(seed: number) {
  let state = seed % 2147483647 || 1;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

/* ---------- weather ---------- */

export type WeatherKind = "clear" | "cloudy" | "fog" | "rain" | "storm" | "snow";

/** Current weather in Arlington, from Open-Meteo (free, no account). */
export type Weather = { kind: WeatherKind; cloud: number; intensity: number; temperature: number | null };

export const CLEAR_WEATHER: Weather = { kind: "clear", cloud: 0, intensity: 0, temperature: null };

/** WMO weather code to the kind of weather the office shows. */
export function weatherKind(code: number): WeatherKind {
  if (code >= 95) return "storm";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if (code === 45 || code === 48) return "fog";
  if (code >= 2) return "cloudy";
  return "clear";
}

export async function loadWeather(): Promise<Weather> {
  const url =
    "https://api.open-meteo.com/v1/forecast?latitude=32.7357&longitude=-97.1081&current=weather_code,cloud_cover,precipitation,temperature_2m&temperature_unit=fahrenheit&timezone=America%2FChicago";
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`Weather ${response.status}`);
  const body = (await response.json()) as { current?: { weather_code?: number; cloud_cover?: number; precipitation?: number; temperature_2m?: number } };
  const current = body.current ?? {};
  const kind = weatherKind(current.weather_code ?? 0);
  const wet = kind === "rain" || kind === "storm" || kind === "snow";
  return {
    kind,
    cloud: Math.min(1, Math.max(0, (current.cloud_cover ?? 0) / 100)),
    intensity: wet ? Math.min(1, 0.35 + (current.precipitation ?? 0) / 4) : 0,
    temperature: current.temperature_2m ?? null,
  };
}

/** The sky's colour from the sun's height (radians) and cloud cover: night, dawn and dusk glow, day. */
export function skyColor(altitude: number, cloud: number) {
  const degrees = (altitude * 180) / Math.PI;
  const night = new Color("#0b1020");
  const glow = new Color("#f2a46b");
  const day = new Color("#bcd4e8");
  let color: Color;
  if (degrees < -8) color = night;
  else if (degrees < 0) color = night.clone().lerp(glow, (degrees + 8) / 8);
  else if (degrees < 10) color = glow.clone().lerp(day, degrees / 10);
  else color = day;
  return `#${color.lerp(new Color(degrees > -4 ? "#9aa3ad" : "#151821"), cloud * 0.6).getHexString()}`;
}

/** Rain or snow falling around the building (not through the roof). */
export function Precipitation({ weather }: { weather: Weather }) {
  const snow = weather.kind === "snow";
  const count = Math.round((snow ? 700 : 1400) * Math.max(0.3, weather.intensity));
  const mesh = useRef<InstancedMesh>(null);
  const made = useMemo(() => {
    const random = seededRandom(count + (snow ? 7 : 3));
    const list: { x: number; y: number; z: number; speed: number }[] = [];
    while (list.length < count) {
      const x = -32 + random() * 84;
      const z = -26 + random() * 56;
      if (x > -16 && x < 36 && z > -12 && z < 12) continue;
      list.push({ x, y: random() * 16, z, speed: snow ? 1.2 + random() : 16 + random() * 6 });
    }
    return list;
  }, [count, snow]);
  const drops = useRef(made);
  useEffect(() => {
    drops.current = made;
  }, [made]);
  const dummy = useMemo(() => new Object3D(), []);
  useFrame(({ clock }, delta) => {
    const current = mesh.current;
    if (!current) return;
    drops.current.forEach((drop, index) => {
      drop.y -= drop.speed * delta;
      if (drop.y < 0) drop.y += 16;
      const sway = snow ? Math.sin(clock.elapsedTime + index) * 0.3 : 0;
      dummy.position.set(drop.x + sway, drop.y, drop.z);
      dummy.updateMatrix();
      current.setMatrixAt(index, dummy.matrix);
    });
    current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]} frustumCulled={false}>
      {snow ? <sphereGeometry args={[0.05, 5, 4]} /> : <boxGeometry args={[0.02, 0.45, 0.02]} />}
      <meshBasicMaterial color={snow ? "#ffffff" : "#a5b4c8"} transparent opacity={snow ? 0.9 : 0.5} />
    </instancedMesh>
  );
}

/* ---------- outside ---------- */

const SOUTH = 11;

/** Lamp posts along the far side of the parking lot; they come on at night. */
export function StreetLamps({ night }: { night: number }) {
  const posts = [-8, 6, 20, 34];
  return (
    <group>
      {posts.map((x) => (
        <group key={x} position={[x, 0, SOUTH + 10.4]}>
          <mesh position={[0, 2, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.09, 4, 8]} />
            <meshStandardMaterial color="#3f3f46" metalness={0.6} />
          </mesh>
          <mesh position={[0, 4, -0.35]}>
            <boxGeometry args={[0.25, 0.1, 0.8]} />
            <meshStandardMaterial color="#3f3f46" />
          </mesh>
          <mesh position={[0, 3.93, -0.6]}>
            <boxGeometry args={[0.2, 0.03, 0.35]} />
            <meshBasicMaterial color={night > 0.4 ? "#fff1c1" : "#d4d4d8"} toneMapped={night <= 0.4} />
          </mesh>
          <pointLight position={[0, 3.7, -0.6]} intensity={night > 0.4 ? 9 * night : 0} distance={10} decay={1.6} color="#ffd89b" />
        </group>
      ))}
    </group>
  );
}

/** The road beyond the lot. Now and then a car drives past, lights on after dark. */
export function PassingCar({ night }: { night: number }) {
  const car = useRef<Group>(null);
  const colors = ["#b91c1c", "#1e3a8a", "#e5e7eb", "#0f766e", "#27272a"];
  const body = useRef<MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    const group = car.current;
    if (!group) return;
    const cycle = Math.floor(clock.elapsedTime / 26);
    const phase = (clock.elapsedTime % 26) / 7;
    const eastbound = cycle % 2 === 0;
    group.visible = phase < 1;
    group.position.x = eastbound ? -45 + phase * 110 : 65 - phase * 110;
    group.rotation.y = eastbound ? Math.PI / 2 : -Math.PI / 2;
    body.current?.color.set(colors[cycle % colors.length]);
  });
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[10, -0.02, SOUTH + 14]} receiveShadow>
        <planeGeometry args={[150, 4.2]} />
        <meshStandardMaterial color="#3f3f46" roughness={1} />
      </mesh>
      <group ref={car} position={[0, 0, SOUTH + 14]} visible={false}>
        <RoundedBox args={[1.8, 0.6, 4]} radius={0.15} position={[0, 0.5, 0]} castShadow>
          <meshStandardMaterial ref={body} color="#b91c1c" metalness={0.4} roughness={0.35} />
        </RoundedBox>
        <RoundedBox args={[1.6, 0.5, 2]} radius={0.15} position={[0, 1, -0.2]} castShadow>
          <meshStandardMaterial color="#1f2937" metalness={0.5} roughness={0.2} />
        </RoundedBox>
        {[-0.55, 0.55].map((x) => (
          <mesh key={x} position={[x, 0.55, 2.01]}>
            <planeGeometry args={[0.35, 0.15]} />
            <meshBasicMaterial color={night > 0.4 ? "#fffbe6" : "#e5e7eb"} toneMapped={night <= 0.4} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** Each agent's own car, parked while it is in the building. */
export function ParkedCars({ worldRef }: { worldRef: RefObject<World> }) {
  const cars = useRef<(Group | null)[]>([]);
  useFrame(() => {
    AGENTS.forEach((agent, index) => {
      const car = cars.current[index];
      if (car) car.visible = Boolean(worldRef.current.inBuilding[agent.id]);
    });
  });
  return (
    <group>
      {AGENTS.map((agent, index) => (
        <group
          key={agent.id}
          ref={(group) => {
            cars.current[index] = group;
          }}
          position={[parkingX(agent.id), 0, SOUTH + 6.6]}
          visible={false}
        >
          <RoundedBox args={[1.8, 0.6, 4]} radius={0.15} position={[0, 0.5, 0]} castShadow>
            <meshStandardMaterial color={`#${new Color(agent.color).lerp(new Color("#52525b"), 0.45).getHexString()}`} metalness={0.4} roughness={0.35} />
          </RoundedBox>
          <RoundedBox args={[1.6, 0.5, 2]} radius={0.15} position={[0, 1, -0.2]} castShadow>
            <meshStandardMaterial color="#1f2937" metalness={0.5} roughness={0.2} />
          </RoundedBox>
        </group>
      ))}
    </group>
  );
}

/* ---------- inside ---------- */

function loopLength(points: Point[]) {
  return points.reduce((total, point, index) => {
    const next = points[(index + 1) % points.length];
    return total + Math.hypot(next[0] - point[0], next[1] - point[1]);
  }, 0);
}

/** A robot vacuum doing laps of the corridors at night. */
export function CleaningRobot({ active }: { active: boolean }) {
  const robot = useRef<Group>(null);
  const total = useMemo(() => loopLength(ROBOT_LOOP), []);
  useFrame(({ clock }) => {
    const group = robot.current;
    if (!group) return;
    group.visible = active;
    if (!active) return;
    let left = (clock.elapsedTime * 0.7) % total;
    for (let index = 0; index < ROBOT_LOOP.length; index += 1) {
      const [ax, az] = ROBOT_LOOP[index];
      const [bx, bz] = ROBOT_LOOP[(index + 1) % ROBOT_LOOP.length];
      const length = Math.hypot(bx - ax, bz - az);
      if (left <= length) {
        const t = length ? left / length : 0;
        group.position.set(ax + (bx - ax) * t + 0.5, 0, az + (bz - az) * t + 0.4);
        group.rotation.y = Math.atan2(bx - ax, bz - az);
        break;
      }
      left -= length;
    }
  });
  return (
    <group ref={robot} visible={false}>
      <mesh position={[0, 0.06, 0]} castShadow>
        <cylinderGeometry args={[0.28, 0.28, 0.1, 24]} />
        <meshStandardMaterial color="#e4e4e7" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.115, 0.12]}>
        <sphereGeometry args={[0.035, 8, 6]} />
        <meshBasicMaterial color="#38bdf8" toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Steam curling up from the kitchen's coffee machine. */
export function Steam({ position }: { position: [number, number, number] }) {
  const puffs = useRef<(Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    puffs.current.forEach((puff, index) => {
      if (!puff) return;
      const life = (clock.elapsedTime * 0.45 + index / 6) % 1;
      puff.position.set(Math.sin(life * 6 + index) * 0.06, life * 0.7, 0);
      puff.scale.setScalar(0.4 + life * 1.2);
      (puff.material as MeshStandardMaterial).opacity = 0.35 * (1 - life);
    });
  });
  return (
    <group position={position}>
      {Array.from({ length: 6 }, (_, index) => (
        <mesh
          key={index}
          ref={(mesh) => {
            puffs.current[index] = mesh;
          }}
        >
          <sphereGeometry args={[0.05, 8, 6]} />
          <meshStandardMaterial color="#ffffff" transparent opacity={0.3} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

/** The manager's printer. While the manager writes the daily report, pages come out. */
export function Printer({ position, printing }: { position: [number, number, number]; printing: boolean }) {
  const sheets = useRef<(Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    sheets.current.forEach((sheet, index) => {
      if (!sheet) return;
      if (!printing) {
        sheet.visible = index < 2;
        sheet.position.set(0, 0.13 + index * 0.006, 0.32);
        return;
      }
      const life = (clock.elapsedTime * 0.35 + index / 4) % 1;
      sheet.visible = true;
      sheet.position.set(0, 0.13 + (1 - life) * 0.05, 0.05 + life * 0.3);
    });
  });
  return (
    <group position={position}>
      <RoundedBox args={[0.55, 0.26, 0.45]} radius={0.03} position={[0, 0.13, 0]} castShadow>
        <meshStandardMaterial color="#e4e4e7" roughness={0.5} />
      </RoundedBox>
      <mesh position={[0.18, 0.265, 0.12]}>
        <boxGeometry args={[0.06, 0.01, 0.04]} />
        <meshBasicMaterial color={printing ? "#22c55e" : "#71717a"} toneMapped={false} />
      </mesh>
      {Array.from({ length: 4 }, (_, index) => (
        <mesh
          key={index}
          ref={(mesh) => {
            sheets.current[index] = mesh;
          }}
          rotation-x={-Math.PI / 2}
        >
          <planeGeometry args={[0.3, 0.4]} />
          <meshStandardMaterial color="#fafafa" side={2} />
        </mesh>
      ))}
    </group>
  );
}

/** A burst of confetti over an office when one of its agent's pull requests is merged. */
export function Confetti({ position }: { position: [number, number, number] }) {
  const mesh = useRef<InstancedMesh>(null);
  const count = 140;
  const bits = useMemo(() => {
    const random = seededRandom(Math.round(position[0] * 100 + position[2] * 7) + 99);
    return Array.from({ length: count }, () => ({
      velocity: [(random() - 0.5) * 4, 3 + random() * 3, (random() - 0.5) * 4] as [number, number, number],
      spin: random() * 10,
      color: new Color(["#f43f5e", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7", "#fde047"][Math.floor(random() * 6)]),
    }));
  }, [position]);
  const start = useRef<number | null>(null);
  const dummy = useMemo(() => new Object3D(), []);
  useFrame(({ clock }) => {
    const current = mesh.current;
    if (!current) return;
    if (start.current === null) {
      start.current = clock.elapsedTime;
      bits.forEach((bit, index) => current.setColorAt(index, bit.color));
      if (current.instanceColor) current.instanceColor.needsUpdate = true;
    }
    // Bursts every 12 seconds while the merge is fresh.
    const age = (clock.elapsedTime - start.current) % 12;
    current.visible = age < 6;
    bits.forEach((bit, index) => {
      const [vx, vy, vz] = bit.velocity;
      const y = Math.max(-2.9, vy * age - 4.9 * age * age * 0.35);
      dummy.position.set(vx * age * 0.6, y, vz * age * 0.6);
      dummy.rotation.set(bit.spin * age, bit.spin * age * 0.7, 0);
      dummy.updateMatrix();
      current.setMatrixAt(index, dummy.matrix);
    });
    current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]} position={position} frustumCulled={false}>
      <planeGeometry args={[0.09, 0.05]} />
      <meshBasicMaterial side={2} toneMapped={false} />
    </instancedMesh>
  );
}

/* ---------- code on screens ---------- */

const CodeContext = createContext<Texture | null>(null);

/** One shared scrolling-code texture for every working agent's monitor. */
export function CodeScreens({ children }: { children: ReactNode }) {
  const made = useMemo(() => {
    const random = seededRandom(42);
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 160;
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    const lines = Array.from({ length: 40 }, () => ({
      indent: Math.floor(random() * 4) * 14,
      parts: Array.from({ length: 1 + Math.floor(random() * 4) }, () => ({
        width: 14 + random() * 60,
        color: ["#93c5fd", "#c4b5fd", "#86efac", "#fca5a5", "#e5e7eb", "#fde68a"][Math.floor(random() * 6)],
      })),
    }));
    return { canvas, texture, lines };
  }, []);
  const state = useRef({ ...made, last: 0, offset: 0 });
  useFrame(({ clock }) => {
    const current = state.current;
    if (clock.elapsedTime - current.last < 0.12) return;
    current.last = clock.elapsedTime;
    current.offset = (current.offset + 1) % current.lines.length;
    const context = current.canvas.getContext("2d")!;
    context.fillStyle = "#0b1220";
    context.fillRect(0, 0, 256, 160);
    for (let row = 0; row < 12; row += 1) {
      const line = current.lines[(row + current.offset) % current.lines.length];
      let x = 10 + line.indent;
      for (const part of line.parts) {
        context.fillStyle = part.color;
        context.fillRect(x, 8 + row * 12.5, part.width, 6);
        x += part.width + 8;
      }
    }
    current.texture.needsUpdate = true;
  });
  return <CodeContext.Provider value={made.texture}>{children}</CodeContext.Provider>;
}

export function useCodeTexture() {
  return useContext(CodeContext);
}

/** Small trophies on a desk: one per merged pull request (up to eight). */
export function Trophies({ position, rotation, count }: { position: [number, number, number]; rotation: number; count: number }) {
  const shown = Math.min(8, count);
  if (!shown) return null;
  return (
    <group position={position} rotation-y={rotation}>
      {Array.from({ length: shown }, (_, index) => (
        <group key={index} position={[(index % 4) * 0.11 - 0.16, 0, Math.floor(index / 4) * 0.12]}>
          <mesh position={[0, 0.02, 0]}>
            <boxGeometry args={[0.07, 0.04, 0.07]} />
            <meshStandardMaterial color="#44403c" />
          </mesh>
          <mesh position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.035, 0.015, 0.08, 10]} />
            <meshStandardMaterial color="#eab308" metalness={0.8} roughness={0.25} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

