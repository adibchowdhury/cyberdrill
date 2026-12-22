"use client";

import { useMemo, useState } from "react";
import { BufferGeometry, DoubleSide, Float32BufferAttribute } from "three";
import type { ThreeEvent } from "@react-three/fiber";
import { useCursor } from "@react-three/drei";
import type { ReactNode, Ref } from "react";
import { FloatLabel, Interactive, Outline } from "@/components/scenes/kit3d";
import type { V3 } from "@/components/scenes/kit3d";
import { Person, useTextTexture, type Outfit } from "@/components/scenes/office-kit";
import { OfficeStage, OnWall } from "@/components/scenes/hacklynx-office/stage";
import type { OfficePin, OfficeReserve, OfficeStageHandle } from "@/components/scenes/hacklynx-office/stage";
import { OBJECTS, OFFICE_SCENE } from "@/lib/sims/cyber/office/scenario";
import type { FindingKind } from "@/lib/sims/cyber/office/types";
import type { Placements } from "@/lib/scenes/types";

/**
 * Northgate Supplies' office: the HackLynx office kit (`components/scenes/hacklynx-office/`), with the
 * project's things in it. The kit is centred at x 7, z 5 here, so the building runs from x 0 to 14 and
 * z 0 to 10. North row, west to east: the HR office (the payroll cabinet), the Finance office (the
 * Accounts Payable PC) and the server room. South of them: reception and the lobby inside the west
 * door, then the open-plan desks. The visitor is the only person in the office.
 */

/** The kit's colours, so added pieces match it. */
const INK = "#25272c";
const STEEL = "#919599";
const CREAM = "#e8e1d4";

/** The visitor is the one person in the office: a task points at them. */
const VISITOR: Outfit = { shirt: "#64748b", trousers: "#1f2937", skin: "#c99a78" };

/** The west door, the way into the lobby: its centre along the west wall. */
const DOOR_Z = 7.5;

const anchor = (id: string): V3 => OBJECTS.find((object) => object.id === id)!.at;
const slotAt = (id: string): V3 => {
  const slot = OFFICE_SCENE.slots.find((entry) => entry.id === id)!;
  return [slot.x, slot.y, slot.z];
};

type Props = {
  placements: Placements;
  selected: string | null;
  inspected: string[];
  logged: Record<string, FindingKind>;
  /** Objects that get a numbered pin right now. */
  pinned: string[];
  /** Slots the held item can go in; they get pins while an item is held. */
  validSlots: string[];
  held: boolean;
  hoverSlot: string | null;
  /** The object or slot a keyboard user has focused. */
  focused: string | null;
  handle: Ref<OfficeStageHandle>;
  /** Room the task card takes over the view. */
  reserve: OfficeReserve;
  onObject: (id: string) => void;
  onSlot: (id: string) => void;
  onSlotHover: (id: string | null) => void;
  onHover: (label: string | null) => void;
  onFocus: (id: string | null) => void;
  onBackground: () => void;
};

/** How far down each tag's string runs: to the top of its asset. */
const TAG_STRING_TO: Record<string, number> = { "tag-cabinet": 1.4, "tag-pc": 1.25, "tag-rack": 2.4 };

/** A property tag on a string, for the CIA task, high enough to clear the asset's pin. */
function PropertyTag({ at, to, text, color }: { at: V3; to: number; text: string; color: string }) {
  const label = useTextTexture(text, "#ffffff", color, 360, 112, "bold 40px system-ui, sans-serif");
  const length = Math.max(0.1, at[1] - to);
  return (
    <group position={at}>
      <mesh position={[0, -length / 2, 0]}>
        <cylinderGeometry args={[0.005, 0.005, length, 4]} />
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
const LENS: V3 = [0.3, 2.5, 4.65];
const SEEN: V3[] = [
  [0.6, 0.03, 4.3],
  [13.2, 0.03, 4.3],
  [5.5, 0.03, 9.8],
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
        <OnWall wall="West">
          <group position={[0.08, y, z]} rotation-y={Math.PI / 2}>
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
        </OnWall>
      );
    case "camera":
      return (
        <OnWall wall="West">
          <group position={[0.1, y, z]}>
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
        </OnWall>
      );
    case "cabinet-lock":
      return (
        <group position={[x, y, 3.78]}>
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
        <group position={[6.55, 0.789, 2.34]} rotation-y={0.3}>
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
        <group position={[8.72, 0.8, 1.8]}>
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
        <group position={[11.47, 1.0, 2.38]}>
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
        <group position={[13.6, 0, 1.5]}>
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
          <mesh position={[-0.38, 0.03, 0.2]} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.014, 0.014, 0.4, 6]} />
            <meshStandardMaterial color="#facc15" />
          </mesh>
        </group>
      );
    case "firewall":
      return (
        <group position={[3.05, 1.077, 6.42]}>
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
        <group position={[x, y, z + 0.035]}>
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

/** The front door, in the west wall's glass, and a mat inside it. Pieces in the kit's ink and steel. */
function FrontDoor() {
  return (
    <>
      <OnWall wall="West">
        <group position={[0.09, 0, DOOR_Z]}>
          {[-0.47, 0.47].map((dz) => (
            <mesh key={dz} position={[0, 1.16, dz]} castShadow>
              <boxGeometry args={[0.12, 2.32, 0.07]} />
              <meshStandardMaterial color={INK} roughness={0.72} />
            </mesh>
          ))}
          <mesh position={[0, 2.32, 0]} castShadow>
            <boxGeometry args={[0.12, 0.08, 1.01]} />
            <meshStandardMaterial color={INK} roughness={0.72} />
          </mesh>
          {/* the leaf: dark glass in a slim frame, a kick plate and a push bar */}
          <mesh position={[0, 1.14, 0]}>
            <boxGeometry args={[0.03, 2.2, 0.87]} />
            <meshStandardMaterial color="#3d5566" metalness={0.3} roughness={0.2} />
          </mesh>
          <mesh position={[0.02, 0.16, 0]}>
            <boxGeometry args={[0.012, 0.26, 0.85]} />
            <meshStandardMaterial color={STEEL} metalness={0.45} roughness={0.34} />
          </mesh>
          <mesh position={[0.07, 1.05, 0]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.017, 0.017, 0.62, 12]} />
            <meshStandardMaterial color={STEEL} metalness={0.45} roughness={0.34} />
          </mesh>
        </group>
      </OnWall>
      <mesh position={[0.55, 0.012, DOOR_Z]} receiveShadow>
        <boxGeometry args={[0.8, 0.02, 1.05]} />
        <meshStandardMaterial color="#3a3734" roughness={0.95} />
      </mesh>
    </>
  );
}

/** The staff notice board, on its own stand by the Finance office glass. */
function NoticeBoard() {
  const title = useTextTexture("STAFF NOTICES", "#422006", null, 256, 48, "bold 26px system-ui, sans-serif");
  const [x, , z] = slotAt("c-board");
  return (
    <group position={[x, 0, z]}>
      {[-0.5, 0.5].map((dx) => (
        <group key={dx}>
          <mesh position={[dx, 0.98, -0.02]} castShadow>
            <cylinderGeometry args={[0.018, 0.018, 1.96, 10]} />
            <meshStandardMaterial color={INK} roughness={0.72} />
          </mesh>
          <mesh position={[dx, 0.02, -0.02]} castShadow>
            <boxGeometry args={[0.06, 0.04, 0.42]} />
            <meshStandardMaterial color={INK} roughness={0.72} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 1.5, 0]} castShadow>
        <boxGeometry args={[1.04, 0.78, 0.04]} />
        <meshStandardMaterial color={INK} roughness={0.72} />
      </mesh>
      <mesh position={[0, 1.5, 0.021]}>
        <planeGeometry args={[0.97, 0.71]} />
        <meshStandardMaterial color="#b98a5c" roughness={0.95} />
      </mesh>
      <mesh position={[0, 1.77, 0.023]}>
        <planeGeometry args={[0.9, 0.17]} />
        <meshBasicMaterial map={title} transparent toneMapped={false} />
      </mesh>
      {(
        [
          [-0.3, 1.45, CREAM],
          [0.05, 1.4, "#e0f2fe"],
          [0.33, 1.5, "#fce7f3"],
        ] as const
      ).map(([dx, dy, paper]) => (
        <mesh key={dx} position={[dx, dy, 0.024]}>
          <planeGeometry args={[0.22, 0.28]} />
          <meshStandardMaterial color={paper} roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

/** Room names on the glass fronts; they hide with the glass. */
function RoomNames() {
  const rooms: [string, string, number][] = [
    ["Front-4.7", "HR office", 1.77],
    ["Front0.55", "Finance", 7.02],
    ["Front5.25", "Server cupboard", 11.72],
  ];
  return (
    <>
      {rooms.map(([wall, text, x]) => (
        <OnWall key={wall} wall={wall}>
          <RoomName text={text} x={x} />
        </OnWall>
      ))}
    </>
  );
}

function RoomName({ text, x }: { text: string; x: number }) {
  const texture = useTextTexture(text, "#f8fafc", "#25272c", 512, 88);
  return (
    <mesh position={[x, 2.45, 4.05]}>
      <planeGeometry args={[2.0, 0.36]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

/** What is wrong in the server room before the fixes: an old backup drive and one power strip. */
function ServerRoomDetails() {
  const oldLabel = useTextTexture("LAST BACKUP\n41 DAYS AGO", "#7f1d1d", "#fee2e2", 192, 96, "bold 26px system-ui, sans-serif");
  return (
    <>
      <group position={[13.55, 0, 2.75]}>
        <mesh position={[0, 0.12, 0]} castShadow>
          <boxGeometry args={[0.32, 0.24, 0.24]} />
          <meshStandardMaterial color="#52525b" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.12, 0.123]}>
          <planeGeometry args={[0.26, 0.16]} />
          <meshBasicMaterial map={oldLabel} toneMapped={false} />
        </mesh>
      </group>
      <mesh position={[12.1, 0.03, 2.5]} castShadow>
        <boxGeometry args={[0.5, 0.05, 0.08]} />
        <meshStandardMaterial color="#e5e7eb" />
      </mesh>
    </>
  );
}

/**
 * Where each drop spot catches a dragged tag or safeguard: the whole object it belongs to (the cabinet,
 * the Finance desk, the racks, the door, the lobby wall, the router, the notice board). Centre and size.
 */
const DROP_ON: Record<string, [V3, V3]> = {
  "tag-cabinet": [[1.05, 0.72, 3.42], [1.66, 1.46, 0.8]],
  "c-cabinet": [[1.05, 0.72, 3.42], [1.66, 1.46, 0.8]],
  "tag-pc": [[7.56, 0.72, 2.0], [3.4, 1.46, 1.05]],
  "c-pc": [[7.56, 0.72, 2.0], [3.4, 1.46, 1.05]],
  "tag-rack": [[12.085, 1.22, 1.56], [2.46, 2.5, 1.36]],
  "c-rack": [[12.085, 1.22, 1.56], [2.46, 2.5, 1.36]],
  "c-door": [[0.22, 1.18, 7.5], [0.44, 2.36, 1.12]],
  "c-lobby": [[0.22, 1.9, 4.75], [0.44, 1.5, 1.5]],
  "c-router": [[3.05, 1.17, 6.27], [0.56, 0.34, 0.76]],
  "c-board": [[5.1, 1.0, 4.45], [1.2, 2.0, 0.36]],
};

/** A drop target over a whole object while an item is held: it lights up under the pointer. */
function DropZone({ id, label, active, onChoose, onHover }: { id: string; label: string; active: boolean; onChoose: (id: string) => void; onHover: (id: string | null) => void }) {
  const [center, size] = DROP_ON[id];
  const [hovered, setHovered] = useState(false);
  useCursor(hovered);
  const lit = active || hovered;
  return (
    <group>
      <mesh
        position={center}
        userData={{ slotHit: id }}
        onClick={(event: ThreeEvent<MouseEvent>) => {
          event.stopPropagation();
          onChoose(id);
        }}
        onPointerOver={(event: ThreeEvent<PointerEvent>) => {
          event.stopPropagation();
          setHovered(true);
          onHover(id);
        }}
        onPointerOut={() => {
          setHovered(false);
          onHover(null);
        }}
      >
        <boxGeometry args={size} />
        <meshBasicMaterial color="#22c55e" transparent opacity={lit ? 0.22 : 0.06} depthWrite={false} toneMapped={false} />
      </mesh>
      <Outline center={center} size={size} color={lit ? "#4ade80" : "#86efac"} />
      {lit ? <FloatLabel position={[center[0], center[1] + size[1] / 2 + 0.35, center[2]]} text={label} color="#15803d" /> : null}
    </group>
  );
}

export function OfficeScene3D(props: Props) {
  const { placements, selected, inspected, logged, pinned, validSlots, held, hoverSlot, focused, handle, reserve, onObject, onSlot, onSlotHover, onHover, onFocus, onBackground } = props;
  const interactive = (id: string, label: string, center: V3, size: V3, children: ReactNode = null) => (
    <Interactive id={id} label={label} center={center} size={size} selected={selected === id} highlighted={focused === id} onActivate={onObject} onHover={onHover}>
      {children}
    </Interactive>
  );
  const payrollSign = useTextTexture("PAYROLL", "#1f2937", "#fef9c3", 192, 64, "bold 34px system-ui, sans-serif");
  const noteText = useTextTexture("AP system\nLucy2019!", "#1d4ed8", "#fde047", 128, 96, "bold 22px cursive");
  const keyAt = placements["cabinet-lock"] === "c-cabinet" ? null : ([1.5, 0.92, 3.77] as V3);
  const placed = useMemo(() => Object.entries(placements), [placements]);
  const labelsOn = useMemo(() => Object.entries(logged), [logged]);

  // numbered pins, as in the kit: the things to click in this task. They keep their number; read ones dim a little.
  const pins = useMemo<OfficePin[]>(
    () =>
      pinned.map((id, index) => {
        const object = OBJECTS.find((entry) => entry.id === id)!;
        const read = inspected.includes(id);
        return { id, text: String(index + 1), label: `${object.label}${read ? ", read" : ", not read yet"}`, at: object.at, tone: read ? "done" : "todo", active: selected === id };
      }),
    [pinned, inspected, selected],
  );

  return (
    <OfficeStage
      handle={handle}
      reserve={reserve}
      pins={pins}
      onPin={onObject}
      onPinFocus={onFocus}
      onBackground={onBackground}
      label="Northgate Supplies office, 3D view. Use the numbered buttons, or the lists, to do the same things with the keyboard."
    >
      <FrontDoor />
      <NoticeBoard />
      <RoomNames />
      <ServerRoomDetails />

      {/* ---- the things to click: hit boxes over the kit's furniture, plus the few pieces it lacks ---- */}
      {interactive(
        "payroll-cabinet",
        "Payroll cabinet",
        [1.05, 0.7, 3.42],
        [1.6, 1.4, 0.75],
        <>
          <mesh position={[0.55, 0.84, 3.765]}>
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
      {interactive("finance-pc", "Accounts Payable PC", [7.5, 1.1, 1.85], [1.5, 0.55, 0.3])}
      {interactive(
        "sticky-note",
        "Yellow note on the Accounts Payable desk",
        [8.38, 1.0, 1.92],
        [0.22, 0.22, 0.12],
        <mesh position={[8.38, 1.0, 1.905]} rotation-z={0.12}>
          <planeGeometry args={[0.15, 0.15]} />
          <meshBasicMaterial map={noteText} toneMapped={false} />
        </mesh>,
      )}
      {interactive("server-rack", "Server rack", [12.085, 1.2, 1.56], [2.4, 2.45, 1.3])}
      {interactive(
        "visitor-log",
        "Visitor book",
        [1.55, 1.08, 6.62],
        [0.42, 0.12, 0.42],
        <group position={[1.55, 1.06, 6.62]} rotation-y={0.25}>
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
        [1.0, 0.9, 8.05],
        [0.7, 1.8, 0.7],
        <Person position={[1.0, 0, 8.05]} rotation={Math.PI / 2} outfit={VISITOR}>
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
        [3.05, 1.15, 6.12],
        [0.5, 0.3, 0.4],
        <>
          <mesh position={[3.05, 1.072, 6.12]} castShadow>
            <boxGeometry args={[0.34, 0.05, 0.22]} />
            <meshStandardMaterial color="#1e293b" roughness={0.4} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[3.05 + side * 0.13, 1.197, 6.07]} rotation-z={side * 0.12}>
              <cylinderGeometry args={[0.008, 0.008, 0.2, 6]} />
              <meshStandardMaterial color="#09090b" />
            </mesh>
          ))}
          {[0, 1, 2, 3].map((n) => (
            <Led key={n} position={[2.95 + n * 0.06, 1.072, 6.233]} color={n === 3 ? "#f59e0b" : "#22c55e"} size={0.009} />
          ))}
        </>,
      )}
      {interactive("plant", "Lobby plant", [4.21, 0.8, 9.19], [0.8, 1.6, 0.8])}

      {/* ---- what the learner has put in ---- */}
      {placed.map(([item, slot]) => {
        if (item.startsWith("tag-")) {
          const [text, color] = TAG_TEXT[item];
          return <PropertyTag key={item} at={slotAt(slot)} to={TAG_STRING_TO[slot] ?? slotAt(slot)[1] - 0.3} text={text} color={color} />;
        }
        const info = OFFICE_SCENE.slots.find((entry) => entry.id === slot);
        return info && info.accepts.includes("control") ? <Safeguard key={item} id={item} slot={slot} /> : null;
      })}

      {placements.camera === "c-lobby" ? <ViewCone /> : null}

      {/* the learner's own findings, beside what they logged */}
      {labelsOn.map(([id, kind]) => {
        const [x, y, z] = anchor(id);
        return <FloatLabel key={id} position={[x, y + 0.2, z + 0.35]} text={kind === "threat" ? "THREAT" : "WEAKNESS"} color={kind === "threat" ? "#b91c1c" : "#c2410c"} />;
      })}

      {/* while an item is held, the objects it can go on are the drop targets */}
      {held
        ? OFFICE_SCENE.slots
            .filter((slot) => validSlots.includes(slot.id) && DROP_ON[slot.id])
            .map((slot) => <DropZone key={slot.id} id={slot.id} label={slot.label.replace(": property tag", "")} active={hoverSlot === slot.id || focused === slot.id} onChoose={onSlot} onHover={onSlotHover} />)
        : null}
    </OfficeStage>
  );
}
