"use client";

import { useMemo } from "react";
import { BufferGeometry, DoubleSide, Float32BufferAttribute } from "three";
import type { ReactNode, Ref } from "react";
import { Beacon, FloatLabel, Interactive, SlotMarker, Stage } from "@/components/scenes/kit3d";
import type { StageHandle, V3 } from "@/components/scenes/kit3d";
import {
  AisleGlow,
  Art,
  Bookshelf,
  Cabinet,
  CableTray,
  Carpet,
  Chair,
  CoffeeTable,
  DESK_WHITE,
  Desk,
  FloorLamp,
  FrontDesk,
  GlassWall,
  HedgeBed,
  Monitor,
  Nameplate,
  NetworkRack,
  OuterWall,
  Pendant,
  Person,
  Plant,
  Pod,
  Rug,
  ServerRack,
  ShadowOnly,
  Sofa,
  TallPlanter,
  TileFloor,
  Tree,
  WALL_H,
  WALL_T,
  WoodFloor,
  drawShield,
  drawStone,
  tint,
  useCanvasTexture,
  useTextTexture,
  type Outfit,
} from "@/components/scenes/office-kit";
import { OFFICE_SCENE } from "@/lib/sims/cyber/office/scenario";
import type { FindingKind } from "@/lib/sims/cyber/office/types";
import type { Placements } from "@/lib/scenes/types";

/**
 * Northgate Supplies' office: a small version of the Agent HQ office, built from the same kit.
 * The building runs from x = 0 to 14 and z = 0 to 10 (outer wall centre lines). North row, left to
 * right: the HR office, the Finance office and the server cupboard, behind glass. South of them:
 * reception and the lobby inside the west door, then the open-plan desks.
 */
export const OFFICE_SIZE: [number, number] = [14, 10];
const [W, D] = OFFICE_SIZE;
const IN_W = WALL_T / 2;
const IN_N = WALL_T / 2;
const IN_E = W - WALL_T / 2;
/** The glass front of the north row. */
const ROW = 3.8;
/** The west door, the way into the lobby: its centre along the west wall. */
const DOOR_Z = 8.3;

/** The top of each clickable object: where beacons and the learner's finding labels float. */
const TOP: Record<string, V3> = {
  "payroll-cabinet": [1.275, 1.35, 0.5],
  "finance-pc": [6.0, 1.45, 1.55],
  "server-rack": [12.0, 2.0, 0.6],
  "sticky-note": [5.47, 1.2, 1.6],
  visitor: [1.25, 2.0, 7.0],
  "visitor-log": [2.45, 1.2, 6.2],
  router: [4.7, 1.05, 4.25],
  plant: [4.7, 1.9, 9.3],
};

/** HQ dresses its plain figures like this: the shirt colour, darker trousers, the figure's yellow skin. */
const dressed = (shirt: string): Outfit => ({ shirt, trousers: tint(shirt, "#1f2937", 0.6), skin: "#f2c94c" });

const STAFF = {
  dana: dressed("#db2777"),
  lucy: dressed("#4f46e5"),
  finance: dressed("#0e7490"),
  reception: dressed("#0f766e"),
  visitor: { shirt: "#64748b", trousers: "#1f2937", skin: "#f2c94c" },
  pod: [dressed("#2563eb"), dressed("#16a34a"), dressed("#ea580c"), dressed("#7c3aed")],
};

type Props = {
  placements: Placements;
  selected: string | null;
  inspected: string[];
  logged: Record<string, FindingKind>;
  /** Objects a learner may click right now, pointed out with a beacon while still unread. */
  pointAt: { id: string; color: string }[];
  /** Slots the held item can go in. */
  validSlots: string[];
  held: boolean;
  hoverSlot: string | null;
  /** The object or slot a keyboard user has focused. */
  focused: string | null;
  handle: Ref<StageHandle>;
  onObject: (id: string) => void;
  onSlot: (id: string) => void;
  onSlotHover: (id: string | null) => void;
  onHover: (label: string | null) => void;
  onBackground: () => void;
};

const slotAt = (id: string): V3 => {
  const slot = OFFICE_SCENE.slots.find((entry) => entry.id === id)!;
  return [slot.x, slot.y, slot.z];
};

/** A property tag on a string, for the CIA task. */
function PropertyTag({ at, text, color }: { at: V3; text: string; color: string }) {
  const label = useTextTexture(text, "#ffffff", color, 360, 112, "bold 40px system-ui, sans-serif");
  return (
    <group position={at}>
      <mesh position={[0, -0.14, 0]}>
        <cylinderGeometry args={[0.005, 0.005, 0.34, 4]} />
        <meshBasicMaterial color="#e5e7eb" />
      </mesh>
      <sprite position={[0, 0.1, 0]} scale={[1.5, 0.52, 1]}>
        <spriteMaterial map={label} toneMapped={false} depthTest={false} />
      </sprite>
    </group>
  );
}

const TAG_TEXT: Record<string, [string, string]> = {
  "tag-confidentiality": ["CONFIDENTIALITY", "#7c3aed"],
  "tag-integrity": ["INTEGRITY", "#0891b2"],
  "tag-availability": ["AVAILABILITY", "#16a34a"],
};

/** The lobby camera's lens, and the patch of floor it sees: the lobby and the way to the north row's doors. */
const LENS: V3 = [0.45, 2.62, 4.3];
const SEEN: V3[] = [
  [0.5, 0.03, 4.05],
  [9.5, 0.03, 4.05],
  [6.0, 0.03, 9.7],
];

/** What the camera sees: a patch of the floor, and two lines back to the lens. */
function ViewCone() {
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(SEEN.flat(), 3));
    return g;
  }, []);
  const rays = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute([...LENS, ...SEEN[1], ...LENS, ...SEEN[2]], 3));
    return g;
  }, []);
  return (
    <group>
      <mesh geometry={geometry}>
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.18} depthWrite={false} side={DoubleSide} toneMapped={false} />
      </mesh>
      <lineSegments geometry={rays}>
        <lineBasicMaterial color="#38bdf8" transparent opacity={0.6} toneMapped={false} />
      </lineSegments>
    </group>
  );
}

function Led({ position, color = "#22c55e", size = 0.012 }: { position: V3; color?: string; size?: number }) {
  return (
    <mesh position={position}>
      <sphereGeometry args={[size, 8, 8]} />
      <meshBasicMaterial color={color} toneMapped={false} />
    </mesh>
  );
}

/** Each safeguard, drawn where it was placed. */
function Safeguard({ id, slot }: { id: string; slot: string }) {
  const at = slotAt(slot);
  const [x, y, z] = at;
  const mfa = useTextTexture("482 917", "#86efac", "#052e16", 128, 64, "bold 34px monospace");
  const trainingSign = useTextTexture("THINK BEFORE\nYOU LET THEM IN", "#1e3a8a", "#dbeafe", 256, 160, "bold 30px system-ui, sans-serif");
  const sticker = useTextTexture("BACKED UP\nTONIGHT", "#bbf7d0", "#14532d", 160, 90, "bold 26px system-ui, sans-serif");
  switch (id) {
    case "badge-reader":
      return (
        <group position={[IN_W + 0.03, y, z]} rotation-y={Math.PI / 2}>
          <mesh castShadow>
            <boxGeometry args={[0.16, 0.26, 0.05]} />
            <meshStandardMaterial color="#27272a" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.04, 0.027]}>
            <boxGeometry args={[0.11, 0.1, 0.004]} />
            <meshStandardMaterial color="#3b82f6" emissive="#2563eb" emissiveIntensity={0.7} />
          </mesh>
          <Led position={[0, -0.08, 0.03]} size={0.015} />
        </group>
      );
    case "camera":
      return (
        <group position={[IN_W + 0.05, y, z]}>
          <mesh position={[0.04, 0.07, 0]} castShadow>
            <boxGeometry args={[0.12, 0.07, 0.12]} />
            <meshStandardMaterial color="#d4d4d8" metalness={0.5} roughness={0.3} />
          </mesh>
          <group position={[0.18, 0, 0]} rotation-z={-0.35} rotation-y={-0.5}>
            <mesh castShadow rotation-z={Math.PI / 2}>
              <cylinderGeometry args={[0.08, 0.08, 0.24, 18]} />
              <meshStandardMaterial color="#f4f4f5" roughness={0.35} />
            </mesh>
            <mesh position={[0.1, 0, 0]} rotation-z={-Math.PI / 2}>
              <circleGeometry args={[0.06, 18]} />
              <meshStandardMaterial color="#09090b" metalness={0.7} roughness={0.15} />
            </mesh>
            <Led position={[-0.02, 0.09, 0]} color="#ef4444" size={0.018} />
          </group>
        </group>
      );
    case "cabinet-lock":
      return (
        <group position={[x, y, 0.82]}>
          <mesh castShadow>
            <boxGeometry args={[0.12, 0.14, 0.04]} />
            <meshStandardMaterial color="#facc15" metalness={0.8} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0, 0.022]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.025, 0.025, 0.012, 14]} />
            <meshStandardMaterial color="#27272a" />
          </mesh>
          <Led position={[0, 0.1, 0.02]} color="#f97316" />
        </group>
      );
    case "mfa-token":
      return (
        <group position={[5.2, 0.775, 1.95]} rotation-y={0.3}>
          <mesh castShadow>
            <boxGeometry args={[0.12, 0.016, 0.07]} />
            <meshStandardMaterial color="#0f766e" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.009, 0]} rotation-x={-Math.PI / 2}>
            <planeGeometry args={[0.085, 0.042]} />
            <meshBasicMaterial map={mfa} toneMapped={false} />
          </mesh>
        </group>
      );
    case "integrity-check":
      return (
        <group position={[6.85, 0.76, 2.0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.07, 0.08, 0.04, 16]} />
            <meshStandardMaterial color="#27272a" />
          </mesh>
          <mesh position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.05, 0.055, 0.12, 16]} />
            <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1.4} transparent opacity={0.85} toneMapped={false} />
          </mesh>
        </group>
      );
    case "backup-drive":
      return (
        <group position={[12.0, 1.38, 0.962]}>
          <mesh>
            <boxGeometry args={[0.52, 0.14, 0.012]} />
            <meshStandardMaterial color="#14532d" emissive="#16a34a" emissiveIntensity={0.5} />
          </mesh>
          <mesh position={[0, 0, 0.008]}>
            <planeGeometry args={[0.36, 0.1]} />
            <meshBasicMaterial map={sticker} toneMapped={false} />
          </mesh>
          <Led position={[0.22, 0, 0.01]} />
        </group>
      );
    case "ups":
      return (
        <group position={[13.1, 0, 0.75]}>
          <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.45, 0.6, 0.6]} />
            <meshStandardMaterial color="#27272a" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.42, 0.301]}>
            <planeGeometry args={[0.22, 0.09]} />
            <meshBasicMaterial color="#14532d" toneMapped={false} />
          </mesh>
          <Led position={[0.15, 0.45, 0.305]} size={0.016} />
          {/* its cable to the rack */}
          <mesh position={[-0.6, 0.03, 0.2]} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.014, 0.014, 0.9, 6]} />
            <meshStandardMaterial color="#facc15" />
          </mesh>
        </group>
      );
    case "firewall":
      return (
        <group position={[4.7, 0.895, 4.25]}>
          <mesh castShadow>
            <boxGeometry args={[0.38, 0.06, 0.26]} />
            <meshStandardMaterial color="#18181b" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0, 0.131]}>
            <planeGeometry args={[0.32, 0.035]} />
            <meshBasicMaterial color="#b91c1c" toneMapped={false} />
          </mesh>
          {[-1, 0, 1].map((n) => (
            <Led key={n} position={[n * 0.05 + 0.1, 0.0, 0.134]} color="#22c55e" size={0.01} />
          ))}
        </group>
      );
    case "training":
      return (
        <group position={[x, y, ROW + 0.08]}>
          <mesh>
            <planeGeometry args={[0.62, 0.42]} />
            <meshBasicMaterial map={trainingSign} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0, -0.006]}>
            <boxGeometry args={[0.66, 0.46, 0.01]} />
            <meshStandardMaterial color="#1e3a8a" />
          </mesh>
        </group>
      );
    default:
      return <Led position={at} />;
  }
}

function useScreenText(text: string, bg = "#0b3b66", fg = "#bfdbfe") {
  return useTextTexture(text, fg, bg, 256, 144, "bold 24px monospace");
}

/** The building: HQ's outer walls with their window frames, its stone floor, and the roof that only casts shadow. */
function Building() {
  const stone = useCanvasTexture(drawStone, [W / 4, D / 4]);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[W / 2, 0, D / 2]} receiveShadow>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial map={stone} roughness={0.35} />
      </mesh>
      {/* north wall: local x runs west to east */}
      <OuterWall length={W + WALL_T} position={[W / 2, 0, 0]} rotation={0} openings={[3.0, 5.6, 8.9].map((x) => ({ at: x - W / 2, width: 1.6 }))} />
      {/* west wall: local x runs south to north; the front door is in it */}
      <OuterWall
        length={D + WALL_T}
        position={[0, 0, D / 2]}
        rotation={Math.PI / 2}
        openings={[
          { at: D / 2 - 1.2, width: 1.4 },
          { at: D / 2 - 5.3, width: 1.4 },
          { at: D / 2 - DOOR_Z, width: 1.6, door: true },
        ]}
      />
      {/* east wall: local x runs north to south */}
      <OuterWall length={D + WALL_T} position={[W, 0, D / 2]} rotation={-Math.PI / 2} openings={[1.9, 5.5, 8.3].map((z) => ({ at: z - D / 2, width: 1.6 }))} />
      {/* south wall, cut away to the sills for the view: local x runs east to west */}
      <OuterWall length={W + WALL_T} position={[W / 2, 0, D]} rotation={Math.PI} cutaway openings={[2.6, 6.5, 9.5, 12.5].map((x) => ({ at: W / 2 - x, width: 1.8 }))} />
      <ShadowOnly>
        <mesh position={[W / 2, WALL_H + 0.15, D / 2]}>
          <boxGeometry args={[W + 0.6, 0.3, D + 0.6]} />
          <meshStandardMaterial />
        </mesh>
      </ShadowOnly>
    </group>
  );
}

/** Grass, paving, trees behind the building and planting beds along the front, as at HQ in daylight. */
function Grounds() {
  const grass = "#7c9c5b";
  const paving = "#c9c4ba";
  const leaves = "#4f8a45";
  const trees: [number, number, number][] = [
    [-2.5, -4.2, 1.1],
    [3.5, -4.8, 1.2],
    [9.5, -4.2, 1],
    [15.5, -4.6, 1.15],
    [-4.6, 1.5, 1.2],
    [-5, 4.8, 1],
  ];
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[W / 2, -0.04, D / 2]} receiveShadow>
        <planeGeometry args={[90, 70]} />
        <meshStandardMaterial color={grass} roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[W / 2, -0.03, D / 2]} receiveShadow>
        <planeGeometry args={[W + 4, D + 4]} />
        <meshStandardMaterial color={paving} roughness={0.95} />
      </mesh>
      {/* the walk up to the west door */}
      <mesh rotation-x={-Math.PI / 2} position={[-4, -0.02, DOOR_Z]} receiveShadow>
        <planeGeometry args={[8, 2.2]} />
        <meshStandardMaterial color={paving} roughness={0.95} />
      </mesh>
      {[2.3, 7.0, 11.7].map((x) => (
        <HedgeBed key={x} x={x} z={D} paving={paving} leaves={leaves} />
      ))}
      {trees.map(([x, z, scale]) => (
        <Tree key={`${x}${z}`} x={x} z={z} scale={scale} leaves={leaves} />
      ))}
    </group>
  );
}

/** The rooms' glass, floors, nameplates, lights and the furniture nobody clicks. */
function Rooms() {
  const shield = useCanvasTexture(drawShield, [1, 1], 256);
  const hrScreen = useScreenText("HR\nStaff records", "#14532d", "#dcfce7");
  const recScreen = useScreenText("VISITORS\nSign in here", "#3b0764", "#f3e8ff");
  const notices = useTextTexture("STAFF NOTICES", "#422006", null, 256, 48, "bold 26px system-ui, sans-serif");
  const oldLabel = useTextTexture("LAST BACKUP\n41 DAYS AGO", "#7f1d1d", "#fee2e2", 192, 96, "bold 26px system-ui, sans-serif");
  return (
    <group>
      {/* ---- floors ---- */}
      <WoodFloor area={[IN_W, 4.4, IN_N, ROW]} />
      <Carpet area={[4.4, 10.2, IN_N, ROW]} color={tint("#0ea5e9", "#d6d3d1", 0.84)} />
      <TileFloor area={[10.2, IN_E, IN_N, ROW]} />

      {/* ---- the glass front of the north row, and the walls between its rooms ---- */}
      <GlassWall from={[IN_W, ROW]} to={[4.4, ROW]} door={3.05 - IN_W} />
      <GlassWall from={[4.4, ROW]} to={[10.2, ROW]} door={1.0} />
      <GlassWall from={[10.2, ROW]} to={[IN_E, ROW]} door={1.0} />
      <GlassWall from={[4.4, IN_N]} to={[4.4, ROW]} />
      <GlassWall from={[10.2, IN_N]} to={[10.2, ROW]} />
      {/* HQ's nameplates, a size up so they read in the smaller view */}
      {(
        [
          [1.6, "HR office", "#db2777"],
          [7.9, "Finance", "#0ea5e9"],
          [12.55, "Server cupboard", "#38bdf8"],
        ] as const
      ).map(([x, text, color]) => (
        <group key={text} position={[x, 2.8, ROW + 0.05]} scale={1.35}>
          <Nameplate position={[0, 0, 0]} text={text} color={color} />
        </group>
      ))}

      {/* ---- HR office ---- */}
      <Bookshelf position={[IN_W + 0.2, 0, 2.6]} rotation={Math.PI / 2} width={1.2} />
      <Desk position={[2.4, 0, 2.0]} rotation={Math.PI} width={1.6} color={DESK_WHITE} />
      <Monitor position={[2.4, 0.76, 1.85]} screen={hrScreen} />
      <Chair position={[2.4, 0, 2.8]} rotation={Math.PI} color="#57534e" />
      <Person position={[2.4, 0, 2.7]} rotation={Math.PI} pose="type" outfit={STAFF.dana} />
      <Plant position={[3.95, 0, 0.55]} kind="palm" />

      {/* ---- Finance office ---- */}
      <Desk position={[6.0, 0, 1.7]} rotation={Math.PI} width={1.8} color={DESK_WHITE} />
      <Chair position={[6.0, 0, 2.5]} rotation={Math.PI} color="#3f3f46" />
      <Person position={[6.0, 0, 2.4]} rotation={Math.PI} pose="type" outfit={STAFF.lucy} />
      <Desk position={[8.6, 0, 1.7]} rotation={Math.PI} width={1.6} color={DESK_WHITE} />
      <Monitor position={[8.6, 0.76, 1.55]} color="#a7f3d0" />
      <Chair position={[8.6, 0, 2.5]} rotation={Math.PI} color="#3f3f46" />
      <Person position={[8.6, 0, 2.4]} rotation={Math.PI} pose="type" outfit={STAFF.finance} />
      <Art position={[7.3, 1.9, IN_N + 0.03]} size={[1.1, 0.75]} colors={["#38bdf8", "#fde047", "#f472b6"]} />
      <Cabinet position={[9.75, 0, 0.5]} />
      <Plant position={[4.85, 0, 0.55]} kind="tall" />

      {/* ---- server cupboard ---- */}
      <NetworkRack position={[11.1, 0, 0.6]} />
      <CableTray x0={10.8} x1={13.4} z={0.6} />
      <AisleGlow x={12} z={2.1} size={[3.2, 2.2]} />
      {/* the old backup drive on the floor, and a power strip: one feed, no battery */}
      <group position={[12.75, 0, 1.15]}>
        <mesh position={[0, 0.12, 0]} castShadow>
          <boxGeometry args={[0.32, 0.24, 0.24]} />
          <meshStandardMaterial color="#52525b" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.12, 0.123]}>
          <planeGeometry args={[0.26, 0.16]} />
          <meshBasicMaterial map={oldLabel} toneMapped={false} />
        </mesh>
      </group>
      <mesh position={[12.0, 0.03, 1.15]} castShadow>
        <boxGeometry args={[0.5, 0.05, 0.08]} />
        <meshStandardMaterial color="#e5e7eb" />
      </mesh>
      <Plant position={[IN_E - 0.45, 0, ROW - 0.45]} kind="snake" pot="#3f3f46" />

      {/* ---- reception and the lobby ---- */}
      <FrontDesk position={[2.6, 0, 6.2]} rotation={-Math.PI / 2} half={0.9} shield={shield} screen={recScreen} />
      <Person position={[3.45, 0, 6.2]} rotation={-Math.PI / 2} pose="sit" outfit={STAFF.reception} />
      {/* the staff notice board, on the glass by the HR office */}
      <group position={[1.3, 1.5, ROW + 0.04]}>
        <mesh castShadow>
          <boxGeometry args={[1.08, 0.78, 0.03]} />
          <meshStandardMaterial color="#1c1917" />
        </mesh>
        <mesh position={[0, 0, 0.017]}>
          <planeGeometry args={[1.0, 0.7]} />
          <meshStandardMaterial color="#c8a27a" roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.27, 0.019]}>
          <planeGeometry args={[0.9, 0.17]} />
          <meshBasicMaterial map={notices} transparent toneMapped={false} />
        </mesh>
        {[
          [-0.3, -0.05, "#fef9c3"],
          [0.05, -0.1, "#e0f2fe"],
          [0.33, 0.0, "#fce7f3"],
        ].map(([dx, dy, paper]) => (
          <mesh key={dx as number} position={[dx as number, dy as number, 0.02]}>
            <planeGeometry args={[0.22, 0.28]} />
            <meshStandardMaterial color={paper as string} />
          </mesh>
        ))}
      </group>
      <Rug position={[2.6, 0, 8.7]} size={[2.8, 1.8]} color="#3f3f46" />
      <Sofa position={[2.6, 0, 9.3]} rotation={Math.PI} color="#57534e" length={2.0} />
      <CoffeeTable position={[2.6, 0, 8.4]} size={[1.0, 0.55]} />
      <FloorLamp position={[4.0, 0, 9.45]} />
      <Plant position={[0.6, 0, 9.4]} kind="palm" scale={1.05} />
      <Plant position={[0.6, 0, 4.35]} kind="bush" pot="#f4f3f0" />
      {/* the router's cabinet */}
      <Cabinet position={[4.7, 0, 4.25]} height={0.8} />

      {/* ---- the open-plan desks ---- */}
      <Pod x={7.4} z={6.9} half={1.7} rail="#60a5fa" />
      <Pod x={11.6} z={6.9} half={1.7} rail="#34d399" />
      <TallPlanter position={[9.5, 0, 6.9]} />
      <Person position={[6.55, 0, 5.5]} pose="type" outfit={STAFF.pod[0]} />
      <Person position={[8.25, 0, 8.3]} rotation={Math.PI} pose="type" outfit={STAFF.pod[1]} />
      <Person position={[12.45, 0, 5.5]} pose="type" outfit={STAFF.pod[2]} />
      <Person position={[10.75, 0, 8.3]} rotation={Math.PI} pose="type" outfit={STAFF.pod[3]} />
      <Plant position={[IN_E - 0.5, 0, 4.35]} kind="tall" />
      <Plant position={[IN_E - 0.5, 0, D - 0.65]} kind="bush" scale={1.1} />

      {/* ---- ceiling lights ---- */}
      <Pendant position={[2.4, 2.1]} length={2.0} />
      <Pendant position={[7.3, 2.1]} length={2.4} />
      <Pendant position={[7.4, 6.9]} length={2.8} />
      <Pendant position={[11.6, 6.9]} length={2.8} />
    </group>
  );
}

export function OfficeScene3D(props: Props) {
  const { placements, selected, inspected, logged, pointAt, validSlots, held, hoverSlot, focused, handle, onObject, onSlot, onSlotHover, onHover, onBackground } = props;
  const interactive = (id: string, label: string, center: V3, size: V3, children: ReactNode) => (
    <Interactive id={id} label={label} center={center} size={size} selected={selected === id} highlighted={focused === id} onActivate={onObject} onHover={onHover}>
      {children}
    </Interactive>
  );
  const payrollSign = useTextTexture("PAYROLL", "#1f2937", "#fef9c3", 192, 64, "bold 34px system-ui, sans-serif");
  const apScreen = useScreenText("ACCOUNTS PAYABLE\nPay run: Fri\nSign-in: password");
  const noteText = useTextTexture("AP system\nLucy2019!", "#1d4ed8", "#fde047", 128, 96, "bold 22px cursive");
  const keyAt = placements["cabinet-lock"] === "c-cabinet" ? null : ([1.5, 0.95, 0.81] as V3);
  const placed = useMemo(() => Object.entries(placements), [placements]);
  const labelsOn = useMemo(() => Object.entries(logged), [logged]);

  return (
    <Stage size={OFFICE_SIZE} handle={handle} onBackground={onBackground} label="Northgate Supplies office, 3D view. Use the lists below the scene to do the same things with the keyboard.">
      <Grounds />
      <Building />
      <Rooms />

      {/* ---- the things to click ---- */}
      {interactive(
        "payroll-cabinet",
        "Payroll cabinet",
        [1.275, 0.65, 0.5],
        [1.2, 1.35, 0.75],
        <>
          <Cabinet position={[1.0, 0, 0.5]} />
          <Cabinet position={[1.55, 0, 0.5]} />
          <mesh position={[1.275, 1.08, 0.806]}>
            <planeGeometry args={[0.36, 0.12]} />
            <meshBasicMaterial map={payrollSign} toneMapped={false} />
          </mesh>
          {keyAt ? (
            <group position={keyAt}>
              <mesh rotation-x={Math.PI / 2} position={[0, 0, 0.03]}>
                <cylinderGeometry args={[0.008, 0.008, 0.07, 6]} />
                <meshStandardMaterial color="#facc15" metalness={0.8} roughness={0.3} />
              </mesh>
              <mesh position={[0, -0.025, 0.075]}>
                <torusGeometry args={[0.025, 0.008, 6, 14]} />
                <meshStandardMaterial color="#facc15" metalness={0.8} roughness={0.3} />
              </mesh>
            </group>
          ) : null}
        </>,
      )}
      {interactive(
        "finance-pc",
        "Accounts Payable PC",
        [6.1, 1.0, 1.5],
        [1.5, 0.6, 0.5],
        <>
          <Monitor position={[5.85, 0.76, 1.5]} screen={apScreen} />
          <mesh position={[6.65, 0.97, 1.45]} castShadow>
            <boxGeometry args={[0.2, 0.42, 0.42]} />
            <meshStandardMaterial color="#18181b" roughness={0.45} />
          </mesh>
          <Led position={[6.65, 1.1, 1.665]} color="#22c55e" size={0.01} />
        </>,
      )}
      {interactive(
        "sticky-note",
        "Yellow note on the Accounts Payable desk",
        [5.47, 1.0, 1.56],
        [0.22, 0.22, 0.12],
        <mesh position={[5.47, 1.0, 1.535]} rotation-z={0.12}>
          <planeGeometry args={[0.15, 0.15]} />
          <meshBasicMaterial map={noteText} toneMapped={false} />
        </mesh>,
      )}
      {interactive("server-rack", "Server rack", [12.0, 0.95, 0.6], [0.75, 1.95, 0.8], <ServerRack position={[12.0, 0, 0.6]} />)}
      {interactive(
        "visitor-log",
        "Visitor book",
        [2.45, 1.13, 6.2],
        [0.42, 0.12, 0.42],
        <group position={[2.45, 1.115, 6.2]} rotation-y={Math.PI / 2 + 0.2}>
          <mesh castShadow>
            <boxGeometry args={[0.34, 0.025, 0.26]} />
            <meshStandardMaterial color="#1e3a8a" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.014, 0]}>
            <boxGeometry args={[0.3, 0.012, 0.22]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.9} />
          </mesh>
        </group>,
      )}
      {interactive(
        "visitor",
        "Visitor in a hi-vis vest",
        [1.25, 0.9, 7.0],
        [0.7, 1.8, 0.7],
        <Person position={[1.25, 0, 7.0]} rotation={Math.PI / 2} outfit={STAFF.visitor}>
          {/* the hi-vis vest */}
          <mesh position={[0, 0.9, 0]} castShadow>
            <boxGeometry args={[0.62, 0.46, 0.5]} />
            <meshStandardMaterial color="#f97316" roughness={0.7} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.15, 0.9, 0.252]}>
              <boxGeometry args={[0.06, 0.46, 0.005]} />
              <meshStandardMaterial color="#e5e7eb" emissive="#e5e7eb" emissiveIntensity={0.4} />
            </mesh>
          ))}
          <mesh position={[0, 0.84, 0.252]}>
            <boxGeometry args={[0.62, 0.05, 0.005]} />
            <meshStandardMaterial color="#e5e7eb" emissive="#e5e7eb" emissiveIntensity={0.4} />
          </mesh>
          {/* his clipboard */}
          <mesh position={[0.22, 0.95, 0.32]} rotation={[-0.4, 0.3, 0]}>
            <boxGeometry args={[0.22, 0.3, 0.015]} />
            <meshStandardMaterial color="#d6d3d1" />
          </mesh>
        </Person>,
      )}
      {interactive(
        "router",
        "Internet router",
        [4.7, 0.95, 4.25],
        [0.55, 0.32, 0.45],
        <>
          <mesh position={[4.7, 0.825, 4.25]} castShadow>
            <boxGeometry args={[0.34, 0.05, 0.22]} />
            <meshStandardMaterial color="#1e293b" roughness={0.4} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[4.7 + side * 0.13, 0.95, 4.2]} rotation-z={side * 0.12}>
              <cylinderGeometry args={[0.008, 0.008, 0.2, 6]} />
              <meshStandardMaterial color="#09090b" />
            </mesh>
          ))}
          {[0, 1, 2, 3].map((n) => (
            <Led key={n} position={[4.6 + n * 0.06, 0.825, 4.363]} color={n === 3 ? "#f59e0b" : "#22c55e"} size={0.009} />
          ))}
        </>,
      )}
      {interactive("plant", "Lobby plant", [4.7, 0.9, 9.3], [0.7, 1.8, 0.7], <Plant position={[4.7, 0, 9.3]} kind="tall" />)}

      {/* ---- what the learner has put in ---- */}
      {placed.map(([item, slot]) => {
        if (item.startsWith("tag-")) {
          const [text, color] = TAG_TEXT[item];
          return <PropertyTag key={item} at={slotAt(slot)} text={text} color={color} />;
        }
        const info = OFFICE_SCENE.slots.find((entry) => entry.id === slot);
        return info && info.accepts.includes("control") ? <Safeguard key={item} id={item} slot={slot} /> : null;
      })}

      {placements.camera === "c-lobby" ? <ViewCone /> : null}

      {/* the learner's own findings, floating over what they logged */}
      {labelsOn.map(([id, kind]) => {
        const top = TOP[id];
        return top ? <FloatLabel key={id} position={[top[0], top[1] + 1.25, top[2]]} text={kind === "threat" ? "THREAT" : "WEAKNESS"} color={kind === "threat" ? "#b91c1c" : "#c2410c"} /> : null;
      })}

      {/* what to click next */}
      {pointAt.map(({ id, color }) => (inspected.includes(id) || !TOP[id] ? null : <Beacon key={id} position={[TOP[id][0], TOP[id][1] + 0.4, TOP[id][2]]} color={color} />))}

      {/* drop targets, shown only while the learner is holding something */}
      {held
        ? OFFICE_SCENE.slots
            .filter((slot) => validSlots.includes(slot.id))
            .map((slot) => <SlotMarker key={slot.id} id={slot.id} position={[slot.x, slot.y, slot.z]} active={hoverSlot === slot.id || focused === slot.id} onChoose={onSlot} onHover={onSlotHover} />)
        : null}
    </Stage>
  );
}
