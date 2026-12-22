"use client";

/**
 * The stage for the HackLynx office kit inside one React Three Fiber canvas: the kit's office, its
 * lights, its orthographic camera and limits, its wall cut-aways, and its numbered pins. This is the
 * kit's `viewer.js` behaviour, adapted so the project draws its own clickable things and drop spots
 * into the same scene. The project's world runs from 0 to 14 (x) and 0 to 10 (z); the kit is centred
 * on the origin, so it sits at `OFFICE_OFFSET`.
 */

import { Component, Suspense, createContext, useContext, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode, Ref } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { DirectionalLight, HemisphereLight, MathUtils, OrthographicCamera, PCFShadowMap, Raycaster, Vector2, Vector3 } from "three";
import type { Camera, Group, Object3D, Scene, WebGLRenderer } from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { V3 } from "@/components/scenes/kit3d";
import { createOffice, disposeOffice, wallHidden } from "./office";
import styles from "./office.module.css";

/** Where the kit's origin sits in the project's world. */
export const OFFICE_OFFSET: V3 = [7, 0, 5];
const [OX, OY, OZ] = OFFICE_OFFSET;
const MIN_ZOOM = 0.54;
const MAX_ZOOM = 5;
/** Room kept clear of the office on the left or top, in pixels, for a card drawn over the view. */
export type OfficeReserve = { left: number; top: number };
const NO_RESERVE: OfficeReserve = { left: 0, top: 0 };

/** Building bounds the view may pan within. */
const BOUNDS = { x: [0, 14], y: [0, 3], z: [0, 10] } as const;

export type OfficeStageHandle = {
  /** The id of the drop spot under a screen point, or null. Used when an item is dragged in from the tray. */
  pickSlot: (clientX: number, clientY: number) => string | null;
  zoom: (factor: number) => void;
  /** Back to the opening view. */
  reset: () => void;
};

export type OfficePin = {
  id: string;
  /** What the pin shows: its number. */
  text: string;
  label: string;
  at: V3;
  tone: "todo" | "done";
  active?: boolean;
};

/**
 * Everything three.js that the stage keeps between frames: the office, its lights, the camera, the
 * orbit controls, the wall followers and the pins. Plain mutable objects, kept out of React's state.
 */
class OfficeRig {
  office = createOffice();
  lens = new OrthographicCamera(-10, 10, 6, -6, 0.1, 120);
  // the kit's light: a warm sun from the north-west, a cool fill and a warm sky
  sun = new DirectionalLight(0xffe2bd, 2.28);
  fill = new DirectionalLight(0xe2eaff, 0.85);
  sky = new HemisphereLight(0xfff6ef, 0xf2d8c7, 1.64);
  private orbit: OrbitControlsImpl | null = null;
  private followers = new Map<Object3D, string>();
  private pins: OfficePin[] = [];
  private pinEls = new Map<string, HTMLButtonElement>();
  private width = 1;
  private height = 1;
  private dir = new Vector3();
  private point = new Vector3();
  private raycaster = new Raycaster();

  constructor() {
    // the camera is framed by hand, not by the canvas
    (this.lens as OrthographicCamera & { manual?: boolean }).manual = true;
    this.lens.position.set(OX + 7, OY + 20, OZ + 25);
    this.sun.position.set(-9, 12, -6);
    this.sun.castShadow = true;
    Object.assign(this.sun.shadow.camera, { left: -10, right: 10, bottom: -10, top: 10, near: 0.1, far: 40 });
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.00018;
    this.sun.shadow.normalBias = 0.018;
    this.fill.position.set(3, 7, 9);
  }

  /** The orbit controls, once made: the first time, the view starts at the kit's opening view. */
  attach(orbit: OrbitControlsImpl | null) {
    if (!orbit || orbit === this.orbit) return;
    this.orbit = orbit;
    this.reset();
  }

  follow(wall: string, object: Object3D) {
    this.followers.set(object, wall);
    return () => {
      this.followers.delete(object);
    };
  }

  setPins(pins: OfficePin[]) {
    this.pins = pins;
  }

  setPinElement(id: string, element: HTMLButtonElement | null) {
    if (element) this.pinEls.set(id, element);
    else this.pinEls.delete(id);
  }

  /**
   * The kit's framing: the office fills the view on any screen shape. `reserve` keeps a band on the left
   * or top clear for a card, and the office is fitted into the rest.
   */
  frame(width: number, height: number, reserve: OfficeReserve) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    const left = Math.min(reserve.left, this.width * 0.6);
    const top = Math.min(reserve.top, this.height * 0.6);
    const usableW = this.width - left;
    const usableH = this.height - top;
    const tall = Math.max(12.95, (17.65 * usableH) / usableW);
    const unit = tall / usableH;
    const wide = usableW * unit;
    Object.assign(this.lens, { left: -wide / 2 - left * unit, right: wide / 2, top: tall / 2 + top * unit, bottom: -tall / 2 });
    this.lens.updateProjectionMatrix();
  }

  reset() {
    this.lens.position.set(OX + 7, OY + 20, OZ + 25);
    this.lens.zoom = 1;
    this.lens.updateProjectionMatrix();
    if (this.orbit) {
      this.orbit.target.set(OX, OY + 1, OZ);
      this.orbit.update();
    }
  }

  zoom(factor: number) {
    this.lens.zoom = MathUtils.clamp(this.lens.zoom * factor, MIN_ZOOM, MAX_ZOOM);
    this.lens.updateProjectionMatrix();
  }

  /** Keeps the view on the building while panning. */
  keepInside() {
    const aim = this.orbit?.target;
    if (!aim) return;
    const x = MathUtils.clamp(aim.x, BOUNDS.x[0], BOUNDS.x[1]);
    const y = MathUtils.clamp(aim.y, BOUNDS.y[0], BOUNDS.y[1]);
    const z = MathUtils.clamp(aim.z, BOUNDS.z[0], BOUNDS.z[1]);
    if (x === aim.x && y === aim.y && z === aim.z) return;
    this.lens.position.x += x - aim.x;
    this.lens.position.y += y - aim.y;
    this.lens.position.z += z - aim.z;
    aim.set(x, y, z);
  }

  pickSlot(gl: WebGLRenderer, scene: Scene, camera: Camera, clientX: number, clientY: number) {
    const rect = gl.domElement.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
    this.raycaster.setFromCamera(new Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1), camera);
    const hits: Object3D[] = [];
    scene.traverse((object) => {
      if (object.userData.slotHit) hits.push(object);
    });
    const found = this.raycaster.intersectObjects(hits, false)[0];
    return found ? (found.object.userData.slotHit as string) : null;
  }

  /** Every frame: the wall cut-aways, and the pins. */
  tick() {
    const orbit = this.orbit;
    if (!orbit) return;
    // cut away the walls between the camera and the room, and what hangs on them
    this.dir.copy(this.lens.position).sub(orbit.target).normalize();
    const hidden = new Set<string>();
    for (const group of this.office.children) {
      group.visible = !wallHidden(group.name, this.dir);
      if (!group.visible) hidden.add(group.name);
    }
    this.followers.forEach((wall, object) => {
      object.visible = !hidden.has(wall);
    });
    // pins follow their points on screen
    for (const pin of this.pins) {
      const element = this.pinEls.get(pin.id);
      if (!element) continue;
      this.point.set(pin.at[0], pin.at[1], pin.at[2]).project(this.lens);
      element.style.left = `${((1 + this.point.x) * this.width) / 2}px`;
      element.style.top = `${((1 - this.point.y) * this.height) / 2}px`;
    }
  }

  dispose() {
    disposeOffice(this.office);
    this.sun.shadow.dispose();
  }
}

/* ---------- walls that hide with the cut-aways ---------- */

const RigContext = createContext<OfficeRig | null>(null);

/** Things fixed to one of the kit's walls (a door, a camera, a sign): they hide when that wall is cut away. */
export function OnWall({ wall, children }: { wall: string; children: ReactNode }) {
  const rig = useContext(RigContext);
  const group = useRef<Group>(null);
  useLayoutEffect(() => (rig && group.current ? rig.follow(wall, group.current) : undefined), [rig, wall]);
  return <group ref={group}>{children}</group>;
}

/* ---------- inside the canvas ---------- */

function RigView({ rig, handle, reserve, children }: { rig: OfficeRig; handle: Ref<OfficeStageHandle>; reserve: OfficeReserve; children: ReactNode }) {
  const size = useThree((state) => state.size);
  const setThree = useThree((state) => state.set);
  const { gl, scene } = useThree();
  useLayoutEffect(() => setThree({ camera: rig.lens }), [setThree, rig]);
  useLayoutEffect(() => rig.frame(size.width, size.height, reserve), [rig, size.width, size.height, reserve]);
  useEffect(() => () => rig.dispose(), [rig]);
  useImperativeHandle(
    handle,
    () => ({
      pickSlot: (clientX, clientY) => rig.pickSlot(gl, scene, rig.lens, clientX, clientY),
      zoom: (factor) => rig.zoom(factor),
      reset: () => rig.reset(),
    }),
    [rig, gl, scene],
  );
  useFrame(() => rig.tick());
  return (
    <>
      <OrbitControls
        ref={(controls: OrbitControlsImpl | null) => rig.attach(controls)}
        camera={rig.lens}
        makeDefault
        enableDamping={false}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        minPolarAngle={0.09}
        maxPolarAngle={1.28}
        rotateSpeed={0.68}
        onChange={() => rig.keepInside()}
      />
      <group position={OFFICE_OFFSET}>
        <primitive object={rig.office} />
        <primitive object={rig.sun} />
        <primitive object={rig.sun.target} />
        <primitive object={rig.fill} />
        <primitive object={rig.fill.target} />
        <primitive object={rig.sky} />
      </group>
      <Suspense fallback={null}>{children}</Suspense>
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
 * The office in a canvas, on the kit's dark background, with its numbered pins over it. Children are the
 * project's own things, in project coordinates (0..14 by 0..10). It fills its nearest positioned parent.
 */
export function OfficeStage({
  handle,
  pins,
  onPin,
  onPinFocus,
  onBackground,
  label,
  reserve = NO_RESERVE,
  children,
}: {
  handle: Ref<OfficeStageHandle>;
  pins: OfficePin[];
  onPin: (id: string) => void;
  onPinFocus?: (id: string | null) => void;
  onBackground?: () => void;
  label: string;
  reserve?: OfficeReserve;
  children: ReactNode;
}) {
  const [rig] = useState(() => new OfficeRig());
  useEffect(() => rig.setPins(pins), [rig, pins]);

  return (
    <div className={styles.office}>
      <div className="h-full w-full" role="img" aria-label={label}>
        <StageBoundary fallback={<p className="p-4 text-sm text-white/80">The 3D view could not start in this browser. Use the numbered buttons and the lists to do the same things.</p>}>
          <Canvas
            flat
            shadows="percentage"
            dpr={[1, 1.75]}
            gl={{ antialias: true, alpha: true }}
            onPointerMissed={() => onBackground?.()}
            onCreated={({ gl }) => {
              gl.shadowMap.type = PCFShadowMap;
              gl.setClearColor(0x000000, 0);
            }}
          >
            <RigContext.Provider value={rig}>
              <RigView rig={rig} handle={handle} reserve={reserve}>
                {children}
              </RigView>
            </RigContext.Provider>
          </Canvas>
        </StageBoundary>
      </div>
      {pins.map((pin) => (
        <button
          key={pin.id}
          type="button"
          ref={(element) => rig.setPinElement(pin.id, element)}
          className={`${styles.pin} ${pin.tone === "done" ? styles.pinDone : ""} ${pin.active ? styles.pinActive : ""}`}
          aria-label={pin.label}
          title={pin.label}
          onClick={() => onPin(pin.id)}
          onFocus={() => onPinFocus?.(pin.id)}
          onBlur={() => onPinFocus?.(null)}
        >
          {pin.text}
        </button>
      ))}
    </div>
  );
}
