"use client";

/**
 * The 3D stage and interaction kit for "place and inspect" projects. The place itself is built from the
 * Agent HQ building kit (`components/scenes/office-kit.tsx`), and the stage frames it the way HQ is
 * framed: the same lens, the same tilt from the front, the same light and renderer settings.
 * Units are metres: x east, z south (towards the camera), y up.
 */

import { Component, Suspense, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ComponentRef, ReactNode, Ref } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { MapControls, useCursor } from "@react-three/drei";
import { BoxGeometry, DoubleSide, EdgesGeometry, Raycaster, Vector2 } from "three";
import type { DirectionalLight, Group, Mesh, MeshStandardMaterial, Object3D, PerspectiveCamera } from "three";
import type { ThreeEvent } from "@react-three/fiber";
import { DAY_SKY, OfficeEnvironment, SHADOW_LAYER, VIEW_FOV, VIEW_TILT, WALL_H, setUpRenderer, useTextTexture } from "@/components/scenes/office-kit";

export type V3 = [number, number, number];

/* ---------- interaction ---------- */

/** A box outline, for hover and selection. Centre and size in the parent group's space. */
export function Outline({ center, size, color }: { center: V3; size: V3; color: string }) {
  const geometry = useMemo(() => new EdgesGeometry(new BoxGeometry(size[0], size[1], size[2])), [size]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <lineSegments position={center} geometry={geometry}>
      <lineBasicMaterial color={color} toneMapped={false} />
    </lineSegments>
  );
}

/**
 * Makes everything inside it a button of the scene. It highlights on hover or keyboard focus, and reports
 * clicks. `size` and `center` describe the highlight box.
 */
export function Interactive({
  id,
  label,
  center,
  size,
  selected,
  highlighted,
  onActivate,
  onHover,
  children,
}: {
  id: string;
  label: string;
  center: V3;
  size: V3;
  selected: boolean;
  /** True while a keyboard user has the matching button focused. */
  highlighted: boolean;
  onActivate: (id: string) => void;
  onHover: (label: string | null) => void;
  children: ReactNode;
}) {
  const [hovered, setHovered] = useState(false);
  useCursor(hovered);
  const on = hovered || highlighted;
  return (
    <group
      onClick={(event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation();
        onActivate(id);
      }}
      onPointerOver={(event: ThreeEvent<PointerEvent>) => {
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
      {/* an invisible box so thin objects are easy to hit */}
      <mesh position={center}>
        <boxGeometry args={size} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {selected || on ? <Outline center={center} size={size} color={selected ? "#2563eb" : "#38bdf8"} /> : null}
    </group>
  );
}

/** A bobbing arrow over something the learner should click next. */
export function Beacon({ position, color = "#f59e0b" }: { position: V3; color?: string }) {
  const arrow = useRef<Group>(null);
  const ring = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (arrow.current) arrow.current.position.y = position[1] + Math.sin(t * 3) * 0.08;
    if (ring.current) {
      const scale = 1 + ((t * 0.9) % 1) * 0.9;
      ring.current.scale.set(scale, scale, scale);
      (ring.current.material as MeshStandardMaterial).opacity = 0.7 * (1 - ((t * 0.9) % 1));
    }
  });
  return (
    <group>
      <group ref={arrow} position={position}>
        <mesh rotation-x={Math.PI}>
          <coneGeometry args={[0.16, 0.34, 16]} />
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.28, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 0.26, 8]} />
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
      </group>
      <mesh ref={ring} position={[position[0], 0.03, position[2]]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.4, 0.5, 32]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1} transparent opacity={0.6} depthWrite={false} side={DoubleSide} />
      </mesh>
    </group>
  );
}

/** A floating text label above an object, for the learner's own findings. */
export function FloatLabel({ position, text, color }: { position: V3; text: string; color: string }) {
  const texture = useTextTexture(text, "#ffffff", color, 256, 64, "bold 34px system-ui, sans-serif");
  const sprite = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (sprite.current) sprite.current.position.y = position[1] + Math.sin(clock.elapsedTime * 1.5) * 0.04;
  });
  return (
    <group ref={sprite} position={position}>
      <sprite scale={[1.5, 0.38, 1]}>
        <spriteMaterial map={texture} toneMapped={false} depthTest={false} />
      </sprite>
    </group>
  );
}

/**
 * A drop target: a glowing marker where a held item can go. `hit` meshes are what drops are tested against.
 * `bare` keeps only the invisible target, for scenes that show their drop spots another way (pins).
 */
export function SlotMarker({ id, position, active, onChoose, onHover, bare = false }: { id: string; position: V3; active: boolean; onChoose: (id: string) => void; onHover: (id: string | null) => void; bare?: boolean }) {
  const pulse = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (pulse.current) {
      const scale = active ? 1.25 : 1 + Math.sin(clock.elapsedTime * 4) * 0.08;
      pulse.current.scale.set(scale, scale, scale);
    }
  });
  return (
    <group position={position}>
      {/* a generous invisible target around the marker, so a drop does not have to be exact */}
      <mesh
        userData={{ slotHit: id }}
        onClick={(event: ThreeEvent<MouseEvent>) => {
          event.stopPropagation();
          onChoose(id);
        }}
        onPointerOver={(event: ThreeEvent<PointerEvent>) => {
          event.stopPropagation();
          onHover(id);
        }}
        onPointerOut={() => onHover(null)}
      >
        <sphereGeometry args={[0.5, 12, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {bare ? null : (
        <>
          <mesh ref={pulse}>
            <sphereGeometry args={[0.2, 20, 14]} />
            <meshStandardMaterial color={active ? "#22c55e" : "#38bdf8"} emissive={active ? "#22c55e" : "#38bdf8"} emissiveIntensity={active ? 1.2 : 0.7} transparent opacity={active ? 0.65 : 0.45} depthWrite={false} />
          </mesh>
          <mesh rotation-x={Math.PI / 2}>
            <torusGeometry args={[0.3, 0.015, 8, 40]} />
            <meshBasicMaterial color={active ? "#22c55e" : "#38bdf8"} toneMapped={false} />
          </mesh>
        </>
      )}
    </group>
  );
}

/* ---------- stage ---------- */

export type StageHandle = {
  /** The id of the slot marker under a screen point, or null. Used when an item is dropped from the tray. */
  pickSlot: (clientX: number, clientY: number) => string | null;
};

function Bridge({ handle }: { handle: Ref<StageHandle> }) {
  const { gl, camera, scene } = useThree();
  const raycaster = useMemo(() => new Raycaster(), []);
  useImperativeHandle(
    handle,
    () => ({
      pickSlot(clientX, clientY) {
        const rect = gl.domElement.getBoundingClientRect();
        if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
        raycaster.setFromCamera(new Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1), camera);
        const hits: Object3D[] = [];
        scene.traverse((object) => {
          if (object.userData.slotHit) hits.push(object);
        });
        const found = raycaster.intersectObjects(hits, false)[0];
        return found ? (found.object.userData.slotHit as string) : null;
      },
    }),
    [gl, camera, scene, raycaster],
  );
  return null;
}

/** From the view target towards the camera: HQ's view, from the front and above. */
const VIEW_DIRECTION: V3 = [0, Math.sin(VIEW_TILT), Math.cos(VIEW_TILT)];

type MapLike = { target: { x: number; z: number; set: (x: number, y: number, z: number) => void }; object: { position: { x: number; z: number } }; maxDistance: number; update: () => void };

/**
 * Moves the camera back just far enough for the whole building, `size` metres, to fill the view, on any
 * screen shape. The same fit HQ uses for its building, with `margin` metres of room all round.
 */
function FitCamera({ size, target, margin }: { size: [number, number]; target: V3; margin: number }) {
  const screen = useThree((state) => state.size);
  const get = useThree((state) => state.get);
  useLayoutEffect(() => {
    const { camera, controls } = get();
    const lens = camera as PerspectiveCamera;
    const halfV = Math.tan(((VIEW_FOV / 2) * Math.PI) / 180);
    const halfH = halfV * (screen.width / Math.max(1, screen.height));
    // the building's width; its depth and walls are foreshortened by the tilt
    const across = (size[0] + margin) / 2 / halfH;
    const down = (size[1] * Math.sin(VIEW_TILT) + WALL_H * Math.cos(VIEW_TILT) + margin) / 2 / halfV;
    // the near (south) edge is closer and looks wider than the middle, so leave a little room
    const distance = Math.max(across, down) * 1.12;
    lens.fov = VIEW_FOV;
    lens.position.set(target[0] + VIEW_DIRECTION[0] * distance, target[1] + VIEW_DIRECTION[1] * distance, target[2] + VIEW_DIRECTION[2] * distance);
    lens.lookAt(target[0], target[1], target[2]);
    lens.updateProjectionMatrix();
    const map = controls as unknown as MapLike | null;
    if (map) {
      map.target.set(target[0], target[1], target[2]);
      map.maxDistance = distance * 1.15;
      map.update();
    }
  }, [get, screen.width, screen.height, size, target, margin]);
  return null;
}

/** Left-drag moves around the floor and scroll zooms, as in HQ; the angle stays fixed and the view stays on the building. */
function PanControls({ size, target }: { size: [number, number]; target: V3 }) {
  const controls = useRef<ComponentRef<typeof MapControls>>(null);
  const keepInside = useCallback(() => {
    const current = controls.current as unknown as MapLike | null;
    if (!current) return;
    const { target: aim, object } = current;
    const x = Math.min(size[0], Math.max(0, aim.x));
    const z = Math.min(size[1], Math.max(0, aim.z));
    const dx = x - aim.x;
    const dz = z - aim.z;
    if (dx === 0 && dz === 0) return;
    aim.x = x;
    aim.z = z;
    object.position.x += dx;
    object.position.z += dz;
  }, [size]);
  return (
    <MapControls
      ref={controls}
      makeDefault
      target={target}
      enableRotate={false}
      enableDamping
      dampingFactor={0.12}
      screenSpacePanning={false}
      minDistance={7}
      maxDistance={60}
      zoomSpeed={1.2}
      onChange={keepInside}
    />
  );
}

/**
 * HQ's daylight at midday: the same light-panel environment, sky light, sun and office lamps. The
 * roof and the cut-away walls cast shadows (they are on the shadow layer), so sun only comes in at
 * the windows.
 */
function Daylight({ size }: { size: [number, number] }) {
  const sun = useRef<DirectionalLight>(null);
  const aim = useRef<Object3D>(null);
  const [cx, cz] = [size[0] / 2, size[1] / 2];
  useEffect(() => {
    if (!sun.current) return;
    sun.current.shadow.camera.layers.enable(SHADOW_LAYER);
    if (aim.current) sun.current.target = aim.current;
  }, []);
  // early afternoon, high in the south-west: the direction HQ's sun has then
  const [up, around] = [1.0, 3.6];
  const direction: V3 = [Math.sin(around) * Math.cos(up), Math.sin(up), -Math.cos(around) * Math.cos(up)];
  const reach = Math.max(size[0], size[1]) / 2 + 6;
  const lamps: [number, number][] = [
    [cx - size[0] / 4, cz - size[1] / 4],
    [cx + size[0] / 4, cz - size[1] / 4],
    [cx - size[0] / 4, cz + size[1] / 4],
    [cx + size[0] / 4, cz + size[1] / 4],
  ];
  return (
    <>
      <color attach="background" args={[DAY_SKY]} />
      <OfficeEnvironment intensity={0.35} />
      <hemisphereLight args={["#eef5ff", "#d6c3a5", 1.25]} />
      <directionalLight
        ref={sun}
        position={[cx + direction[0] * 45, direction[1] * 45, cz + direction[2] * 45]}
        intensity={3.4}
        color="#fff4e2"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-reach}
        shadow-camera-right={reach}
        shadow-camera-top={reach}
        shadow-camera-bottom={-reach}
        shadow-camera-near={1}
        shadow-camera-far={100}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <object3D ref={aim} position={[cx, 0, cz]} />
      {lamps.map(([x, z]) => (
        <pointLight key={`${x}${z}`} position={[x, 3.4, z]} intensity={1.5} distance={11} decay={1.7} color="#ffe6c4" />
      ))}
    </>
  );
}

class StageBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/**
 * The 3D stage: HQ's camera (the same lens and tilt, fitted to the building), HQ's light and renderer,
 * and HQ's map controls (drag to move, scroll to zoom). `size` is the building's footprint in metres
 * (x, z), from the origin. Children are the building and what is in it.
 */
export function Stage({ size, handle, children, onBackground, label }: { size: [number, number]; handle: Ref<StageHandle>; children: ReactNode; onBackground?: () => void; label: string }) {
  // a little south of the middle, so the building sits clear of the task line over the top of the view
  const target = useMemo<V3>(() => [size[0] / 2, 0, size[1] / 2 + 0.4], [size]);
  return (
    <div className="h-full w-full" role="img" aria-label={label}>
      <StageBoundary fallback={<p className="p-4 text-sm text-muted">The 3D view could not start in this browser. Use the list of objects and spots below the scene to do the same things.</p>}>
        <Canvas shadows dpr={[1, 1.5]} camera={{ fov: VIEW_FOV, near: 0.5, far: 300, position: [size[0] / 2, 30, size[1] + 25] }} onPointerMissed={() => onBackground?.()} onCreated={({ gl }) => setUpRenderer(gl)}>
          <Daylight size={size} />
          <PanControls size={size} target={target} />
          <FitCamera size={size} target={target} margin={2} />
          <Bridge handle={handle} />
          <Suspense fallback={null}>{children}</Suspense>
        </Canvas>
      </StageBoundary>
    </div>
  );
}
