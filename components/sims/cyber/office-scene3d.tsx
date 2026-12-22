"use client";

import { useMemo } from "react";
import { BufferGeometry, DoubleSide, Float32BufferAttribute } from "three";
import type { ReactNode } from "react";
import type { Ref } from "react";
import { Beacon, Chair, CoffeeTable, Crate, Rug, Sign, Sofa, Desk, DoorLeaf, FilingCabinet, FloatLabel, Floor, Interactive, Monitor, Person, Plant, ServerRack, Sideboard, SlotMarker, Skirting, Stage, Wall, WallBoard, useTextTexture } from "@/components/scenes/kit3d";
import type { StageHandle, V3 } from "@/components/scenes/kit3d";
import { OFFICE_SCENE } from "@/lib/sims/cyber/office/scenario";
import type { FindingKind } from "@/lib/sims/cyber/office/types";
import type { Placements } from "@/lib/scenes/types";

export const OFFICE_SIZE: [number, number] = [10, 8];

/** The top of each clickable object: where beacons and the learner's finding labels float. */
const TOP: Record<string, V3> = {
  "payroll-cabinet": [1.5, 2.15, 0.45],
  "finance-pc": [6.9, 1.55, 1.5],
  "server-rack": [8.6, 2.45, 6.0],
  "sticky-note": [7.12, 1.25, 1.5],
  visitor: [1.7, 1.95, 5.6],
  "visitor-log": [3.6, 1.2, 5.45],
  router: [4.8, 1.3, 4.5],
  plant: [6.3, 1.9, 7.4],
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
  const label = useTextTexture(text, "#ffffff", color, 320, 112, "bold 32px system-ui, sans-serif");
  return (
    <group position={at}>
      <mesh position={[0, -0.12, 0]}>
        <cylinderGeometry args={[0.004, 0.004, 0.3, 4]} />
        <meshBasicMaterial color="#e5e7eb" />
      </mesh>
      <sprite position={[0, 0.08, 0]} scale={[1.15, 0.4, 1]}>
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

/** What the camera sees: a patch of the floor, and two lines back to the lens. */
function ViewCone() {
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute([0.2, 0.03, 4.75, 6.6, 0.03, 4.3, 6.6, 0.03, 7.8], 3));
    return g;
  }, []);
  const rays = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute([0.25, 2.35, 4.7, 6.6, 0.03, 4.3, 0.25, 2.35, 4.7, 6.6, 0.03, 7.8], 3));
    return g;
  }, []);
  return (
    <group>
      <mesh geometry={geometry}>
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.18} depthWrite={false} side={DoubleSide} toneMapped={false} />
      </mesh>
      <lineSegments geometry={rays}>
        <lineBasicMaterial color="#38bdf8" transparent opacity={0.55} toneMapped={false} />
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
        <group position={[0.07, y, z]} rotation-y={Math.PI / 2}>
          <mesh castShadow>
            <boxGeometry args={[0.13, 0.22, 0.04]} />
            <meshStandardMaterial color="#27272a" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.03, 0.022]}>
            <boxGeometry args={[0.09, 0.08, 0.004]} />
            <meshStandardMaterial color="#3b82f6" emissive="#2563eb" emissiveIntensity={0.7} />
          </mesh>
          <Led position={[0, -0.07, 0.024]} />
        </group>
      );
    case "camera":
      return (
        <group position={[0.1, y, z]}>
          <mesh position={[0.02, 0.06, 0]} castShadow>
            <boxGeometry args={[0.1, 0.06, 0.1]} />
            <meshStandardMaterial color="#d4d4d8" metalness={0.5} roughness={0.3} />
          </mesh>
          <group position={[0.14, 0, 0]} rotation-z={-0.35} rotation-y={-0.5}>
            <mesh castShadow rotation-z={Math.PI / 2}>
              <cylinderGeometry args={[0.07, 0.07, 0.2, 18]} />
              <meshStandardMaterial color="#f4f4f5" roughness={0.35} />
            </mesh>
            <mesh position={[0.08, 0, 0]} rotation-z={-Math.PI / 2}>
              <circleGeometry args={[0.05, 18]} />
              <meshStandardMaterial color="#09090b" metalness={0.7} roughness={0.15} />
            </mesh>
            <Led position={[-0.02, 0.075, 0]} color="#ef4444" size={0.015} />
          </group>
        </group>
      );
    case "cabinet-lock":
      return (
        <group position={[x, y, 0.725]}>
          <mesh castShadow>
            <boxGeometry args={[0.1, 0.12, 0.04]} />
            <meshStandardMaterial color="#facc15" metalness={0.8} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0, 0.022]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.022, 0.022, 0.012, 14]} />
            <meshStandardMaterial color="#27272a" />
          </mesh>
          <Led position={[0, 0.09, 0.02]} color="#f97316" />
        </group>
      );
    case "mfa-token":
      return (
        <group position={[6.45, 0.78, 1.8]} rotation-y={0.3}>
          <mesh castShadow>
            <boxGeometry args={[0.1, 0.014, 0.06]} />
            <meshStandardMaterial color="#0f766e" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.009, 0]} rotation-x={-Math.PI / 2}>
            <planeGeometry args={[0.07, 0.035]} />
            <meshBasicMaterial map={mfa} toneMapped={false} />
          </mesh>
        </group>
      );
    case "integrity-check":
      return (
        <group position={[7.62, 0.76, 1.3]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.06, 0.07, 0.04, 16]} />
            <meshStandardMaterial color="#27272a" />
          </mesh>
          <mesh position={[0, 0.07, 0]}>
            <cylinderGeometry args={[0.045, 0.05, 0.1, 16]} />
            <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1.4} transparent opacity={0.85} toneMapped={false} />
          </mesh>
        </group>
      );
    case "backup-drive":
      return (
        <group position={[8.6, 1.38, 6.362]}>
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
        <group position={[7.85, 0, 6.05]}>
          <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.42, 0.4, 0.55]} />
            <meshStandardMaterial color="#27272a" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.27, 0.276]}>
            <planeGeometry args={[0.2, 0.08]} />
            <meshBasicMaterial color="#14532d" toneMapped={false} />
          </mesh>
          <Led position={[0.14, 0.3, 0.28]} size={0.015} />
          <mesh position={[0.3, 0.12, 0.1]} rotation-z={0.2}>
            <cylinderGeometry args={[0.012, 0.012, 0.5, 6]} />
            <meshStandardMaterial color="#facc15" />
          </mesh>
        </group>
      );
    case "firewall":
      return (
        <group position={[5.3, 0.85, 4.52]}>
          <mesh castShadow>
            <boxGeometry args={[0.36, 0.06, 0.24]} />
            <meshStandardMaterial color="#18181b" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0, 0.122]}>
            <planeGeometry args={[0.3, 0.035]} />
            <meshBasicMaterial color="#b91c1c" toneMapped={false} />
          </mesh>
          {[-1, 0, 1].map((n) => (
            <Led key={n} position={[n * 0.05 + 0.1, 0.0, 0.126]} color="#22c55e" size={0.01} />
          ))}
        </group>
      );
    case "training":
      return (
        <group position={[0.1, 1.55, 7.4]} rotation-y={Math.PI / 2}>
          <mesh>
            <planeGeometry args={[0.56, 0.4]} />
            <meshBasicMaterial map={trainingSign} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0, -0.004]}>
            <boxGeometry args={[0.6, 0.44, 0.01]} />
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

export function OfficeScene3D(props: Props) {
  const { placements, selected, inspected, logged, pointAt, validSlots, held, hoverSlot, focused, handle, onObject, onSlot, onSlotHover, onHover, onBackground } = props;
  const interactive = (id: string, label: string, center: V3, size: V3, children: ReactNode) => (
    <Interactive id={id} label={label} center={center} size={size} selected={selected === id} highlighted={focused === id} onActivate={onObject} onHover={onHover}>
      {children}
    </Interactive>
  );
  const payrollSign = useTextTexture("PAYROLL", "#1f2937", "#fef9c3", 192, 64, "bold 34px system-ui, sans-serif");
  const apScreen = useScreenText("ACCOUNTS PAYABLE\nPay run: Fri\nSign-in: password");
  const hrScreen = useScreenText("HR\nStaff records", "#14532d", "#dcfce7");
  const recScreen = useScreenText("VISITORS\nSign in here", "#3b0764", "#f3e8ff");
  const oldLabel = useTextTexture("LAST BACKUP\n41 DAYS AGO", "#7f1d1d", "#fee2e2", 192, 96, "bold 26px system-ui, sans-serif");
  const noteText = useTextTexture("AP system\nLucy2019!", "#1d4ed8", "#fde047", 128, 96, "bold 22px cursive");
  const keyAt = placements["cabinet-lock"] === "c-cabinet" ? null : ([1.66, 1.0, 0.74] as V3);
  const placed = useMemo(() => Object.entries(placements), [placements]);
  const labelsOn = useMemo(() => Object.entries(logged), [logged]);

  return (
    <Stage size={OFFICE_SIZE} handle={handle} onBackground={onBackground} label="Northgate Supplies office, 3D view. Use the lists below the scene to do the same things with the keyboard.">
      {/* floors */}
      <Floor area={[0, 0, 4, 4]} kind="oak" />
      <Floor area={[4, 0, 10, 4]} kind="carpet" />
      <Floor area={[0, 4, 7, 8]} kind="oak" />
      <Floor area={[7, 4, 10, 8]} kind="tile" />
      {/* the base slab, so the building sits on something */}
      <mesh position={[5, -0.06, 4]} receiveShadow>
        <boxGeometry args={[10.4, 0.12, 8.4]} />
        <meshStandardMaterial color="#9aa1ab" roughness={0.9} />
      </mesh>

      {/* outer walls: the back two are drawn, the front two are cut away like a dollhouse */}
      <Wall from={[0, 0]} to={[10, 0]} height={2.8} />
      <Wall from={[0, 0]} to={[0, 8]} height={2.8} gaps={[[5.2, 6.4]]} />
      <Skirting from={[0.07, 0.07]} to={[9.9, 0.07]} />
      <Skirting from={[0.07, 0.07]} to={[0.07, 5.2]} />
      <Skirting from={[0.07, 6.4]} to={[0.07, 7.9]} />
      {/* partitions: a solid base with glass above, like HQ */}
      <Wall from={[4, 0]} to={[4, 4]} height={2.4} solidHeight={0.9} gaps={[[1.3, 2.6]]} />
      <Wall from={[0, 4]} to={[10, 4]} height={2.4} solidHeight={0.9} gaps={[[2.4, 3.6], [5.7, 6.8]]} />
      <Wall from={[7, 4]} to={[7, 8]} height={2.4} solidHeight={0.9} gaps={[[5.6, 6.4]]} />
      <DoorLeaf position={[0, 0, 5.8]} width={1.2} glass open={0} />
      {/* the server cupboard door, propped open */}
      <DoorLeaf position={[7, 0, 6.0]} width={0.8} open={-1.25} color="#52525b" />
      <mesh position={[5, 2.84, 0]} castShadow>
        <boxGeometry args={[10.14, 0.06, 0.16]} />
        <meshStandardMaterial color="#e7e2da" roughness={0.6} />
      </mesh>
      <mesh position={[0, 2.84, 4]} castShadow>
        <boxGeometry args={[0.16, 0.06, 8.14]} />
        <meshStandardMaterial color="#e7e2da" roughness={0.6} />
      </mesh>

      {/* ---- HR office ---- */}
      {interactive(
        "payroll-cabinet",
        "Payroll cabinet",
        [1.5, 0.85, 0.42],
        [1.0, 1.7, 0.7],
        <>
          <FilingCabinet position={[1.5, 0, 0.4]} />
          <mesh position={[1.5, 1.6, 0.717]}>
            <planeGeometry args={[0.2, 0.07]} />
            <meshBasicMaterial map={payrollSign} toneMapped={false} />
          </mesh>
          {keyAt ? (
            <group position={keyAt}>
              <mesh rotation-x={Math.PI / 2} position={[0, 0, 0.03]}>
                <cylinderGeometry args={[0.006, 0.006, 0.06, 6]} />
                <meshStandardMaterial color="#facc15" metalness={0.8} roughness={0.3} />
              </mesh>
              <mesh position={[0, -0.02, 0.07]}>
                <torusGeometry args={[0.02, 0.006, 6, 14]} />
                <meshStandardMaterial color="#facc15" metalness={0.8} roughness={0.3} />
              </mesh>
            </group>
          ) : null}
        </>,
      )}
      <FilingCabinet position={[0.45, 0, 0.4]} width={0.7} height={1.3} drawers={3} />
      <Desk position={[2.9, 0, 2.2]} width={1.5} />
      <Monitor position={[2.9, 0.76, 2.05]} screen={hrScreen} />
      <Chair position={[2.9, 0, 2.85]} rotation={Math.PI} color="#be185d" />
      <Person position={[2.9, 0, 2.85]} rotation={Math.PI} pose="sit" shirt="#be185d" trousers="#374151" skin="#e8b890" />
      <Plant position={[3.5, 0, 3.5]} scale={0.9} />

      {/* ---- Finance office ---- */}
      <Desk position={[6.9, 0, 1.5]} width={2.0} depth={0.9} />
      {interactive(
        "finance-pc",
        "Accounts Payable PC",
        [7.1, 1.0, 1.45],
        [1.5, 0.6, 0.45],
        <>
          <Monitor position={[6.9, 0.76, 1.4]} screen={apScreen} />
          <mesh position={[7.55, 0.97, 1.35]} castShadow>
            <boxGeometry args={[0.2, 0.42, 0.42]} />
            <meshStandardMaterial color="#18181b" roughness={0.45} />
          </mesh>
          <Led position={[7.55, 1.1, 1.565]} color="#22c55e" size={0.01} />
        </>,
      )}
      {interactive(
        "sticky-note",
        "Yellow note on the Accounts Payable desk",
        [7.12, 0.92, 1.46],
        [0.2, 0.2, 0.12],
        <mesh position={[7.12, 0.92, 1.42]} rotation-z={0.12}>
          <planeGeometry args={[0.13, 0.13]} />
          <meshBasicMaterial map={noteText} toneMapped={false} />
        </mesh>,
      )}
      <Chair position={[6.9, 0, 2.35]} rotation={Math.PI} color="#4338ca" />
      <Person position={[6.9, 0, 2.35]} rotation={Math.PI} pose="sit" shirt="#4338ca" trousers="#1f2937" skin="#c68642" />
      <Desk position={[9.0, 0, 1.5]} width={1.4} />
      <Monitor position={[9.0, 0.76, 1.4]} color="#a7f3d0" />
      <Chair position={[9.0, 0, 2.2]} rotation={Math.PI} color="#0e7490" />
      <Person position={[9.0, 0, 2.2]} rotation={Math.PI} pose="sit" shirt="#0e7490" trousers="#27272a" skin="#f1c27d" />
      <Plant position={[4.5, 0, 0.55]} scale={1.1} />
      <WallBoard position={[9.3, 1.7, 0.09]} size={[0.9, 0.6]} color="#e5e7eb" text="" />

      {/* ---- Lobby ---- */}
      <Desk position={[4.3, 0, 5.6]} width={2.2} depth={0.9} color="#8b6b4a" />
      <Monitor position={[4.9, 0.76, 5.45]} screen={recScreen} />
      {interactive(
        "visitor-log",
        "Visitor book",
        [3.6, 0.8, 5.5],
        [0.42, 0.12, 0.34],
        <group position={[3.6, 0.785, 5.5]} rotation-y={0.2}>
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
      <Chair position={[4.3, 0, 6.4]} rotation={Math.PI} color="#0f766e" />
      <Person position={[4.3, 0, 6.4]} rotation={Math.PI} pose="sit" shirt="#0f766e" trousers="#1f2937" skin="#d9a066" />
      {interactive(
        "visitor",
        "Visitor in a hi-vis vest",
        [1.7, 0.75, 5.6],
        [0.7, 1.5, 0.6],
        <>
          <Person position={[1.7, 0, 5.6]} rotation={Math.PI / 3} shirt="#374151" trousers="#1f2937" skin="#f1c27d" vest />
          <mesh position={[1.95, 0.95, 5.78]} rotation={[-0.4, 0.5, 0]}>
            <boxGeometry args={[0.22, 0.3, 0.015]} />
            <meshStandardMaterial color="#d6d3d1" />
          </mesh>
        </>,
      )}
      {interactive(
        "router",
        "Internet router",
        [4.8, 0.9, 4.5],
        [0.55, 0.3, 0.4],
        <>
          <mesh position={[4.75, 0.835, 4.5]} castShadow>
            <boxGeometry args={[0.34, 0.05, 0.22]} />
            <meshStandardMaterial color="#1e293b" roughness={0.4} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[4.75 + side * 0.13, 0.96, 4.45]} rotation-z={side * 0.12}>
              <cylinderGeometry args={[0.008, 0.008, 0.2, 6]} />
              <meshStandardMaterial color="#09090b" />
            </mesh>
          ))}
          {[0, 1, 2, 3].map((n) => (
            <Led key={n} position={[4.65 + n * 0.06, 0.835, 4.613]} color={n === 3 ? "#f59e0b" : "#22c55e"} size={0.009} />
          ))}
        </>,
      )}
      <Sideboard position={[4.9, 0, 4.5]} width={1.2} />
      {interactive("plant", "Lobby plant", [6.3, 0.7, 7.4], [0.6, 1.3, 0.6], <Plant position={[6.3, 0, 7.4]} scale={1.2} />)}
      <Plant position={[0.55, 0, 4.7]} scale={0.8} />
      <WallBoard position={[0.06, 1.55, 7.4]} rotation={Math.PI / 2} size={[1.0, 0.7]} text="STAFF NOTICES" />

      <Rug position={[2.6, 0.012, 6.6]} size={[3.2, 1.6]} color="#94a3b8" />
      <Sofa position={[2.3, 0, 7.5]} rotation={Math.PI} color="#475569" />
      <CoffeeTable position={[2.3, 0, 6.75]} />
      <Sign position={[3.2, 2.0, 0.07]} text="HR OFFICE" />
      <Sign position={[8.0, 2.0, 0.07]} text="FINANCE" />
      <Sign position={[1.0, 1.6, 4.07]} text="RECEPTION" width={1.0} />
      <Sign position={[7.07, 1.7, 4.8]} rotation={Math.PI / 2} text="SERVER CUPBOARD" width={1.1} />
      <WallBoard position={[0.06, 1.6, 2.9]} rotation={Math.PI / 2} size={[0.8, 0.55]} color="#bfdbfe" />
      <Crate position={[9.5, 0, 4.7]} size={[0.6, 0.5, 0.5]} />
      <Crate position={[9.55, 0.5, 4.7]} size={[0.45, 0.35, 0.4]} rotation={0.3} />

      {/* ---- Server cupboard ---- */}
      {interactive(
        "server-rack",
        "Server rack",
        [8.6, 1.0, 6.05],
        [0.85, 2.1, 1.05],
        <>
          <ServerRack position={[8.6, 0, 6.0]} />
          <group position={[9.45, 0, 6.15]}>
            <mesh position={[0, 0.12, 0]} castShadow>
              <boxGeometry args={[0.32, 0.24, 0.24]} />
              <meshStandardMaterial color="#52525b" roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.12, 0.123]}>
              <planeGeometry args={[0.26, 0.16]} />
              <meshBasicMaterial map={oldLabel} toneMapped={false} />
            </mesh>
          </group>
        </>,
      )}
      {/* a power strip: one feed, no battery */}
      <mesh position={[8.6, 0.04, 6.52]} castShadow>
        <boxGeometry args={[0.5, 0.05, 0.08]} />
        <meshStandardMaterial color="#e5e7eb" />
      </mesh>

      {/* ---- what the learner has put in ---- */}
      {placed.map(([item, slot]) => {
        if (item.startsWith("tag-")) {
          const [text, color] = TAG_TEXT[item];
          const at = slotAt(slot);
          return <PropertyTag key={item} at={at} text={text} color={color} />;
        }
        const info = OFFICE_SCENE.slots.find((entry) => entry.id === slot);
        return info && info.accepts.includes("control") ? <Safeguard key={item} id={item} slot={slot} /> : null;
      })}

      {placements.camera === "c-lobby" ? <ViewCone /> : null}

      {/* the learner's own findings, floating over what they logged */}
      {labelsOn.map(([id, kind]) => {
        const top = TOP[id];
        return top ? <FloatLabel key={id} position={[top[0], top[1] + 0.75, top[2]]} text={kind === "threat" ? "THREAT" : "WEAKNESS"} color={kind === "threat" ? "#b91c1c" : "#c2410c"} /> : null;
      })}

      {/* what to click next */}
      {pointAt.map(({ id, color }) => (inspected.includes(id) || !TOP[id] ? null : <Beacon key={id} position={[TOP[id][0], TOP[id][1] + 0.35, TOP[id][2]]} color={color} />))}

      {/* drop targets, shown only while the learner is holding something */}
      {held
        ? OFFICE_SCENE.slots
            .filter((slot) => validSlots.includes(slot.id))
            .map((slot) => <SlotMarker key={slot.id} id={slot.id} position={[slot.x, slot.y, slot.z]} active={hoverSlot === slot.id || focused === slot.id} onChoose={onSlot} onHover={onSlotHover} />)
        : null}
    </Stage>
  );
}
