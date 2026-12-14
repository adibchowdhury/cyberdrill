"use client";

import { MapControls, RoundedBox, useCursor } from "@react-three/drei";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { CanvasTexture, Color, SRGBColorSpace, type Group, type Mesh, type MeshStandardMaterial, type OrthographicCamera } from "three";
import { AGENTS, agentInfo, type AgentId } from "@/lib/hq/agents";
import type { AgentPr, AgentState, AgentStatus, BacklogItem } from "@/lib/hq/data";

export type Selection =
  | { kind: "agent"; id: AgentId }
  | { kind: "backlog" }
  | { kind: "pr"; number: number }
  | { kind: "report" };

type SceneProps = {
  statuses: Record<AgentId, AgentStatus>;
  prs: AgentPr[];
  backlog: BacklogItem[];
  selection: Selection | null;
  onSelect: (selection: Selection | null) => void;
  onHover: (label: string | null) => void;
  /** True between sunrise and sunset in Chicago: drives the sky and the lighting. */
  daylight: boolean;
};

const HoverContext = createContext<(label: string | null) => void>(() => undefined);

/** A flat text texture drawn on a 2D canvas, so labels live inside the 3D scene. */
function useTextTexture(text: string, color: string, background: string | null, width = 256, height = 96) {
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
    let fontSize = Math.round(height * 0.55);
    context.font = `bold ${fontSize}px system-ui, sans-serif`;
    const fits = width * 0.9;
    const measured = context.measureText(text).width;
    if (measured > fits) {
      fontSize = Math.floor((fontSize * fits) / measured);
      context.font = `bold ${fontSize}px system-ui, sans-serif`;
    }
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(text, width / 2, height / 2 + 2);
    const result = new CanvasTexture(canvas);
    result.colorSpace = SRGBColorSpace;
    return result;
  }, [text, color, background, width, height]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

const STATE_COLOR: Record<AgentState, string> = {
  working: "#60a5fa",
  done: "#22c55e",
  idle: "#a1a1aa",
  failed: "#ef4444",
  missed: "#f59e0b",
  waiting: "#71717a",
};

const FLOOR = { w: 30, d: 22 };
const STEEL = "#3f3f46";
const WOOD = "#8b5e34";
const WALL_HEIGHT = 3.8;
const WALL_THICKNESS = 0.3;
const BACK = -FLOOR.d / 2;
const LEFT = -FLOOR.w / 2;

type WindowSpec = { at: number; width: number };

function stop(event: ThreeEvent<MouseEvent>, run: () => void) {
  event.stopPropagation();
  run();
}

/** Click target: shows a pointer cursor and reports its label to the page while hovered. */
function Clickable({
  children,
  onClick,
  label,
}: {
  children: ReactNode;
  onClick: () => void;
  /** Whether this item is selected. Selected styling is drawn by the caller. */
  active: boolean;
  label: string;
}) {
  const [hovered, setHovered] = useState(false);
  const onHover = useContext(HoverContext);
  useCursor(hovered);
  return (
    <group
      onClick={(event) => stop(event, onClick)}
      onPointerOver={(event) => {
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
    </group>
  );
}

/**
 * A wall built around its window openings, with glass and frames.
 * Local x runs along the wall; the wall is placed and turned by position and rotation.
 */
function WindowWall({
  length,
  windows,
  sill,
  top,
  position,
  rotation = 0,
  color = "#5f5f68",
}: {
  length: number;
  windows: WindowSpec[];
  sill: number;
  top: number;
  position: [number, number, number];
  rotation?: number;
  color?: string;
}) {
  const sorted = [...windows].sort((a, b) => a.at - b.at);
  const piers: { from: number; to: number }[] = [];
  let cursor = -length / 2;
  for (const window of sorted) {
    piers.push({ from: cursor, to: window.at - window.width / 2 });
    cursor = window.at + window.width / 2;
  }
  piers.push({ from: cursor, to: length / 2 });
  const band = top - sill;
  return (
    <group position={position} rotation-y={rotation}>
      <mesh position={[0, sill / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[length, sill, WALL_THICKNESS]} />
        <meshStandardMaterial color={color} roughness={0.9} />
      </mesh>
      <mesh position={[0, top + (WALL_HEIGHT - top) / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[length, WALL_HEIGHT - top, WALL_THICKNESS]} />
        <meshStandardMaterial color={color} roughness={0.9} />
      </mesh>
      {piers
        .filter((pier) => pier.to - pier.from > 0.01)
        .map((pier) => (
          <mesh key={pier.from} position={[(pier.from + pier.to) / 2, sill + band / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[pier.to - pier.from, band, WALL_THICKNESS]} />
            <meshStandardMaterial color={color} roughness={0.9} />
          </mesh>
        ))}
      {sorted.map((window) => (
        <group key={window.at} position={[window.at, sill + band / 2, 0]}>
          <mesh>
            <planeGeometry args={[window.width, band]} />
            <meshPhysicalMaterial color="#cfe8ff" transparent opacity={0.16} roughness={0.05} side={2} depthWrite={false} />
          </mesh>
          {/* frame and mullions */}
          {[-1, 1].map((side) => (
            <mesh key={`v${side}`} position={[(side * window.width) / 2, 0, 0]}>
              <boxGeometry args={[0.08, band, WALL_THICKNESS + 0.04]} />
              <meshStandardMaterial color="#27272a" />
            </mesh>
          ))}
          {[-1, 1].map((side) => (
            <mesh key={`h${side}`} position={[0, (side * band) / 2, 0]}>
              <boxGeometry args={[window.width, 0.08, WALL_THICKNESS + 0.04]} />
              <meshStandardMaterial color="#27272a" />
            </mesh>
          ))}
          <mesh>
            <boxGeometry args={[0.05, band, 0.06]} />
            <meshStandardMaterial color="#27272a" />
          </mesh>
          <mesh>
            <boxGeometry args={[window.width, 0.05, 0.06]} />
            <meshStandardMaterial color="#27272a" />
          </mesh>
          {/* sill ledge on the inside */}
          <mesh position={[0, -band / 2 - 0.04, 0.22]} castShadow>
            <boxGeometry args={[window.width + 0.2, 0.06, 0.18]} />
            <meshStandardMaterial color="#a1a1aa" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function SleepMark() {
  const texture = useTextTexture("z Z", "#f4f4f5", null, 140, 100);
  const sprite = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (sprite.current) sprite.current.position.y = 2.35 + Math.sin(clock.elapsedTime * 1.5) * 0.08;
  });
  return (
    <group ref={sprite} position={[0.45, 2.35, 0]}>
      <sprite scale={[0.7, 0.5, 1]}>
        <spriteMaterial map={texture} transparent depthWrite={false} />
      </sprite>
    </group>
  );
}

function prColor(pr: AgentPr) {
  if (pr.ready) return "#22c55e";
  if (pr.reviews.some((review) => review.current && review.verdict === "CHANGES NEEDED")) return "#ef4444";
  return "#f59e0b";
}

function Desk({ position, rotation = 0, width = 2.2 }: { position: [number, number, number]; rotation?: number; width?: number }) {
  return (
    <group position={position} rotation-y={rotation}>
      <mesh position={[0, 0.9, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, 0.08, 1]} />
        <meshStandardMaterial color="#52525b" />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[(side * (width - 0.2)) / 2, 0.45, 0]} castShadow>
          <boxGeometry args={[0.08, 0.9, 0.9]} />
          <meshStandardMaterial color={STEEL} />
        </mesh>
      ))}
    </group>
  );
}

function Monitor({ position, color }: { position: [number, number, number]; color: string }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.35, 0]} castShadow>
        <boxGeometry args={[0.9, 0.55, 0.05]} />
        <meshStandardMaterial color="#09090b" />
      </mesh>
      <mesh position={[0, 0.35, 0.03]}>
        <planeGeometry args={[0.82, 0.47]} />
        <meshBasicMaterial color={color} transparent opacity={0.55} />
      </mesh>
      <mesh position={[0, 0.04, 0]}>
        <boxGeometry args={[0.3, 0.08, 0.2]} />
        <meshStandardMaterial color="#27272a" />
      </mesh>
    </group>
  );
}

/** A small robot worker. Its pose and the beacon above it show the agent's state. */
function Worker({
  color,
  state,
  position,
  facing,
  name,
  active,
  onClick,
}: {
  color: string;
  state: AgentState;
  position: [number, number, number];
  facing: number;
  name: string;
  active: boolean;
  onClick: () => void;
}) {
  const body = useRef<Group>(null);
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  const beacon = useRef<Mesh>(null);
  const beaconMaterial = useRef<MeshStandardMaterial>(null);
  const seed = position[0] * 1.7 + position[2];
  const asleep = state === "missed" || state === "waiting";

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + seed;
    if (body.current) {
      body.current.position.y = state === "working" ? Math.abs(Math.sin(t * 6)) * 0.05 : asleep ? -0.08 : Math.sin(t * 1.5) * 0.015;
      body.current.rotation.x = asleep ? 0.35 : 0;
    }
    const swing = state === "working" ? Math.sin(t * 14) * 0.6 : state === "done" ? Math.sin(t * 2) * 0.1 - 0.15 : 0;
    if (left.current) left.current.rotation.x = -0.9 + swing;
    if (right.current) right.current.rotation.x = -0.9 - swing;
    if (asleep && left.current && right.current) {
      left.current.rotation.x = 0.1;
      right.current.rotation.x = 0.1;
    }
    if (beacon.current) {
      beacon.current.rotation.y += 0.04;
      const pulse = state === "failed" ? (Math.sin(t * 8) > 0 ? 1 : 0.2) : state === "working" ? 0.6 + Math.sin(t * 4) * 0.4 : 0.6;
      if (beaconMaterial.current) beaconMaterial.current.emissiveIntensity = pulse;
    }
  });

  const stateColor = STATE_COLOR[state];
  return (
    <Clickable onClick={onClick} active={active} label={name}>
      <group position={position} rotation-y={facing}>
        {active ? (
          <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 0]}>
            <ringGeometry args={[0.55, 0.7, 32]} />
            <meshBasicMaterial color={color} />
          </mesh>
        ) : null}
        <group ref={body}>
          {/* legs */}
          {[-0.14, 0.14].map((x) => (
            <mesh key={x} position={[x, 0.3, 0]} castShadow>
              <boxGeometry args={[0.16, 0.6, 0.2]} />
              <meshStandardMaterial color="#3f3f46" />
            </mesh>
          ))}
          {/* torso */}
          <RoundedBox args={[0.6, 0.7, 0.4]} radius={0.08} position={[0, 0.95, 0]} castShadow>
            <meshStandardMaterial color={color} roughness={0.5} />
          </RoundedBox>
          {/* arms */}
          <group ref={left} position={[-0.38, 1.2, 0]}>
            <mesh position={[0, -0.25, 0]} castShadow>
              <boxGeometry args={[0.14, 0.5, 0.14]} />
              <meshStandardMaterial color={color} />
            </mesh>
          </group>
          <group ref={right} position={[0.38, 1.2, 0]}>
            <mesh position={[0, -0.25, 0]} castShadow>
              <boxGeometry args={[0.14, 0.5, 0.14]} />
              <meshStandardMaterial color={color} />
            </mesh>
          </group>
          {/* head and visor */}
          <RoundedBox args={[0.46, 0.38, 0.4]} radius={0.08} position={[0, 1.55, 0]} castShadow>
            <meshStandardMaterial color="#e4e4e7" />
          </RoundedBox>
          <mesh position={[0, 1.57, 0.205]}>
            <planeGeometry args={[0.34, 0.12]} />
            <meshBasicMaterial color={asleep ? "#3f3f46" : color} />
          </mesh>
          {/* status beacon */}
          <mesh ref={beacon} position={[0, 2.0, 0]}>
            <octahedronGeometry args={[0.13]} />
            <meshStandardMaterial ref={beaconMaterial} color={stateColor} emissive={stateColor} emissiveIntensity={0.6} />
          </mesh>
        </group>
        {asleep ? <SleepMark /> : null}
      </group>
    </Clickable>
  );
}

/* ---------- building shell ---------- */

function Outside({ daylight }: { daylight: boolean }) {
  const trees: [number, number][] = [
    [-19, -14], [-11, -15], [-2, -14.5], [7, -15], [16, -14], [-19, -5], [-19.5, 4], [-18.5, 12], [19, 3], [19.5, 12], [-6, 15], [9, 15.5],
  ];
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.03, 0]} receiveShadow>
        <planeGeometry args={[80, 70]} />
        <meshStandardMaterial color={daylight ? "#4d6b40" : "#1b2a1c"} roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[34, 26]} />
        <meshStandardMaterial color={daylight ? "#71717a" : "#27272a"} roughness={1} />
      </mesh>
      {trees.map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0, z]}>
          <mesh position={[0, 0.7, 0]} castShadow>
            <cylinderGeometry args={[0.15, 0.22, 1.4, 6]} />
            <meshStandardMaterial color="#5b3a1e" />
          </mesh>
          <mesh position={[0, 2.1, 0]} castShadow>
            <icosahedronGeometry args={[1.1, 0]} />
            <meshStandardMaterial color={daylight ? "#3f7a46" : "#16311c"} flatShading />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Shell({ onFloorClick, daylight }: { onFloorClick: () => void; daylight: boolean }) {
  return (
    <group>
      {/* polished open-plan floor */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow onClick={(event) => stop(event, onFloorClick)}>
        <planeGeometry args={[FLOOR.w, FLOOR.d]} />
        <meshStandardMaterial color="#5c5853" roughness={0.55} />
      </mesh>
      {/* back and left walls with windows; the front and right are cut away so you can see in */}
      <WindowWall length={FLOOR.w} position={[0, 0, BACK]} windows={[-12, -6, 0, 6, 12].map((at) => ({ at, width: 3.4 }))} sill={1.1} top={3.1} color="#6b6b74" />
      <WindowWall
        length={FLOOR.d}
        position={[LEFT, 0, 0]}
        rotation={Math.PI / 2}
        windows={[-7, -1, 5].map((at) => ({ at, width: 3.4 }))}
        sill={1.1}
        top={3.1}
        color="#62626b"
      />
      {/* a low skirting edge where the cutaway walls would be */}
      <mesh position={[0, 0.06, FLOOR.d / 2]} receiveShadow>
        <boxGeometry args={[FLOOR.w, 0.12, 0.2]} />
        <meshStandardMaterial color="#3f3f46" />
      </mesh>
      <mesh position={[FLOOR.w / 2, 0.06, 0]} receiveShadow>
        <boxGeometry args={[0.2, 0.12, FLOOR.d]} />
        <meshStandardMaterial color="#3f3f46" />
      </mesh>
      <Outside daylight={daylight} />
    </group>
  );
}

/* ---------- office building blocks ---------- */

/** A glass partition with a solid lower panel, running from one floor point to another, with an optional door gap. */
function GlassWall({ from, to, door }: { from: [number, number]; to: [number, number]; door?: { at: number; width: number } }) {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const length = Math.hypot(dx, dz);
  const angle = -Math.atan2(dz, dx);
  const pieces: [number, number][] = door
    ? [
        [0, door.at],
        [door.at + door.width, length],
      ]
    : [[0, length]];
  return (
    <group position={[from[0], 0, from[1]]} rotation-y={angle}>
      {pieces
        .filter(([start, end]) => end - start > 0.05)
        .map(([start, end]) => {
          const mid = (start + end) / 2;
          const size = end - start;
          return (
            <group key={start}>
              <mesh position={[mid, 0.45, 0]} castShadow receiveShadow>
                <boxGeometry args={[size, 0.9, 0.1]} />
                <meshStandardMaterial color="#e4e4e7" roughness={0.6} />
              </mesh>
              <mesh position={[mid, 1.7, 0]}>
                <boxGeometry args={[size, 1.6, 0.03]} />
                <meshPhysicalMaterial color="#bfdbfe" transparent opacity={0.18} roughness={0.05} depthWrite={false} />
              </mesh>
              <mesh position={[mid, 2.53, 0]} castShadow>
                <boxGeometry args={[size, 0.06, 0.1]} />
                <meshStandardMaterial color="#27272a" />
              </mesh>
              {[start, end].map((x) => (
                <mesh key={x} position={[x, 1.27, 0]} castShadow>
                  <boxGeometry args={[0.07, 2.54, 0.1]} />
                  <meshStandardMaterial color="#27272a" />
                </mesh>
              ))}
            </group>
          );
        })}
    </group>
  );
}

function Plant({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.25, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.18, 0.5, 10]} />
        <meshStandardMaterial color="#e7e5e4" />
      </mesh>
      {[0, 1, 2, 3, 4].map((leaf) => (
        <mesh key={leaf} position={[Math.cos(leaf * 1.3) * 0.15, 0.75 + leaf * 0.08, Math.sin(leaf * 1.3) * 0.15]} rotation={[0.4, leaf * 1.3, 0.3]} castShadow>
          <coneGeometry args={[0.16, 0.7, 5]} />
          <meshStandardMaterial color={leaf % 2 ? "#3f8f4f" : "#2f7a40"} flatShading />
        </mesh>
      ))}
    </group>
  );
}

function Chair({ position, rotation = 0, color = "#18181b" }: { position: [number, number, number]; rotation?: number; color?: string }) {
  return (
    <group position={position} rotation-y={rotation}>
      <mesh position={[0, 0.5, 0]} castShadow>
        <boxGeometry args={[0.55, 0.1, 0.55]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0, 0.85, -0.25]} castShadow>
        <boxGeometry args={[0.55, 0.6, 0.08]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 0.5, 6]} />
        <meshStandardMaterial color="#71717a" />
      </mesh>
      <mesh position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.28, 0.28, 0.05, 10]} />
        <meshStandardMaterial color="#3f3f46" />
      </mesh>
    </group>
  );
}

function Sofa({ position, rotation = 0, color }: { position: [number, number, number]; rotation?: number; color: string }) {
  return (
    <group position={position} rotation-y={rotation}>
      <RoundedBox args={[2.2, 0.4, 0.9]} radius={0.08} position={[0, 0.3, 0]} castShadow>
        <meshStandardMaterial color={color} roughness={0.9} />
      </RoundedBox>
      <RoundedBox args={[2.2, 0.6, 0.25]} radius={0.08} position={[0, 0.65, -0.35]} castShadow>
        <meshStandardMaterial color={color} roughness={0.9} />
      </RoundedBox>
      {[-1, 1].map((side) => (
        <RoundedBox key={side} args={[0.22, 0.5, 0.9]} radius={0.06} position={[side * 1.1, 0.5, 0]} castShadow>
          <meshStandardMaterial color={color} roughness={0.9} />
        </RoundedBox>
      ))}
    </group>
  );
}

function Rug({ position, size, color }: { position: [number, number, number]; size: [number, number]; color: string }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[position[0], 0.015, position[2]]} receiveShadow>
      <planeGeometry args={size} />
      <meshStandardMaterial color={color} roughness={1} />
    </mesh>
  );
}

/** A flat screen on a wall or stand; the text is drawn onto it. */
function Screen({
  position,
  rotation = 0,
  size,
  text,
  color,
}: {
  position: [number, number, number];
  rotation?: number;
  size: [number, number];
  text: string;
  color: string;
}) {
  const texture = useTextTexture(text, color, "#0b1220", 512, Math.round((512 * size[1]) / size[0]));
  return (
    <group position={position} rotation-y={rotation}>
      <mesh>
        <boxGeometry args={[size[0] + 0.1, size[1] + 0.1, 0.06]} />
        <meshStandardMaterial color="#09090b" />
      </mesh>
      <mesh position={[0, 0, 0.035]}>
        <planeGeometry args={size} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Nameplate({ position, text, color }: { position: [number, number, number]; text: string; color: string }) {
  const texture = useTextTexture(text, color, "#18181b", 512, 96);
  return (
    <mesh position={position}>
      <planeGeometry args={[3, 0.56]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

/* ---------- agent offices ---------- */

type OfficeSpec = { id: AgentId; x0: number; x1: number; z1: number };

const OFFICES: OfficeSpec[] = [
  { id: "lesson-writer", x0: -15, x1: -9, z1: -5 },
  { id: "technical-reviewer", x0: -9, x1: -3, z1: -5 },
  { id: "qa-reviewer", x0: -3, x1: 3, z1: -5 },
  { id: "security", x0: 3, x1: 9, z1: -5 },
  { id: "manager", x0: 9, x1: 15, z1: -2.5 },
];

function tint(color: string, amount: number) {
  return `#${new Color(color).lerp(new Color("#26262b"), amount).getHexString()}`;
}

function Bookshelf({ position }: { position: [number, number, number] }) {
  const books = useMemo(
    () =>
      Array.from({ length: 30 }, (_, index) => ({
        shelf: index % 3,
        x: -0.8 + (Math.floor(index / 3) % 10) * 0.17,
        h: 0.32 + ((index * 7) % 5) * 0.03,
        color: ["#2563eb", "#dc2626", "#16a34a", "#ca8a04", "#9333ea", "#0891b2"][index % 6],
      })),
    [],
  );
  return (
    <group position={position}>
      <mesh position={[0, 1, 0]} castShadow>
        <boxGeometry args={[1.9, 2, 0.4]} />
        <meshStandardMaterial color={WOOD} />
      </mesh>
      {books.map((book, index) => (
        <mesh key={index} position={[book.x, 0.35 + book.shelf * 0.6 + book.h / 2, 0.12]} castShadow>
          <boxGeometry args={[0.13, book.h, 0.3]} />
          <meshStandardMaterial color={book.color} />
        </mesh>
      ))}
    </group>
  );
}

function OfficeProps({ id, cx }: { id: AgentId; cx: number }) {
  if (id === "lesson-writer") {
    return (
      <group>
        <Bookshelf position={[cx - 1.6, 0, BACK + 0.45]} />
        {[0, 1, 2].map((stack) => (
          <mesh key={stack} position={[cx + 0.7, 0.94 + stack * 0.04, -7.9]} castShadow>
            <boxGeometry args={[0.45, 0.04 + stack * 0.06, 0.6]} />
            <meshStandardMaterial color="#f4f4f5" />
          </mesh>
        ))}
        <Plant position={[cx + 2.3, 0, BACK + 0.6]} />
      </group>
    );
  }
  if (id === "technical-reviewer") {
    return (
      <group>
        {[0, 1].map((cabinet) => (
          <mesh key={cabinet} position={[cx - 2 + cabinet * 0.8, 0.65, BACK + 0.45]} castShadow>
            <boxGeometry args={[0.7, 1.3, 0.6]} />
            <meshStandardMaterial color="#a1a1aa" metalness={0.3} roughness={0.5} />
          </mesh>
        ))}
        {/* magnifying glass on the desk */}
        <group position={[cx + 0.7, 0.96, -7.9]} rotation-x={-Math.PI / 2}>
          <mesh>
            <torusGeometry args={[0.14, 0.025, 8, 20]} />
            <meshStandardMaterial color="#27272a" />
          </mesh>
          <mesh position={[0.2, -0.2, 0]} rotation-z={Math.PI / 4}>
            <boxGeometry args={[0.05, 0.28, 0.04]} />
            <meshStandardMaterial color={WOOD} />
          </mesh>
        </group>
        <Plant position={[cx + 2.3, 0, BACK + 0.6]} scale={1.2} />
      </group>
    );
  }
  if (id === "qa-reviewer") {
    return (
      <group>
        <Screen position={[cx, 1.7, BACK + 0.2]} size={[2.6, 1.2]} text="CHECKS ✓" color="#4ade80" />
        <Plant position={[cx - 2.3, 0, BACK + 0.6]} />
        <Plant position={[cx + 2.3, 0, BACK + 0.6]} scale={0.8} />
      </group>
    );
  }
  if (id === "security") {
    return (
      <group>
        {/* camera wall */}
        {[0, 1, 2].flatMap((col) =>
          [0, 1].map((row) => (
            <group key={`${col}${row}`} position={[cx - 1.4 + col * 0.95, 1.35 + row * 0.62, BACK + 0.2]}>
              <mesh>
                <boxGeometry args={[0.88, 0.55, 0.05]} />
                <meshStandardMaterial color="#09090b" />
              </mesh>
              <mesh position={[0, 0, 0.03]}>
                <planeGeometry args={[0.8, 0.47]} />
                <meshBasicMaterial color={(col + row) % 2 ? "#1e3a5f" : "#14532d"} toneMapped={false} />
              </mesh>
            </group>
          )),
        )}
        {/* server rack with status lights */}
        <group position={[cx + 2.2, 0, BACK + 0.5]}>
          <mesh position={[0, 1, 0]} castShadow>
            <boxGeometry args={[0.7, 2, 0.7]} />
            <meshStandardMaterial color="#18181b" />
          </mesh>
          {[0, 1, 2, 3, 4, 5].map((light) => (
            <mesh key={light} position={[0.2, 0.4 + light * 0.28, 0.36]}>
              <boxGeometry args={[0.06, 0.04, 0.02]} />
              <meshBasicMaterial color={light % 3 ? "#22c55e" : "#f59e0b"} toneMapped={false} />
            </mesh>
          ))}
        </group>
      </group>
    );
  }
  return null;
}

function ManagerExtras({ selection, onSelect }: { selection: Selection | null; onSelect: SceneProps["onSelect"] }) {
  const active = selection?.kind === "report";
  return (
    <group>
      <Rug position={[12.6, 0, -5]} size={[4.2, 3]} color="#78350f" />
      <Sofa position={[14.1, 0, -5]} rotation={-Math.PI / 2} color="#57534e" />
      <mesh position={[12.7, 0.25, -5]} castShadow>
        <cylinderGeometry args={[0.5, 0.5, 0.06, 16]} />
        <meshStandardMaterial color={WOOD} />
      </mesh>
      <mesh position={[12.7, 0.12, -5]}>
        <cylinderGeometry args={[0.05, 0.05, 0.24, 6]} />
        <meshStandardMaterial color="#27272a" />
      </mesh>
      <Plant position={[14.4, 0, BACK + 0.6]} scale={1.3} />
      <Plant position={[14.4, 0, -3.1]} />
      <Clickable onClick={() => onSelect({ kind: "report" })} active={active} label="Daily report">
        <Screen position={[9.12, 1.7, -6.8]} rotation={Math.PI / 2} size={[2.4, 1.3]} text="DAILY REPORT" color={active ? "#fde68a" : "#fbbf24"} />
      </Clickable>
    </group>
  );
}

function Office({
  spec,
  previousZ1,
  selected,
  onSelect,
}: {
  spec: OfficeSpec;
  previousZ1: number | null;
  selected: boolean;
  onSelect: () => void;
}) {
  const info = agentInfo(spec.id);
  const cx = (spec.x0 + spec.x1) / 2;
  const width = spec.x1 - spec.x0;
  const depth = spec.z1 - BACK;
  const carpet = useMemo(() => tint(info.color, selected ? 0.55 : 0.78), [info.color, selected]);
  const isManager = spec.id === "manager";
  return (
    <group>
      <Clickable onClick={onSelect} active={selected} label={`${info.name}'s office`}>
        <mesh rotation-x={-Math.PI / 2} position={[cx, 0.012, (BACK + spec.z1) / 2]} receiveShadow>
          <planeGeometry args={[width - 0.1, depth - 0.1]} />
          <meshStandardMaterial color={carpet} roughness={1} />
        </mesh>
      </Clickable>
      {/* front glass wall with a door near its right end, and the partition on its left */}
      <GlassWall from={[spec.x0, spec.z1]} to={[spec.x1, spec.z1]} door={{ at: width - 1.7, width: 1.2 }} />
      {spec.x0 > LEFT ? <GlassWall from={[spec.x0, BACK]} to={[spec.x0, Math.max(spec.z1, previousZ1 ?? spec.z1)]} /> : null}
      <Nameplate position={[cx - 1.1, 2.3, spec.z1 + 0.07]} text={info.name.toUpperCase()} color={info.color} />
      {/* desk, monitor, lamp and chair */}
      <Desk position={[cx, 0, isManager ? -8.4 : -7.9]} width={isManager ? 2.8 : 2.2} />
      <group position={[cx - 0.35, 0.94, isManager ? -8.55 : -8.05]} rotation-y={Math.PI}>
        <Monitor position={[0, 0, 0]} color={info.color} />
      </group>
      <mesh position={[cx + (isManager ? 1.1 : 0.85), 1.2, isManager ? -8.6 : -8.1]}>
        <sphereGeometry args={[0.1, 10, 10]} />
        <meshStandardMaterial color="#fef3c7" emissive="#fde68a" emissiveIntensity={1.2} toneMapped={false} />
      </mesh>
      <mesh position={[cx + (isManager ? 1.1 : 0.85), 1.05, isManager ? -8.6 : -8.1]}>
        <cylinderGeometry args={[0.02, 0.06, 0.3, 6]} />
        <meshStandardMaterial color="#27272a" />
      </mesh>
      <Chair position={[cx, 0, isManager ? -9.9 : -9.4]} color={tint(info.color, 0.5)} />
      <OfficeProps id={spec.id} cx={cx} />
    </group>
  );
}

/* ---------- shared spaces with live data ---------- */

/** Free-standing board: one sticky note per backlog item, with finished items in the Done column. */
function BacklogBoard({ items, active, onClick }: { items: BacklogItem[]; active: boolean; onClick: () => void }) {
  const header = useTextTexture("BACKLOG", "#18181b", "#fde047", 512, 80);
  const todo = items.filter((item) => !item.done);
  const done = items.filter((item) => item.done);
  const note = (index: number, column: number) => [-2.55 + column * 0.42 + (index % 4) * 0.42, 2.05 - Math.floor(index / 4) * 0.36] as const;
  return (
    <Clickable onClick={onClick} active={active} label={`Backlog board: ${todo.length} to do`}>
      <group position={[-13.4, 0, 1]} rotation-y={Math.PI / 2}>
        {[-2.9, 2.9].map((x) => (
          <mesh key={x} position={[x, 0.9, 0]} castShadow>
            <boxGeometry args={[0.08, 1.8, 0.08]} />
            <meshStandardMaterial color="#3f3f46" />
          </mesh>
        ))}
        <mesh position={[0, 1.55, 0]} castShadow>
          <boxGeometry args={[6, 1.9, 0.08]} />
          <meshStandardMaterial color={active ? "#fef9c3" : "#f5f5f4"} />
        </mesh>
        <mesh position={[0, 2.35, 0.05]}>
          <planeGeometry args={[1.6, 0.25]} />
          <meshBasicMaterial map={header} toneMapped={false} />
        </mesh>
        <mesh position={[1.25, 1.5, 0.05]}>
          <planeGeometry args={[0.03, 1.6]} />
          <meshBasicMaterial color="#a8a29e" />
        </mesh>
        {todo.slice(0, 16).map((item, index) => {
          const [x, y] = note(index, 0);
          return (
            <mesh key={item.text} position={[x, y, 0.06]} rotation-z={((index * 37) % 9) * 0.01 - 0.04}>
              <planeGeometry args={[0.34, 0.3]} />
              <meshStandardMaterial color={["#fde047", "#f9a8d4", "#93c5fd", "#fdba74"][index % 4]} />
            </mesh>
          );
        })}
        {done.slice(0, 8).map((item, index) => {
          const x = 1.55 + (index % 3) * 0.42;
          const y = 2.05 - Math.floor(index / 3) * 0.36;
          return (
            <mesh key={item.text} position={[x, y, 0.06]}>
              <planeGeometry args={[0.34, 0.3]} />
              <meshStandardMaterial color="#86efac" />
            </mesh>
          );
        })}
      </group>
    </Clickable>
  );
}

/** Meeting table in the middle of the floor. Each folder on it is an open agent pull request. */
function ReviewTable({ prs, selection, onSelect }: { prs: AgentPr[]; selection: Selection | null; onSelect: SceneProps["onSelect"] }) {
  return (
    <group position={[-3, 0, 2]}>
      <RoundedBox args={[6, 0.1, 2]} radius={0.04} position={[0, 0.78, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#d6d3d1" roughness={0.4} />
      </RoundedBox>
      {[-2.6, 2.6].map((x) => (
        <mesh key={x} position={[x, 0.38, 0]} castShadow>
          <boxGeometry args={[0.1, 0.76, 1.6]} />
          <meshStandardMaterial color="#27272a" />
        </mesh>
      ))}
      {[-2, -0.7, 0.6, 1.9].flatMap((x) => [
        <Chair key={`b${x}`} position={[x, 0, -1.4]} color="#3f3f46" />,
        <Chair key={`f${x}`} position={[x, 0, 1.4]} rotation={Math.PI} color="#3f3f46" />,
      ])}
      {prs.map((pr, index) => {
        const active = selection?.kind === "pr" && selection.number === pr.number;
        const x = -2.3 + (index % 6) * 0.9;
        const z = index < 6 ? -0.4 : 0.4;
        return (
          <Clickable key={pr.number} onClick={() => onSelect({ kind: "pr", number: pr.number })} active={active} label={`#${pr.number} ${pr.title}`}>
            <group position={[x, 0.86, z]} rotation-y={((index * 13) % 7) * 0.05 - 0.15}>
              <mesh castShadow>
                <boxGeometry args={[0.6, active ? 0.12 : 0.05, 0.75]} />
                <meshStandardMaterial color={prColor(pr)} emissive={prColor(pr)} emissiveIntensity={active ? 0.5 : 0.15} />
              </mesh>
            </group>
          </Clickable>
        );
      })}
    </group>
  );
}

function Lounge() {
  return (
    <group>
      <Rug position={[7.5, 0, 4]} size={[5.5, 4]} color="#3b3b45" />
      <Sofa position={[7.5, 0, 2.6]} color="#1e3a8a" />
      <Sofa position={[5.4, 0, 4.4]} rotation={Math.PI / 2} color="#1e3a8a" />
      <RoundedBox args={[1.4, 0.08, 0.8]} radius={0.03} position={[7.6, 0.4, 4.3]} castShadow>
        <meshStandardMaterial color={WOOD} />
      </RoundedBox>
      <mesh position={[7.6, 0.2, 4.3]}>
        <boxGeometry args={[1.2, 0.4, 0.6]} />
        <meshStandardMaterial color="#27272a" />
      </mesh>
      {/* coffee bar along the right edge */}
      <group position={[13.3, 0, 4]}>
        <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[1, 1, 4]} />
          <meshStandardMaterial color="#292524" />
        </mesh>
        <mesh position={[0, 1.02, 0]} castShadow>
          <boxGeometry args={[1.1, 0.05, 4.1]} />
          <meshStandardMaterial color="#e7e5e4" />
        </mesh>
        <mesh position={[0, 1.3, -1.2]} castShadow>
          <boxGeometry args={[0.5, 0.5, 0.45]} />
          <meshStandardMaterial color="#52525b" metalness={0.6} roughness={0.3} />
        </mesh>
        {[0.2, 0.6, 1].map((z) => (
          <mesh key={z} position={[0, 1.1, z]} castShadow>
            <cylinderGeometry args={[0.07, 0.06, 0.14, 10]} />
            <meshStandardMaterial color="#fafaf9" />
          </mesh>
        ))}
      </group>
      <Plant position={[10.4, 0, 6.2]} scale={1.3} />
      <Plant position={[-14.2, 0, 9.8]} scale={1.4} />
      <Plant position={[3.6, 0, 9.6]} scale={1.2} />
      <Plant position={[-7.5, 0, 9.6]} />
    </group>
  );
}

/* ---------- camera ---------- */

/** Fits the orthographic zoom to the canvas so the whole floor shows on any screen. */
function FitCamera() {
  const size = useThree((state) => state.size);
  const get = useThree((state) => state.get);
  useEffect(() => {
    const ortho = get().camera as OrthographicCamera;
    ortho.zoom = Math.min(42, Math.max(14, Math.min(size.width / 34, size.height / 20)));
    ortho.updateProjectionMatrix();
  }, [get, size.width, size.height]);
  return null;
}

/** Drag to move around the floor. No rotation; the view stays over the building. */
function PanControls() {
  const controls = useRef<ComponentRef<typeof MapControls>>(null);
  const keepInside = () => {
    const current = controls.current;
    if (!current) return;
    const { target, object } = current;
    const x = Math.min(11, Math.max(-11, target.x));
    const z = Math.min(8, Math.max(-8, target.z));
    const dx = x - target.x;
    const dz = z - target.z;
    if (dx === 0 && dz === 0) return;
    target.x = x;
    target.z = z;
    object.position.x += dx;
    object.position.z += dz;
  };
  return (
    <MapControls
      ref={controls}
      makeDefault
      target={[0, 0, -1]}
      enableRotate={false}
      enableDamping
      dampingFactor={0.12}
      screenSpacePanning={false}
      minZoom={12}
      maxZoom={90}
      onChange={keepInside}
    />
  );
}

/* ---------- scene ---------- */

const WORKER_POSE: Record<AgentId, { position: [number, number, number]; facing: number }> = {
  "lesson-writer": { position: [-12, 0, -8.8], facing: 0 },
  "technical-reviewer": { position: [-6, 0, -8.8], facing: 0 },
  "qa-reviewer": { position: [0, 0, -8.8], facing: 0 },
  security: { position: [6, 0, -8.8], facing: 0 },
  manager: { position: [12, 0, -9.3], facing: 0 },
};

export function OfficeScene({ statuses, prs, backlog, selection, onSelect, onHover, daylight }: SceneProps) {
  return (
    <HoverContext.Provider value={onHover}>
      <FitCamera />
      <color attach="background" args={[daylight ? "#1f2937" : "#0b1020"]} />
      <hemisphereLight args={[daylight ? "#e0f2fe" : "#64748b", "#3f3f46", daylight ? 1.5 : 1.15]} />
      <directionalLight
        position={daylight ? [18, 26, 14] : [-14, 24, 12]}
        intensity={daylight ? 2.2 : 0.45}
        color={daylight ? "#fff7e6" : "#a5b4fc"}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={22}
        shadow-camera-bottom={-22}
        shadow-bias={-0.0005}
      />
      {/* warm lights inside each office and over the open floor */}
      {OFFICES.map((office) => (
        <pointLight
          key={office.id}
          position={[(office.x0 + office.x1) / 2, 2.6, (BACK + office.z1) / 2]}
          intensity={daylight ? 3 : 12}
          distance={8}
          decay={1.6}
          color="#ffedd5"
        />
      ))}
      {[-8, 0, 8].map((x) => (
        <pointLight key={x} position={[x, 3.2, 3]} intensity={daylight ? 4 : 16} distance={13} decay={1.5} color="#fff7ed" />
      ))}
      <group>
        <Shell onFloorClick={() => onSelect(null)} daylight={daylight} />
        {OFFICES.map((office, index) => (
          <Office
            key={office.id}
            spec={office}
            previousZ1={index > 0 ? OFFICES[index - 1].z1 : null}
            selected={selection?.kind === "agent" && selection.id === office.id}
            onSelect={() => onSelect({ kind: "agent", id: office.id })}
          />
        ))}
        <ManagerExtras selection={selection} onSelect={onSelect} />
        <BacklogBoard items={backlog} active={selection?.kind === "backlog"} onClick={() => onSelect({ kind: "backlog" })} />
        <ReviewTable prs={prs} selection={selection} onSelect={onSelect} />
        <Lounge />
        {AGENTS.map((agent) => (
          <Worker
            key={agent.id}
            color={agent.color}
            name={agent.name}
            state={statuses[agent.id].state}
            position={WORKER_POSE[agent.id].position}
            facing={WORKER_POSE[agent.id].facing}
            active={selection?.kind === "agent" && selection.id === agent.id}
            onClick={() => onSelect({ kind: "agent", id: agent.id })}
          />
        ))}
      </group>
      <PanControls />
    </HoverContext.Provider>
  );
}
