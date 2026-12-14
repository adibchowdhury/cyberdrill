"use client";

import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import { CanvasTexture, Color, Group, InstancedMesh, Object3D, SRGBColorSpace } from "three";
import { useWorkplace } from "@/components/workplace/context";
import { usePress } from "@/components/workplace/press";
import { deviceFrame, portLocal, rackDepth, rackFootprint, rackHeight, rackStyle, rackWidth, worldPoint, type Frame } from "@/lib/workplace/placement";
import { isRackPlacement, type Device, type Rack } from "@/lib/workplace/types";
import { drawDashboard, usePerforation, type DashboardKind } from "@/components/workplace/textures";

const dummy = new Object3D();
const color = new Color();
const shirts = ["#6f8fd4", "#7f9a74", "#6a90b5", "#8d7a9a", "#5f8f86", "#a6846a"];
const skins = ["#f3d2b6", "#e0b088", "#c68642", "#8d5524", "#f6e0cc", "#d2a679"];

function coat(base: string, metalness: number, roughness: number) {
  return { color: base, metalness, roughness };
}

function RackDoor({ open, reduced, width, height, depth }: { open: boolean; reduced: boolean; width: number; height: number; depth: number }) {
  const hinge = useRef<Group>(null);
  const alpha = usePerforation();
  useFrame((state, delta) => {
    const node = hinge.current;
    if (!node) return;
    const target = open ? -1.15 : 0;
    if (reduced || Math.abs(target - node.rotation.y) < 0.001) {
      node.rotation.y = target;
      return;
    }
    node.rotation.y += (target - node.rotation.y) * (1 - Math.exp(-delta * 7));
    state.invalidate();
  });
  return (
    <group ref={hinge} position={[-width / 2, height / 2, depth / 2 + 0.01]}>
      <mesh position={[width / 2, 0, 0]} raycast={() => null}>
        <boxGeometry args={[width - 0.03, height - 0.08, 0.016]} />
        <meshStandardMaterial
          color="#1a1c20"
          metalness={0.18}
          roughness={0.55}
          alphaMap={alpha ?? undefined}
          transparent
          opacity={0.62}
          depthWrite={false}
          emissive="#14532d"
          emissiveIntensity={0.35}
        />
      </mesh>
      <mesh position={[width - 0.08, 0, 0.016]} raycast={() => null}>
        <boxGeometry args={[0.012, 0.12, 0.018]} />
        <meshStandardMaterial color="#c5ccd3" metalness={0.7} roughness={0.32} />
      </mesh>
    </group>
  );
}

export function RackMesh({ rack, open, reduced }: { rack: Rack; open: boolean; reduced: boolean }) {
  const height = rackHeight(rack.units);
  const depth = rackDepth(rack.kind);
  const width = rackWidth();
  const finish = coat("#16181c", 0.2, 0.62);
  const side = 0.02;
  const style = rackStyle(rack);
  if (style === "two-post") {
    const railX = 0.483 / 2 + 0.04;
    return (
      <group position={rack.position} rotation={[0, rack.rotationY, 0]}>
        <mesh position={[0, 0.01, 0]} raycast={() => null}>
          <boxGeometry args={[0.6, 0.02, 0.38]} />
          <meshStandardMaterial {...finish} />
        </mesh>
        {[-railX, railX].map((x) => (
          <mesh key={x} position={[x, 1, 0]} raycast={() => null}>
            <boxGeometry args={[0.08, 2, 0.08]} />
            <meshStandardMaterial {...finish} />
          </mesh>
        ))}
        <mesh position={[0, 1.98, 0]} raycast={() => null}>
          <boxGeometry args={[railX * 2 + 0.08, 0.04, 0.08]} />
          <meshStandardMaterial {...finish} />
        </mesh>
      </group>
    );
  }
  if (style === "four-post-open") {
    const footprint = rackFootprint(rack);
    const hx = footprint.width / 2 - 0.02;
    const hz = footprint.depth / 2 - 0.02;
    const corners = [
      [-hx, -hz],
      [hx, -hz],
      [-hx, hz],
      [hx, hz],
    ];
    return (
      <group position={rack.position} rotation={[0, rack.rotationY, 0]}>
        {corners.map(([x, z]) => (
          <mesh key={`${x}-${z}`} position={[x ?? 0, 1, z ?? 0]} raycast={() => null}>
            <boxGeometry args={[0.04, 2, 0.04]} />
            <meshStandardMaterial {...finish} />
          </mesh>
        ))}
        {[0.04, 1.96].map((y) => (
          <group key={y}>
            <mesh position={[0, y, hz]} raycast={() => null}>
              <boxGeometry args={[hx * 2, 0.04, 0.04]} />
              <meshStandardMaterial {...finish} />
            </mesh>
            <mesh position={[0, y, -hz]} raycast={() => null}>
              <boxGeometry args={[hx * 2, 0.04, 0.04]} />
              <meshStandardMaterial {...finish} />
            </mesh>
            <mesh position={[-hx, y, 0]} raycast={() => null}>
              <boxGeometry args={[0.04, 0.04, hz * 2]} />
              <meshStandardMaterial {...finish} />
            </mesh>
            <mesh position={[hx, y, 0]} raycast={() => null}>
              <boxGeometry args={[0.04, 0.04, hz * 2]} />
              <meshStandardMaterial {...finish} />
            </mesh>
          </group>
        ))}
        {[-0.26, 0.26].map((x) => (
          <group key={x}>
            <mesh position={[x, 1, hz]} raycast={() => null}>
              <boxGeometry args={[0.02, 1.8, 0.03]} />
              <meshStandardMaterial {...finish} />
            </mesh>
            <mesh position={[x, 1, -hz]} raycast={() => null}>
              <boxGeometry args={[0.02, 1.8, 0.03]} />
              <meshStandardMaterial {...finish} />
            </mesh>
          </group>
        ))}
      </group>
    );
  }
  return (
    <group position={rack.position} rotation={[0, rack.rotationY, 0]}>
      <RoundedBox args={[side, height, depth]} position={[-width / 2 + side / 2, height / 2, 0]} radius={0.008} smoothness={2} raycast={() => null}>
        <meshStandardMaterial {...finish} />
      </RoundedBox>
      <RoundedBox args={[side, height, depth]} position={[width / 2 - side / 2, height / 2, 0]} radius={0.008} smoothness={2} raycast={() => null}>
        <meshStandardMaterial {...finish} />
      </RoundedBox>
      <RoundedBox args={[width, 0.025, depth]} position={[0, height - 0.012, 0]} radius={0.008} smoothness={2} raycast={() => null}>
        <meshStandardMaterial {...finish} />
      </RoundedBox>
      <RoundedBox args={[width - 0.04, 0.04, depth]} position={[0, 0.03, 0]} radius={0.006} smoothness={2} raycast={() => null}>
        <meshStandardMaterial {...finish} />
      </RoundedBox>
      <mesh position={[0, height / 2, -depth / 2 + 0.012]} raycast={() => null}>
        <boxGeometry args={[width - 0.04, height - 0.06, 0.02]} />
        <meshStandardMaterial {...finish} />
      </mesh>
      <RackDoor open={open} reduced={reduced} width={width} height={height} depth={depth} />
    </group>
  );
}

function Cover({ open, reduced, width, depth }: { open: boolean; reduced: boolean; width: number; depth: number }) {
  const lid = useRef<Group>(null);
  useFrame((state, delta) => {
    const node = lid.current;
    if (!node) return;
    const lift = open ? 0.16 : 0;
    const tilt = open ? -0.9 : 0;
    if (reduced || (Math.abs(lift - node.position.y) < 0.001 && Math.abs(tilt - node.rotation.x) < 0.001)) {
      node.position.y = lift;
      node.rotation.x = tilt;
      return;
    }
    const blend = 1 - Math.exp(-delta * 7);
    node.position.y += (lift - node.position.y) * blend;
    node.rotation.x += (tilt - node.rotation.x) * blend;
    state.invalidate();
  });
  return (
    <group ref={lid} position={[0, 0.02, -depth * 0.15]}>
      <RoundedBox args={[width * 0.92, 0.012, depth * 0.72]} radius={0.004} smoothness={2} raycast={() => null}>
        <meshStandardMaterial color="#9aa3ad" metalness={0.8} roughness={0.28} />
      </RoundedBox>
    </group>
  );
}

function screenMaterial(map: CanvasTexture | null) {
  return <meshStandardMaterial color="#dbeafe" map={map ?? undefined} emissive="#93c5fd" emissiveMap={map ?? undefined} emissiveIntensity={map ? 1.8 : 2.2} toneMapped={false} />;
}

function Dashboard({ kind, width, height }: { kind: DashboardKind; width: number; height: number }) {
  const { quality, reduced } = useWorkplace();
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 180;
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return map;
  }, []);
  const paint = useRef(texture);
  const drawn = useRef<number | null>(null);
  useEffect(() => {
    paint.current = texture;
    return () => texture.dispose();
  }, [texture]);
  useFrame(({ clock }) => {
    const current = paint.current;
    const source = current.image;
    if (!(source instanceof HTMLCanvasElement)) return;
    const context = source.getContext("2d");
    if (!context) return;
    if (quality !== "high" || reduced) {
      if (drawn.current === -1) return;
      drawn.current = -1;
      drawDashboard(context, kind, 0);
      current.needsUpdate = true;
      return;
    }
    const stamp = Math.floor(clock.elapsedTime / 0.7);
    if (stamp === drawn.current) return;
    drawn.current = stamp;
    drawDashboard(context, kind, clock.elapsedTime);
    current.needsUpdate = true;
  });
  return (
    <mesh raycast={() => null}>
      <planeGeometry args={[width, height]} />
      {screenMaterial(texture)}
    </mesh>
  );
}

function Monitor({ x }: { x: number }) {
  return (
    <group position={[x, 0.4, 0.3]} rotation={[0, Math.PI, 0]}>
      <mesh position={[0, -0.2, 0]} raycast={() => null}>
        <boxGeometry args={[0.16, 0.012, 0.1]} />
        <meshStandardMaterial color="#24282d" metalness={0.45} roughness={0.42} />
      </mesh>
      <mesh position={[0, -0.1, 0]} raycast={() => null}>
        <boxGeometry args={[0.018, 0.18, 0.018]} />
        <meshStandardMaterial color="#24282d" metalness={0.5} roughness={0.38} />
      </mesh>
      <mesh raycast={() => null}>
        <boxGeometry args={[0.44, 0.26, 0.016]} />
        <meshStandardMaterial color="#121416" metalness={0.35} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0, 0.01]} raycast={() => null}>
        <planeGeometry args={[0.4, 0.22]} />
        <meshStandardMaterial color="#dbeafe" emissive="#bfdbfe" emissiveIntensity={2.4} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Desk({ device }: { device: Device }) {
  if (device.role.includes("Build bench")) {
    const top = coat("#c5ccd4", 0.35, 0.55);
    return (
      <group>
        <RoundedBox args={[1.4, 0.04, 0.7]} position={[0, 0.125, 0]} radius={0.008} smoothness={2} raycast={() => null}>
          <meshStandardMaterial {...top} />
        </RoundedBox>
        {[[-0.62, -0.28], [0.62, -0.28], [-0.62, 0.28], [0.62, 0.28]].map(([x, z]) => (
          <mesh key={`${x}-${z}`} position={[x ?? 0, -0.16, z ?? 0]} raycast={() => null}>
            <boxGeometry args={[0.05, 0.5, 0.05]} />
            <meshStandardMaterial color="#8b939c" metalness={0.7} roughness={0.35} />
          </mesh>
        ))}
      </group>
    );
  }
  const laptop = device.kind === "laptop";
  const curved = device.id === "HL-REC-WS01";
  const monitors = device.id.startsWith("HL-IT-WS") ? 2 : 1;
  const divider = device.roomId !== "reception" && device.roomId !== "manager";
  const top = coat("#e7c99a", 0.06, 0.62);
  const leg = coat("#23272c", 0.35, 0.48);
  const chair = coat("#1c1f24", 0.18, 0.62);
  if (curved) {
    return (
      <group>
        <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0.4]} raycast={() => null}>
          <torusGeometry args={[1.05, 0.06, 8, 20, Math.PI * 0.85]} />
          <meshStandardMaterial {...top} />
        </mesh>
        <Monitor x={0.15} />
        <mesh position={[0.2, 0.16, 0.05]} raycast={() => null}>
          <boxGeometry args={[0.36, 0.012, 0.14]} />
          <meshStandardMaterial color="#1a1d21" roughness={0.55} />
        </mesh>
        <group position={[0.15, 0, -0.7]}>
          <mesh position={[0, -0.18, 0]} raycast={() => null}>
            <boxGeometry args={[0.46, 0.06, 0.44]} />
            <meshStandardMaterial {...chair} />
          </mesh>
          <mesh position={[0, 0.08, -0.18]} raycast={() => null}>
            <boxGeometry args={[0.42, 0.46, 0.045]} />
            <meshStandardMaterial {...chair} />
          </mesh>
        </group>
      </group>
    );
  }
  return (
    <group>
      <RoundedBox args={[1.6, 0.04, 0.8]} position={[0, 0.125, 0]} radius={0.012} smoothness={2} raycast={() => null}>
        <meshStandardMaterial {...top} />
      </RoundedBox>
      {[
        [-0.72, -0.32],
        [0.72, -0.32],
        [-0.72, 0.32],
        [0.72, 0.32],
      ].map(([x, z]) => (
        <mesh key={`${x}-${z}`} position={[x ?? 0, -0.25, z ?? 0]} raycast={() => null}>
          <boxGeometry args={[0.05, 0.72, 0.05]} />
          <meshStandardMaterial {...leg} />
        </mesh>
      ))}
      <mesh position={[0, 0.15, 0.02]} raycast={() => null}>
        <boxGeometry args={[0.42, 0.012, 0.14]} />
        <meshStandardMaterial color="#1a1d21" roughness={0.55} />
      </mesh>
      {laptop ? (
        <group>
          <Monitor x={-0.28} />
          <group position={[0.28, 0.16, 0.02]}>
            <RoundedBox args={[0.32, 0.02, 0.22]} radius={0.004} smoothness={2} raycast={() => null}>
              <meshStandardMaterial color="#3a4048" metalness={0.45} roughness={0.4} />
            </RoundedBox>
            <RoundedBox args={[0.3, 0.012, 0.2]} position={[0, 0.02, 0.01]} radius={0.004} smoothness={2} raycast={() => null}>
              <meshStandardMaterial color="#1f2429" metalness={0.4} roughness={0.4} />
            </RoundedBox>
            <group position={[0, 0.12, -0.06]} rotation={[-1.05, 0, 0]}>
              <mesh raycast={() => null}>
                <planeGeometry args={[0.28, 0.18]} />
                {screenMaterial(null)}
              </mesh>
            </group>
          </group>
        </group>
      ) : monitors === 2 ? (
        [-0.28, 0.28].map((x) => <Monitor key={x} x={x} />)
      ) : (
        <Monitor x={0} />
      )}
      {divider ? (
        <mesh position={[0, 0.32, 0.42]} raycast={() => null}>
          <boxGeometry args={[1.45, 0.34, 0.02]} />
          <meshStandardMaterial color="#d5dae1" transparent opacity={0.88} roughness={0.4} />
        </mesh>
      ) : null}
      <group position={[0, 0, -0.58]}>
        <mesh position={[0, -0.18, 0]} raycast={() => null}>
          <boxGeometry args={[0.46, 0.06, 0.44]} />
          <meshStandardMaterial {...chair} />
        </mesh>
        <mesh position={[0, 0.08, -0.18]} raycast={() => null}>
          <boxGeometry args={[0.42, 0.46, 0.045]} />
          <meshStandardMaterial {...chair} />
        </mesh>
        <mesh position={[0, -0.4, 0]} raycast={() => null}>
          <cylinderGeometry args={[0.03, 0.03, 0.32, 8]} />
          <meshStandardMaterial {...leg} />
        </mesh>
        <mesh position={[0, -0.56, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
          <cylinderGeometry args={[0.22, 0.22, 0.02, 5]} />
          <meshStandardMaterial {...leg} />
        </mesh>
      </group>
    </group>
  );
}

function Chassis({ device, size }: { device: Device; size: [number, number, number] }) {
  const face = coat("#c5ccd3", 0.78, 0.3);
  const body = coat("#8e979f", 0.7, 0.34);
  const bays = device.components.filter((part) => part.kind === "drive" || part.kind === "tape-drive").slice(0, 8);
  return (
    <group>
      <RoundedBox args={size} radius={0.008} smoothness={2} raycast={() => null}>
        <meshStandardMaterial {...body} />
      </RoundedBox>
      <mesh position={[0, 0, size[2] / 2 + 0.004]} raycast={() => null}>
        <boxGeometry args={[size[0] * 0.94, size[1] * 0.86, 0.012]} />
        <meshStandardMaterial {...face} />
      </mesh>
      {bays.map((part, index) => (
        <mesh key={part.id} position={[-size[0] * 0.28 + (index % 4) * 0.07, size[1] * 0.12 - Math.floor(index / 4) * 0.045, size[2] / 2 + 0.012]} raycast={() => null}>
          <boxGeometry args={[0.055, 0.028, 0.008]} />
          <meshStandardMaterial color="#1b2128" metalness={0.4} roughness={0.5} />
        </mesh>
      ))}
      {device.kind === "tape-library" ? (
        <mesh position={[0.08, 0, size[2] / 2 + 0.014]} raycast={() => null}>
          <boxGeometry args={[0.18, size[1] * 0.55, 0.008]} />
          <meshStandardMaterial color="#17324f" transparent opacity={0.85} />
        </mesh>
      ) : null}
      {device.roomId === "network" ? (
        <>
          <mesh position={[-size[0] / 2 - 0.01, 0, size[2] / 2 - 0.01]} raycast={() => null}>
            <boxGeometry args={[0.02, Math.max(size[1] * 0.7, 0.02), 0.015]} />
            <meshStandardMaterial {...face} />
          </mesh>
          <mesh position={[size[0] / 2 + 0.01, 0, size[2] / 2 - 0.01]} raycast={() => null}>
            <boxGeometry args={[0.02, Math.max(size[1] * 0.7, 0.02), 0.015]} />
            <meshStandardMaterial {...face} />
          </mesh>
        </>
      ) : null}
      <mesh position={[size[0] * 0.32, size[1] * 0.2, size[2] / 2 + 0.014]} raycast={() => null}>
        <boxGeometry args={[0.012, 0.012, 0.006]} />
        <meshBasicMaterial color="#22c55e" toneMapped={false} />
      </mesh>
      <mesh position={[-size[0] * 0.38, -size[1] * 0.2, -size[2] / 2 - 0.01]} raycast={() => null}>
        <boxGeometry args={[0.08, size[1] * 0.45, 0.04]} />
        <meshStandardMaterial color="#1f2429" metalness={0.5} roughness={0.45} />
      </mesh>
      <mesh position={[size[0] * 0.28, -size[1] * 0.15, -size[2] / 2 - 0.008]} raycast={() => null}>
        <boxGeometry args={[0.1, size[1] * 0.4, 0.02]} />
        <meshStandardMaterial color="#111418" />
      </mesh>
    </group>
  );
}

function Internals({ device, size }: { device: Device; size: [number, number, number] }) {
  const { setHover, hover } = useWorkplace();
  return (
    <group>
      {device.components.map((part, index) => {
        const column = index % 4;
        const row = Math.floor(index / 4);
        const lit = hover?.kind === "component" && hover.id === part.id;
        const partSize: [number, number, number] = part.kind === "dimm" ? [0.012, 0.045, 0.09] : part.kind === "fan" ? [0.06, 0.02, 0.06] : [0.07, 0.025, 0.09];
        return (
          <mesh
            key={part.id}
            position={[-size[0] * 0.28 + column * 0.09, size[1] * 0.2, -size[2] * 0.2 + row * 0.08]}
            onPointerOver={(event) => {
              event.stopPropagation();
              setHover({ kind: "component", deviceId: device.id, id: part.id });
            }}
            onPointerOut={() => setHover(null)}
          >
            {part.kind === "fan" ? <cylinderGeometry args={[0.03, 0.03, 0.02, 10]} /> : <boxGeometry args={partSize} />}
            <meshStandardMaterial color={lit ? "#60a5fa" : part.kind === "dimm" ? "#3f6b4a" : "#242a31"} emissive={lit ? "#60a5fa" : "#000000"} emissiveIntensity={lit ? 0.6 : 0} />
          </mesh>
        );
      })}
    </group>
  );
}

function PortHit({ device, port, local, lit }: { device: Device; port: Device["ports"][number]; local: [number, number, number]; lit: boolean }) {
  const { setHover, highlightPort } = useWorkplace();
  const press = usePress(() => highlightPort(device.id, port.id));
  return (
    <mesh
      position={local}
      onPointerDown={press.onPointerDown}
      onPointerUp={press.onPointerUp}
      onPointerOver={(event) => {
        event.stopPropagation();
        setHover({ kind: "port", deviceId: device.id, id: port.id });
      }}
      onPointerOut={() => setHover(null)}
    >
      <boxGeometry args={port.kind === "sfp" ? [0.018, 0.012, 0.02] : [0.014, 0.012, 0.016]} />
      <meshStandardMaterial color={lit ? "#fbbf24" : port.kind === "power" ? "#111111" : "#1f2933"} emissive={lit ? "#fbbf24" : "#000000"} emissiveIntensity={lit ? 0.8 : 0} />
    </mesh>
  );
}

function PortHits({ device, size }: { device: Device; size: [number, number, number] }) {
  const { hover } = useWorkplace();
  return (
    <group>
      {device.ports.map((port) => (
        <PortHit key={port.id} device={device} port={port} local={portLocal(device, port, size)} lit={hover?.kind === "port" && hover.id === port.id} />
      ))}
    </group>
  );
}

export function DeviceFigure({ device, size, reduced = true }: { device: Device; size: [number, number, number]; reduced?: boolean }) {
  return (
    <>
      {device.kind === "workstation" || device.kind === "laptop" ? <Desk device={device} /> : null}
      {device.kind === "employee" ? <Person seed={device.id} /> : null}
      {device.kind === "printer" ? <Printer /> : null}
      {device.kind === "access-point" ? <AccessPoint /> : null}
      {device.kind === "laptop-cart" ? <LaptopCart /> : null}
      {device.kind === "pdu" ? <Pdu /> : null}
      {device.kind === "crac" ? <Crac reduced={reduced} /> : null}
      {device.kind === "fiber-enclosure" ? <FiberBox /> : null}
      {device.kind === "video-wall" ? <VideoWall /> : null}
      {device.kind === "kiosk" ? <Kiosk /> : null}
      {device.kind === "badge-reader" ? <BadgeReader /> : null}
      {device.kind === "secure-storage" ? <SecureCabinet /> : null}
      {device.kind === "phone" ? <DeskPhone /> : null}
      {device.kind === "display" ? <WallDisplay /> : null}
      {device.kind === "conference-bar" ? <ConferenceBar /> : null}
      {device.kind === "presentation" ? <PresentationPuck /> : null}
      {device.kind === "conference-table" ? <ConferenceTable /> : null}
      {device.kind === "spare-equipment" ? <SpareGear device={device} /> : null}
      {device.kind === "sensor" ? <SensorPanel role={device.role} /> : null}
      {device.kind === "ups" && !isRackPlacement(device.placement) ? <UpsCabinet /> : null}
      {device.kind === "cable-manager" && !isRackPlacement(device.placement) ? <VerticalManager /> : null}
      {device.kind === "patch-panel" && !isRackPlacement(device.placement) ? <WallPatch /> : null}
      {device.kind === "generator" ? <Generator /> : null}
      {device.kind === "transfer-switch" ? <TransferSwitch /> : null}
      {device.kind === "condenser" ? <Condenser /> : null}
      {device.kind === "transformer" ? <Transformer /> : null}
      {isRackPlacement(device.placement) ? <Chassis device={device} size={size} /> : null}
    </>
  );
}

export function DeviceMesh({ device }: { device: Device }) {
  const { env, level, room, device: active, openRackId, coverOn, facing, reduced, hover, setHover, activateDevice, editing, editSelection, selectEdit } = useWorkplace();
  const frame = deviceFrame(env.config, device);
  const group = useRef<Group>(null);
  const slide = useRef<Group>(null);
  const selected = active?.id === device.id;
  const rackId = isRackPlacement(device.placement) ? device.placement.rackId : null;
  const rackOpen = rackId !== null && openRackId === rackId;
  const editable = device.kind !== "employee" && device.kind !== "conference-table";
  const clickable = editing ? editable : level === "room" && room?.id === device.roomId && (rackId === null || rackOpen);
  const reversible = isRackPlacement(device.placement);
  const screen = device.kind === "workstation" || device.kind === "laptop" || device.kind === "kiosk" || device.kind === "display";
  const picked = editing && editSelection?.kind === "device" && editSelection.id === device.id;
  const press = usePress(() => {
    if (editing) {
      if (editable) selectEdit({ kind: "device", id: device.id });
      return;
    }
    activateDevice(device.id);
  });

  useFrame((state, delta) => {
    const node = group.current;
    const tray = slide.current;
    if (tray && rackId) {
      const target = selected ? 0.48 : 0;
      if (reduced || Math.abs(target - tray.position.z) < 0.001) tray.position.z = target;
      else {
        tray.position.z += (target - tray.position.z) * (1 - Math.exp(-delta * 7));
        state.invalidate();
      }
    }
    if (!node) return;
    let yaw = frame.rotationY;
    if (selected && screen) {
      const dx = state.camera.position.x - frame.position[0];
      const dz = state.camera.position.z - frame.position[2];
      yaw = Math.atan2(dx, dz);
    } else if (selected && reversible && facing === "rear") yaw += Math.PI;
    node.rotation.y = yaw;
  });

  const mountedRack = rackId ? env.racks.get(rackId) : null;
  const openFrame = mountedRack ? rackStyle(mountedRack) !== "cabinet" : false;
  const activeRack = active && isRackPlacement(active.placement) ? active.placement.rackId : null;
  const detail = selected || rackOpen || openFrame || (level === "equipment" && rackId !== null && rackId === activeRack);
  if (rackId && !detail) return null;
  const hovered = hover?.kind === "device" && hover.id === device.id;
  return (
    <group ref={group} position={frame.position} rotation={[0, frame.rotationY, 0]}>
      <group ref={slide}>
        <DeviceFigure device={device} size={frame.size} reduced={reduced} />
        {selected && reversible ? <Cover open={!coverOn} reduced={reduced} width={frame.size[0]} depth={frame.size[2]} /> : null}
        {selected && !coverOn ? <Internals device={device} size={frame.size} /> : null}
        {selected ? <PortHits device={device} size={frame.size} /> : null}
        {hovered || picked ? <Outline size={frame.size} /> : null}
        {clickable ? (
          <mesh
            onPointerDown={press.onPointerDown}
            onPointerUp={press.onPointerUp}
            onPointerOver={(event) => {
              event.stopPropagation();
              setHover({ kind: "device", id: device.id });
            }}
            onPointerOut={() => setHover(null)}
          >
            <boxGeometry args={[frame.size[0] + 0.05, frame.size[1] + 0.05, frame.size[2] + 0.05]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        ) : null}
      </group>
    </group>
  );
}

function Outline({ size }: { size: [number, number, number] }) {
  return (
    <mesh raycast={() => null}>
      <boxGeometry args={[size[0] * 1.06, size[1] * 1.06, size[2] * 1.08]} />
      <meshBasicMaterial color="#60a5fa" wireframe />
    </mesh>
  );
}

function Person({ seed }: { seed: string }) {
  const shirt = shirts[seed.charCodeAt(seed.length - 1) % shirts.length] ?? shirts[0];
  const skin = skins[seed.charCodeAt(0) % skins.length] ?? skins[0];
  const cloth = shirt;
  const tone = skin;
  return (
    <group>
      <mesh position={[0, -0.08, 0.02]} raycast={() => null}>
        <capsuleGeometry args={[0.14, 0.28, 4, 8]} />
        <meshStandardMaterial color={cloth} roughness={0.78} />
      </mesh>
      <mesh position={[-0.08, -0.28, 0.14]} rotation={[1.15, 0, 0.08]} raycast={() => null}>
        <capsuleGeometry args={[0.055, 0.18, 4, 6]} />
        <meshStandardMaterial color={cloth} roughness={0.8} />
      </mesh>
      <mesh position={[0.08, -0.28, 0.14]} rotation={[1.15, 0, -0.08]} raycast={() => null}>
        <capsuleGeometry args={[0.055, 0.18, 4, 6]} />
        <meshStandardMaterial color={cloth} roughness={0.8} />
      </mesh>
      <mesh position={[-0.08, -0.5, 0.2]} raycast={() => null}>
        <capsuleGeometry args={[0.045, 0.16, 4, 6]} />
        <meshStandardMaterial color={cloth} roughness={0.8} />
      </mesh>
      <mesh position={[0.08, -0.5, 0.2]} raycast={() => null}>
        <capsuleGeometry args={[0.045, 0.16, 4, 6]} />
        <meshStandardMaterial color={cloth} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.46, 0.02]} raycast={() => null}>
        <sphereGeometry args={[0.11, 16, 16]} />
        <meshStandardMaterial color={tone} roughness={0.58} />
      </mesh>
      <mesh position={[-0.18, 0.08, 0.1]} rotation={[1.2, 0, 0.35]} raycast={() => null}>
        <capsuleGeometry args={[0.035, 0.16, 4, 6]} />
        <meshStandardMaterial color={cloth} roughness={0.78} />
      </mesh>
      <mesh position={[0.18, 0.08, 0.1]} rotation={[1.2, 0, -0.35]} raycast={() => null}>
        <capsuleGeometry args={[0.035, 0.16, 4, 6]} />
        <meshStandardMaterial color={cloth} roughness={0.78} />
      </mesh>
      <mesh position={[-0.14, 0.02, 0.28]} rotation={[1.45, 0, 0.1]} raycast={() => null}>
        <capsuleGeometry args={[0.03, 0.14, 4, 6]} />
        <meshStandardMaterial color={tone} roughness={0.6} />
      </mesh>
      <mesh position={[0.14, 0.02, 0.28]} rotation={[1.45, 0, -0.1]} raycast={() => null}>
        <capsuleGeometry args={[0.03, 0.14, 4, 6]} />
        <meshStandardMaterial color={tone} roughness={0.6} />
      </mesh>
    </group>
  );
}

function Printer() {
  const body = coat("#f4f1ea", 0.12, 0.48);
  const cabinet = coat("#d7d2c8", 0.08, 0.62);
  return (
    <group>
      <RoundedBox args={[0.7, 0.7, 0.48]} position={[0, -0.16, 0]} radius={0.02} smoothness={2} raycast={() => null}>
        <meshStandardMaterial {...cabinet} />
      </RoundedBox>
      <RoundedBox args={[0.5, 0.24, 0.4]} position={[0, 0.32, -0.02]} radius={0.015} smoothness={2} raycast={() => null}>
        <meshStandardMaterial {...body} />
      </RoundedBox>
      <mesh position={[0, 0.2, 0.22]} raycast={() => null}>
        <boxGeometry args={[0.42, 0.04, 0.16]} />
        <meshStandardMaterial color="#ece8e1" roughness={0.55} />
      </mesh>
      <mesh position={[0.12, 0.36, 0.19]} raycast={() => null}>
        <boxGeometry args={[0.12, 0.05, 0.008]} />
        <meshStandardMaterial color="#0f172a" emissive="#38bdf8" emissiveIntensity={1.4} toneMapped={false} />
      </mesh>
    </group>
  );
}

function AccessPoint() {
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <cylinderGeometry args={[0.11, 0.11, 0.028, 20]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.35} metalness={0.08} />
      </mesh>
      <mesh position={[0, -0.01, 0]} raycast={() => null}>
        <sphereGeometry args={[0.012, 8, 8]} />
        <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={1.6} toneMapped={false} />
      </mesh>
    </group>
  );
}

function LaptopCart() {
  const metal = coat("#4b5563", 0.55, 0.4);
  return (
    <group>
      <mesh position={[0, 0.05, 0]} raycast={() => null}>
        <boxGeometry args={[0.62, 0.03, 0.4]} />
        <meshStandardMaterial {...metal} />
      </mesh>
      <mesh position={[0, 0.28, 0]} raycast={() => null}>
        <boxGeometry args={[0.62, 0.02, 0.4]} />
        <meshStandardMaterial {...metal} />
      </mesh>
      {[
        [-0.28, -0.18],
        [0.28, -0.18],
        [-0.28, 0.18],
        [0.28, 0.18],
      ].map(([x, z]) => (
        <mesh key={`${x}-${z}`} position={[x ?? 0, -0.22, z ?? 0]} raycast={() => null}>
          <boxGeometry args={[0.03, 0.5, 0.03]} />
          <meshStandardMaterial {...metal} />
        </mesh>
      ))}
      {[-0.12, 0.12].map((x) => (
        <group key={x} position={[x, 0.12, 0]}>
          <mesh raycast={() => null}>
            <boxGeometry args={[0.22, 0.012, 0.16]} />
            <meshStandardMaterial color="#1f2933" metalness={0.4} roughness={0.4} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Pdu() {
  return (
    <group>
      <RoundedBox args={[0.05, 1.86, 0.07]} radius={0.008} smoothness={2} raycast={() => null}>
        <meshStandardMaterial {...coat("#2a3036", 0.35, 0.48)} />
      </RoundedBox>
      {[-0.55, -0.25, 0.05, 0.35, 0.65].map((y) => (
        <mesh key={y} position={[0, y, 0.038]} raycast={() => null}>
          <boxGeometry args={[0.018, 0.022, 0.006]} />
          <meshStandardMaterial color="#111111" />
        </mesh>
      ))}
    </group>
  );
}

function FiberBox() {
  return (
    <group>
      <RoundedBox args={[0.46, 0.36, 0.1]} radius={0.012} smoothness={2} raycast={() => null}>
        <meshStandardMaterial {...coat("#3a424c", 0.4, 0.45)} />
      </RoundedBox>
      {[-0.14, -0.04, 0.06, 0.16].map((x) => (
        <mesh key={x} position={[x, 0.02, 0.055]} raycast={() => null}>
          <boxGeometry args={[0.04, 0.03, 0.008]} />
          <meshStandardMaterial color="#111827" emissive="#2dd4bf" emissiveIntensity={0.8} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function Crac({ reduced }: { reduced: boolean }) {
  const fan = useRef<Group>(null);
  useFrame((_, delta) => {
    if (reduced || !fan.current) return;
    fan.current.rotation.z += delta * 1.4;
  });
  return (
    <group>
      <RoundedBox args={[0.6, 2, 1.07]} radius={0.02} smoothness={2} raycast={() => null}>
        <meshStandardMaterial {...coat("#d5dbe1", 0.35, 0.42)} />
      </RoundedBox>
      <group ref={fan} position={[0, 0.2, 0.54]}>
        <mesh raycast={() => null}>
          <cylinderGeometry args={[0.22, 0.22, 0.04, 12]} />
          <meshStandardMaterial color="#9aa3ad" />
        </mesh>
      </group>
    </group>
  );
}

function Kiosk() {
  return (
    <group>
      <mesh position={[0, -0.25, 0]} raycast={() => null}>
        <boxGeometry args={[0.36, 0.9, 0.28]} />
        <meshStandardMaterial {...coat("#e7e2d8", 0.08, 0.6)} />
      </mesh>
      <mesh position={[0, 0.35, 0.02]} raycast={() => null}>
        <boxGeometry args={[0.4, 0.32, 0.04]} />
        <meshStandardMaterial color="#121416" />
      </mesh>
      <mesh position={[0, 0.35, 0.045]} raycast={() => null}>
        <planeGeometry args={[0.34, 0.24]} />
        <meshStandardMaterial color="#dbeafe" emissive="#bfdbfe" emissiveIntensity={2} toneMapped={false} />
      </mesh>
    </group>
  );
}

function BadgeReader() {
  return (
    <group>
      <RoundedBox args={[0.12, 0.18, 0.04]} radius={0.008} smoothness={2} raycast={() => null}>
        <meshStandardMaterial {...coat("#1f2933", 0.3, 0.45)} />
      </RoundedBox>
      <mesh position={[0, 0.02, 0.024]} raycast={() => null}>
        <boxGeometry args={[0.06, 0.04, 0.006]} />
        <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={1.5} toneMapped={false} />
      </mesh>
    </group>
  );
}

function SecureCabinet() {
  return (
    <group>
      <RoundedBox args={[0.48, 1.28, 0.42]} radius={0.02} smoothness={2} raycast={() => null}>
        <meshStandardMaterial {...coat("#4b5563", 0.25, 0.5)} />
      </RoundedBox>
      <mesh position={[0.16, 0.05, 0.22]} raycast={() => null}>
        <boxGeometry args={[0.04, 0.08, 0.02]} />
        <meshStandardMaterial color="#d6d3d1" metalness={0.7} roughness={0.3} />
      </mesh>
    </group>
  );
}

function DeskPhone() {
  return (
    <group>
      <RoundedBox args={[0.16, 0.04, 0.12]} radius={0.008} smoothness={2} raycast={() => null}>
        <meshStandardMaterial {...coat("#1f2937", 0.2, 0.5)} />
      </RoundedBox>
      <mesh position={[0.02, 0.04, -0.01]} rotation={[-0.4, 0, 0]} raycast={() => null}>
        <boxGeometry args={[0.05, 0.02, 0.14]} />
        <meshStandardMaterial color="#111827" />
      </mesh>
      <mesh position={[-0.04, 0.025, 0.02]} raycast={() => null}>
        <boxGeometry args={[0.03, 0.008, 0.02]} />
        <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.2} toneMapped={false} />
      </mesh>
    </group>
  );
}

function WallDisplay() {
  return (
    <group>
      <mesh raycast={() => null}>
        <boxGeometry args={[1.36, 0.76, 0.04]} />
        <meshStandardMaterial color="#121416" metalness={0.3} roughness={0.45} />
      </mesh>
      <mesh position={[0, 0, 0.024]} raycast={() => null}>
        <planeGeometry args={[1.24, 0.66]} />
        <meshStandardMaterial color="#dbeafe" emissive="#93c5fd" emissiveIntensity={2.1} toneMapped={false} />
      </mesh>
    </group>
  );
}

function ConferenceBar() {
  return (
    <group>
      <mesh raycast={() => null}>
        <boxGeometry args={[0.66, 0.05, 0.08]} />
        <meshStandardMaterial {...coat("#111827", 0.35, 0.4)} />
      </mesh>
      <mesh position={[0, 0.04, 0]} raycast={() => null}>
        <sphereGeometry args={[0.025, 12, 12]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0, -0.01, 0.08]} raycast={() => null}>
        <cylinderGeometry args={[0.08, 0.08, 0.03, 16]} />
        <meshStandardMaterial {...coat("#334155", 0.2, 0.5)} />
      </mesh>
    </group>
  );
}

function PresentationPuck() {
  return (
    <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
      <cylinderGeometry args={[0.06, 0.06, 0.03, 16]} />
      <meshStandardMaterial {...coat("#f8fafc", 0.15, 0.4)} emissive="#60a5fa" emissiveIntensity={0.4} toneMapped={false} />
    </mesh>
  );
}

function ConferenceTable() {
  const top = coat("#efe6d6", 0.08, 0.55);
  const leg = coat("#2a2e33", 0.3, 0.5);
  return (
    <group>
      <RoundedBox args={[2.2, 0.05, 1.05]} position={[0, 0.28, 0]} radius={0.02} smoothness={2} raycast={() => null}>
        <meshStandardMaterial {...top} />
      </RoundedBox>
      {[
        [-0.9, -0.35],
        [0.9, -0.35],
        [-0.9, 0.35],
        [0.9, 0.35],
      ].map(([x, z]) => (
        <mesh key={`${x}-${z}`} position={[x ?? 0, -0.05, z ?? 0]} raycast={() => null}>
          <boxGeometry args={[0.06, 0.6, 0.06]} />
          <meshStandardMaterial {...leg} />
        </mesh>
      ))}
      {[-0.84, -0.28, 0.28, 0.84].map((x) => (
        <group key={x}>
          <mesh position={[x, -0.02, 0.78]} raycast={() => null}>
            <boxGeometry args={[0.42, 0.06, 0.42]} />
            <meshStandardMaterial {...leg} />
          </mesh>
          <mesh position={[x, -0.02, -0.78]} raycast={() => null}>
            <boxGeometry args={[0.42, 0.06, 0.42]} />
            <meshStandardMaterial {...leg} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function SensorPanel({ role }: { role: string }) {
  const fire = role.toLowerCase().includes("fire");
  return (
    <mesh raycast={() => null}>
      <boxGeometry args={fire ? [0.34, 0.46, 0.08] : [0.1, 0.08, 0.03]} />
      <meshStandardMaterial color={fire ? "#b91c1c" : "#1f2937"} roughness={0.45} />
    </mesh>
  );
}

function Generator() {
  return (
    <group>
      <mesh position={[0, -0.35, 0]} raycast={() => null}>
        <boxGeometry args={[2.4, 1.4, 1.35]} />
        <meshStandardMaterial color="#c5ccd2" metalness={0.35} roughness={0.45} />
      </mesh>
      <mesh position={[0.72, 0.55, 0.28]} raycast={() => null}>
        <cylinderGeometry args={[0.11, 0.14, 1.15, 10]} />
        <meshStandardMaterial color="#3e444c" metalness={0.5} roughness={0.4} />
      </mesh>
    </group>
  );
}

function TransferSwitch() {
  return (
    <mesh raycast={() => null}>
      <boxGeometry args={[0.82, 1.7, 0.46]} />
      <meshStandardMaterial color="#d5d8dc" metalness={0.25} roughness={0.4} />
    </mesh>
  );
}

function Condenser() {
  return (
    <group>
      <mesh position={[0, -0.12, 0]} raycast={() => null}>
        <boxGeometry args={[1.5, 0.85, 1.15]} />
        <meshStandardMaterial color="#c9d0d6" metalness={0.4} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.42, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <cylinderGeometry args={[0.38, 0.38, 0.08, 12]} />
        <meshStandardMaterial color="#8b949e" metalness={0.3} roughness={0.4} />
      </mesh>
    </group>
  );
}

function Transformer() {
  return (
    <group>
      <mesh position={[0, -0.1, 0]} raycast={() => null}>
        <boxGeometry args={[1.35, 1.25, 1.1]} />
        <meshStandardMaterial color="#8d9298" metalness={0.45} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.72, 0]} raycast={() => null}>
        <cylinderGeometry args={[0.16, 0.2, 0.28, 8]} />
        <meshStandardMaterial color="#5c636b" metalness={0.5} roughness={0.35} />
      </mesh>
    </group>
  );
}

function UpsCabinet() {
  return (
    <mesh position={[0, 0.7, 0]} raycast={() => null}>
      <boxGeometry args={[0.62, 1.4, 0.7]} />
      <meshStandardMaterial color="#1c1f24" roughness={0.5} metalness={0.2} />
    </mesh>
  );
}

function WallPatch() {
  return (
    <mesh raycast={() => null}>
      <boxGeometry args={[0.46, 0.08, 0.04]} />
      <meshStandardMaterial color="#1f2937" roughness={0.5} />
    </mesh>
  );
}

function VerticalManager() {
  return (
    <group>
      <mesh raycast={() => null}>
        <boxGeometry args={[0.15, 2.1, 0.2]} />
        <meshStandardMaterial color="#1a1e24" roughness={0.55} />
      </mesh>
      {Array.from({ length: 14 }, (_, index) => (
        <mesh key={index} position={[0, -0.95 + index * 0.14, 0.11]} raycast={() => null}>
          <boxGeometry args={[0.12, 0.035, 0.04]} />
          <meshStandardMaterial color="#2c333c" />
        </mesh>
      ))}
    </group>
  );
}

function SpareGear({ device }: { device: Device }) {
  const boxed = device.role.toLowerCase().includes("monitor") || device.role.toLowerCase().includes("laptop");
  return (
    <group>
      <mesh raycast={() => null}>
        <boxGeometry args={boxed ? [0.42, 0.28, 0.32] : [0.4, 0.08, 0.28]} />
        <meshStandardMaterial {...coat(boxed ? "#c4b49a" : "#2c333b", boxed ? 0.05 : 0.35, 0.55)} />
      </mesh>
      {boxed ? null : (
        <mesh position={[0, 0.03, 0.15]} raycast={() => null}>
          <boxGeometry args={[0.28, 0.02, 0.01]} />
          <meshStandardMaterial color="#60a5fa" emissive="#60a5fa" emissiveIntensity={0.6} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

function VideoWall() {
  const modes: DashboardKind[] = ["map", "cpu", "bandwidth", "alerts", "security", "summary"];
  return (
    <group>
      <mesh raycast={() => null}>
        <boxGeometry args={[2.16, 1.12, 0.06]} />
        <meshStandardMaterial {...coat("#14181d", 0.3, 0.5)} />
      </mesh>
      {modes.map((mode, index) => {
        const column = index % 3;
        const row = Math.floor(index / 3);
        return (
          <group key={mode} position={[-0.7 + column * 0.7, 0.26 - row * 0.52, 0.034]}>
            <mesh raycast={() => null}>
              <boxGeometry args={[0.64, 0.46, 0.012]} />
              <meshStandardMaterial color="#0b0d10" metalness={0.2} roughness={0.45} />
            </mesh>
            <group position={[0, 0, 0.008]}>
              <Dashboard kind={mode} width={0.6} height={0.42} />
            </group>
          </group>
        );
      })}
    </group>
  );
}

export function MarkerField() {
  const { env, device, quality, reduced, suspended } = useWorkplace();
  const mesh = useRef<InstancedMesh>(null);
  const items = useMemo(() => {
    const leds: { position: [number, number, number]; color: string; phase: number; speed: number }[] = [];
    const ports: [number, number, number][] = [];
    for (const item of env.config.devices) {
      if (item.id === device?.id) continue;
      const frame = deviceFrame(env.config, item);
      if (item.ports.length > 0) {
        const led = worldPoint(frame, [frame.size[0] * 0.32, frame.size[1] * 0.22, frame.size[2] / 2 + 0.02]);
        leds.push({ position: led, color: "#22c55e", phase: item.id.length, speed: 1.4 + (item.id.length % 5) * 0.35 });
      }
      for (const port of item.ports) {
        if (ports.length > 700) break;
        ports.push(worldPoint(frame, portLocal(item, port, frame.size)));
      }
    }
    return { leds, ports };
  }, [device?.id, env.config]);

  useEffect(() => {
    const current = mesh.current;
    if (!current) return;
    items.leds.forEach((led, index) => {
      dummy.position.set(led.position[0], led.position[1], led.position[2]);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      current.setMatrixAt(index, dummy.matrix);
      color.set(led.color);
      current.setColorAt(index, color);
    });
    current.count = items.leds.length;
    current.instanceMatrix.needsUpdate = true;
    if (current.instanceColor) current.instanceColor.needsUpdate = true;
  }, [items.leds]);

  useFrame(({ clock }) => {
    const current = mesh.current;
    if (suspended || !current?.instanceColor) return;
    const blink = quality === "high" && !reduced;
    items.leds.forEach((led, index) => {
      const on = !blink || Math.sin(clock.elapsedTime * led.speed + led.phase) > 0.15;
      color.set(led.color);
      if (!on) color.multiplyScalar(0.25);
      current.setColorAt(index, color);
    });
    current.instanceColor.needsUpdate = true;
  });

  return (
    <group>
      {items.leds.length > 0 ? (
        <instancedMesh ref={mesh} args={[undefined, undefined, items.leds.length]} raycast={() => null}>
          <boxGeometry args={[0.012, 0.008, 0.008]} />
          <meshBasicMaterial toneMapped={false} />
        </instancedMesh>
      ) : null}
      <PortDots positions={items.ports} />
    </group>
  );
}

function PortDots({ positions }: { positions: [number, number, number][] }) {
  const mesh = useRef<InstancedMesh>(null);
  useEffect(() => {
    const current = mesh.current;
    if (!current) return;
    positions.forEach((position, index) => {
      dummy.position.set(position[0], position[1], position[2]);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      current.setMatrixAt(index, dummy.matrix);
    });
    current.count = positions.length;
    current.instanceMatrix.needsUpdate = true;
  }, [positions]);
  if (positions.length === 0) return null;
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, positions.length]} raycast={() => null}>
      <boxGeometry args={[0.012, 0.008, 0.012]} />
      <meshStandardMaterial color="#1b2128" metalness={0.4} roughness={0.45} />
    </instancedMesh>
  );
}

export function frameLabel(frame: Frame) {
  return frame;
}
