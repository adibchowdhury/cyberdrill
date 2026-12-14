"use client";

import { OrbitControls, RoundedBox, useCursor } from "@react-three/drei";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CanvasTexture, SRGBColorSpace, type Group, type Mesh, type MeshStandardMaterial, type OrthographicCamera } from "three";
import { AGENTS, type AgentId } from "@/lib/hq/agents";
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
    context.font = `bold ${Math.round(height * 0.55)}px system-ui, sans-serif`;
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

/** Fits the orthographic zoom to the canvas width so the whole floor shows on any screen. */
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
const WOOD = "#a16207";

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

function Building({ onFloorClick }: { onFloorClick: () => void }) {
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow onClick={(event) => stop(event, onFloorClick)}>
        <planeGeometry args={[FLOOR.w, FLOOR.d]} />
        <meshStandardMaterial color="#45454d" roughness={0.95} />
      </mesh>
      {/* painted walkway and safety lines */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.01, 6.2]}>
        <planeGeometry args={[FLOOR.w - 2, 0.12]} />
        <meshBasicMaterial color="#facc15" />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.01, 4.4]}>
        <planeGeometry args={[FLOOR.w - 2, 0.12]} />
        <meshBasicMaterial color="#facc15" />
      </mesh>
      {/* back and left walls (cutaway) */}
      <mesh position={[0, 3, -FLOOR.d / 2]} receiveShadow>
        <boxGeometry args={[FLOOR.w, 6, 0.3]} />
        <meshStandardMaterial color="#55555e" />
      </mesh>
      <mesh position={[-FLOOR.w / 2, 3, 0]} receiveShadow>
        <boxGeometry args={[0.3, 6, FLOOR.d]} />
        <meshStandardMaterial color="#4b4b54" />
      </mesh>
      {/* loading dock roll-up door */}
      <mesh position={[10, 2, -FLOOR.d / 2 + 0.2]}>
        <boxGeometry args={[5, 4, 0.1]} />
        <meshStandardMaterial color="#52525b" metalness={0.4} roughness={0.5} />
      </mesh>
      {[0.4, 0.9, 1.4, 1.9, 2.4, 2.9, 3.4].map((y) => (
        <mesh key={y} position={[10, y, -FLOOR.d / 2 + 0.27]}>
          <boxGeometry args={[5, 0.04, 0.02]} />
          <meshStandardMaterial color="#3f3f46" />
        </mesh>
      ))}
      <DockSign />
    </group>
  );
}

function DockSign() {
  const texture = useTextTexture("DOCK", "#111111", "#facc15");
  return (
    <mesh position={[10, 4.6, -FLOOR.d / 2 + 0.2]}>
      <planeGeometry args={[1.8, 0.68]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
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
      <sprite scale={[1.1, 0.8, 1]}>
        <spriteMaterial map={texture} transparent depthWrite={false} />
      </sprite>
    </group>
  );
}

/** Shelving along the left wall. Each box is one unchecked backlog item. */
function Shelves({ items, active, onClick }: { items: BacklogItem[]; active: boolean; onClick: () => void }) {
  const remaining = items.filter((item) => !item.done).length;
  const slots = useMemo(() => {
    const result: [number, number, number][] = [];
    for (let level = 0; level < 3; level += 1) {
      for (let bay = 0; bay < 8; bay += 1) result.push([-13.4, 0.55 + level * 1.3, -7 + bay * 1.6]);
    }
    return result;
  }, []);
  return (
    <Clickable onClick={onClick} active={active} label={`Backlog: ${remaining} item${remaining === 1 ? "" : "s"} left`}>
      <group>
        {[0, 1, 2, 3].map((level) => (
          <mesh key={level} position={[-13.4, 0.15 + level * 1.3, -1.4]} castShadow receiveShadow>
            <boxGeometry args={[1.4, 0.08, 13.4]} />
            <meshStandardMaterial color={active ? "#f59e0b" : WOOD} />
          </mesh>
        ))}
        {[-8, -4.8, -1.6, 1.6, 4.8].map((z) => (
          <mesh key={z} position={[-13.4, 2.1, z]} castShadow>
            <boxGeometry args={[1.4, 4.2, 0.08]} />
            <meshStandardMaterial color="#ea580c" />
          </mesh>
        ))}
        {slots.slice(0, Math.min(remaining, slots.length)).map((position, index) => (
          <RoundedBox key={index} args={[1, 0.8, 1.2]} radius={0.05} position={position} castShadow>
            <meshStandardMaterial color={index % 3 === 0 ? "#d6a35c" : index % 3 === 1 ? "#c8924a" : "#b98243"} />
          </RoundedBox>
        ))}
      </group>
    </Clickable>
  );
}

function prColor(pr: AgentPr) {
  if (pr.ready) return "#22c55e";
  if (pr.reviews.some((review) => review.current && review.verdict === "CHANGES NEEDED")) return "#ef4444";
  return "#f59e0b";
}

/** Belt from the writer's desk past the review benches to the dock. Each crate is an open agent pull request. */
function Conveyor({ prs, selection, onSelect }: { prs: AgentPr[]; selection: Selection | null; onSelect: SceneProps["onSelect"] }) {
  const rollers = useRef<Group>(null);
  useFrame((_, delta) => {
    rollers.current?.children.forEach((roller) => {
      roller.rotation.z -= delta * 2;
    });
  });
  return (
    <group>
      <mesh position={[1, 0.85, 0.6]} castShadow receiveShadow>
        <boxGeometry args={[14, 0.12, 1.4]} />
        <meshStandardMaterial color="#18181b" roughness={0.8} />
      </mesh>
      {[-5.8, -1, 3, 7.8].map((x) => (
        <mesh key={x} position={[x, 0.4, 0.6]} castShadow>
          <boxGeometry args={[0.15, 0.8, 1.3]} />
          <meshStandardMaterial color={STEEL} />
        </mesh>
      ))}
      <group ref={rollers}>
        {Array.from({ length: 14 }, (_, index) => (
          <mesh key={index} position={[-5.5 + index, 0.78, 0.6]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.07, 0.07, 1.42, 8]} />
            <meshStandardMaterial color="#71717a" metalness={0.6} roughness={0.3} />
          </mesh>
        ))}
      </group>
      {prs.map((pr, index) => {
        const x = pr.ready ? 7 - index * 0.2 : -4.5 + ((index * 2.3) % 10);
        const active = selection?.kind === "pr" && selection.number === pr.number;
        return (
          <Clickable key={pr.number} onClick={() => onSelect({ kind: "pr", number: pr.number })} active={active} label={`#${pr.number} ${pr.title}`}>
            <group position={[x, 1.25, 0.6]}>
              <RoundedBox args={[0.9, 0.7, 0.9]} radius={0.06} castShadow>
                <meshStandardMaterial color={prColor(pr)} emissive={prColor(pr)} emissiveIntensity={active ? 0.5 : 0.15} />
              </RoundedBox>
            </group>
          </Clickable>
        );
      })}
    </group>
  );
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

function Stations({ selection, onSelect }: { selection: Selection | null; onSelect: SceneProps["onSelect"] }) {
  const reportActive = selection?.kind === "report";
  return (
    <group>
      {/* lesson writer: desk with paper stacks, feeding the conveyor */}
      <Desk position={[-7, 0, -0.6]} />
      <Monitor position={[-7.4, 0.94, -0.85]} color="#60a5fa" />
      {[0, 1, 2].map((stack) => (
        <mesh key={stack} position={[-6.3, 0.94 + stack * 0.05, -0.5]} castShadow>
          <boxGeometry args={[0.5, 0.05 + stack * 0.08, 0.65]} />
          <meshStandardMaterial color="#e4e4e7" />
        </mesh>
      ))}

      {/* review benches beside the belt */}
      <Desk position={[-1.5, 0, 1.9]} width={2} />
      <Monitor position={[-1.5, 0.94, 2.1]} color="#c084fc" />
      <Desk position={[3.5, 0, 1.9]} width={2} />
      <Monitor position={[3.5, 0.94, 2.1]} color="#4ade80" />

      {/* security booth by the dock */}
      <group position={[9, 0, -5.2]}>
        <mesh position={[0, 1.4, 0]} castShadow>
          <boxGeometry args={[2.6, 2.8, 0.1]} />
          <meshStandardMaterial color="#7f1d1d" transparent opacity={0.35} />
        </mesh>
        <mesh position={[0, 2.85, -0.6]} castShadow>
          <boxGeometry args={[2.8, 0.1, 1.4]} />
          <meshStandardMaterial color="#3f3f46" />
        </mesh>
        <mesh position={[-1.3, 1.4, -0.6]}>
          <boxGeometry args={[0.1, 2.8, 1.2]} />
          <meshStandardMaterial color="#3f3f46" />
        </mesh>
        <mesh position={[1.3, 1.4, -0.6]}>
          <boxGeometry args={[0.1, 2.8, 1.2]} />
          <meshStandardMaterial color="#3f3f46" />
        </mesh>
      </group>
      {/* boom gate across the dock lane */}
      <mesh position={[11.2, 1, -4.6]} castShadow>
        <boxGeometry args={[3, 0.12, 0.12]} />
        <meshStandardMaterial color="#ef4444" />
      </mesh>

      {/* manager's raised office at the back */}
      <Clickable onClick={() => onSelect({ kind: "report" })} active={reportActive} label="Daily report">
        <group position={[0, 0, -8]}>
          <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
            <boxGeometry args={[6, 1.5, 3.6]} />
            <meshStandardMaterial color={reportActive ? "#78350f" : "#3f3f46"} />
          </mesh>
          <mesh position={[0, 2.3, 1.75]}>
            <boxGeometry args={[6, 1.6, 0.06]} />
            <meshStandardMaterial color="#93c5fd" transparent opacity={0.18} />
          </mesh>
          <mesh position={[0, 3.1, 1.75]}>
            <boxGeometry args={[6, 0.08, 0.1]} />
            <meshStandardMaterial color={STEEL} />
          </mesh>
          <Desk position={[0, 1.5, -0.6]} width={2.4} />
          <Monitor position={[0.5, 2.44, -0.8]} color="#fbbf24" />
          <mesh position={[-0.6, 2.47, -0.5]} rotation-y={0.3} castShadow>
            <boxGeometry args={[0.45, 0.04, 0.6]} />
            <meshStandardMaterial color="#fef3c7" emissive="#fbbf24" emissiveIntensity={0.25} />
          </mesh>
          {/* stairs */}
          {[0, 1, 2, 3, 4].map((step) => (
            <mesh key={step} position={[3.5, 0.15 + step * 0.3, 1.2 - step * 0.5]} castShadow>
              <boxGeometry args={[1, 0.3, 0.5]} />
              <meshStandardMaterial color={STEEL} />
            </mesh>
          ))}
        </group>
      </Clickable>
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

const WORKER_POSE: Record<AgentId, { position: [number, number, number]; facing: number }> = {
  "lesson-writer": { position: [-7.2, 0, -1.6], facing: 0 },
  "technical-reviewer": { position: [-1.5, 0, 2.9], facing: Math.PI },
  security: { position: [9, 0, -5.9], facing: 0.4 },
  "qa-reviewer": { position: [3.5, 0, 2.9], facing: Math.PI },
  manager: { position: [-0.4, 1.5, -9], facing: 0 },
};

export function WarehouseScene({ statuses, prs, backlog, selection, onSelect, onHover }: SceneProps) {
  return (
    <HoverContext.Provider value={onHover}>
      <FitCamera />
      <color attach="background" args={["#18181b"]} />
      <hemisphereLight args={["#e0e7ff", "#3f3f46", 1.6]} />
      <directionalLight
        position={[12, 20, 10]}
        intensity={1.6}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
      />
      {[-8, 0, 8].map((x) => (
        <pointLight key={x} position={[x, 5.5, -1]} intensity={8} distance={12} color="#fff7ed" />
      ))}
      <group>
        <Building onFloorClick={() => onSelect(null)} />
        <Shelves items={backlog} active={selection?.kind === "backlog"} onClick={() => onSelect({ kind: "backlog" })} />
        <Conveyor prs={prs} selection={selection} onSelect={onSelect} />
        <Stations selection={selection} onSelect={onSelect} />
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
      <OrbitControls
        makeDefault
        target={[0, 0.5, -1]}
        enableDamping
        minZoom={18}
        maxZoom={80}
        minPolarAngle={0.35}
        maxPolarAngle={1.25}
        minAzimuthAngle={-0.2}
        maxAzimuthAngle={1.75}
        screenSpacePanning
      />
    </HoverContext.Provider>
  );
}
