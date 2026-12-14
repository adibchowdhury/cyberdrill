"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { CameraControls, CameraControlsImpl } from "@react-three/drei";
import type { CameraControls as CameraControlsType } from "@react-three/drei";
import { Box3, MathUtils, OrthographicCamera, Vector3 } from "three";
import { useWorkplace } from "@/components/workplace/context";
import { building } from "@/lib/workplace/building";
import { BUILDING, BUILDING_CENTER, deviceFrame, roomCenter, worldPoint } from "@/lib/workplace/placement";

const ISO_ELEVATION = Math.atan(1 / Math.SQRT2);
const ISO_POLAR = Math.PI / 2 - ISO_ELEVATION;
const ISO_DISTANCE = 150;
const HOME_AZIMUTH = Math.PI / 4;
const eye = new Vector3();
const target = new Vector3();
const right = new Vector3();
const camUp = new Vector3();
const panOffset = new Vector3();
const buildingCenter = new Vector3(BUILDING_CENTER[0], 0, BUILDING_CENTER[1]);
const EXTERIOR_OUTSET = building.wallThick / 2;
const siteBounds = new Box3();
siteBounds.min.set(building.site.min[0], -4, building.site.min[1]);
siteBounds.max.set(building.site.max[0], 12, building.site.max[1]);

function pose(distance: number, azimuth: number, polar: number, look: Vector3) {
  eye.set(
    look.x + distance * Math.sin(polar) * Math.sin(azimuth),
    look.y + distance * Math.cos(polar),
    look.z + distance * Math.sin(polar) * Math.cos(azimuth),
  );
  target.copy(look);
}

function fitZoom(width: number, height: number, spanX: number, spanZ: number, margin: number, extraHeight: number) {
  const horiz = (spanX + spanZ) * Math.cos(Math.PI / 4);
  const vert = horiz * Math.sin(ISO_ELEVATION) + extraHeight;
  return Math.min((width * margin) / Math.max(horiz, 0.4), (height * margin) / Math.max(vert, 0.4));
}

function exteriorZoom(width: number, height: number, azimuth: number, fill: number) {
  const sinP = Math.sin(ISO_POLAR);
  const ex = sinP * Math.sin(azimuth);
  const ey = Math.cos(ISO_POLAR);
  const ez = sinP * Math.cos(azimuth);
  const span = Math.hypot(ex, ez) || 1;
  const rx = ez / span;
  const rz = -ex / span;
  const ux = ey * rz;
  const uy = ez * rx - ex * rz;
  const uz = -ey * rx;
  const xs = [BUILDING.minX - EXTERIOR_OUTSET, BUILDING.maxX + EXTERIOR_OUTSET];
  const ys = [0, building.wallHeight];
  const zs = [BUILDING.minZ - EXTERIOR_OUTSET, BUILDING.maxZ + EXTERIOR_OUTSET];
  let minR = Infinity;
  let maxR = -Infinity;
  let minU = Infinity;
  let maxU = -Infinity;
  for (const x of xs) {
    for (const y of ys) {
      for (const z of zs) {
        const across = x * rx + z * rz;
        const lifted = x * ux + y * uy + z * uz;
        if (across < minR) minR = across;
        if (across > maxR) maxR = across;
        if (lifted < minU) minU = lifted;
        if (lifted > maxU) maxU = lifted;
      }
    }
  }
  return Math.min((width * fill) / Math.max(maxR - minR, 0.4), (height * fill) / Math.max(maxU - minU, 0.4));
}

function workplaceZoom(width: number, height: number, azimuth: number) {
  const framed = exteriorZoom(width, height, azimuth, 0.8);
  const fitted = exteriorZoom(width, height, azimuth, 0.95);
  return { framed, minimum: fitted < framed ? fitted : framed };
}

export function CameraRig() {
  const controls = useRef<CameraControlsType>(null);
  const viewport = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const { level, room, device, simDevice, using, env, reduced, command, commandId } = useWorkplace();
  const seen = useRef(0);
  const pending = useRef(command);
  const reducedRef = useRef(reduced);
  const snap = useRef(HOME_AZIMUTH);
  const levelRef = useRef(level);
  const usingRef = useRef(using);
  const keys = useRef(new Set<string>());
  const sizeRef = useRef(viewport);
  const zoomAzimuth = useRef(HOME_AZIMUTH);

  useEffect(() => {
    reducedRef.current = reduced;
    levelRef.current = level;
    usingRef.current = using;
    sizeRef.current = viewport;
  }, [level, reduced, using, viewport]);

  useEffect(() => {
    if (!command || commandId === seen.current) return;
    seen.current = commandId;
    pending.current = command;
  }, [command, commandId]);

  useEffect(() => {
    const current = controls.current;
    if (!current) return;
    const smooth = !reducedRef.current;
    const locked = level !== "equipment";
    current.smoothTime = smooth ? 0.45 : 0;
    current.draggingSmoothTime = smooth ? 0.12 : 0;
    current.azimuthRotateSpeed = 0.55;
    current.polarRotateSpeed = 0.45;
    current.minZoom = 4;
    current.maxZoom = 90;
    current.minPolarAngle = locked ? ISO_POLAR : MathUtils.degToRad(20);
    current.maxPolarAngle = locked ? ISO_POLAR : MathUtils.degToRad(75);
    current.minDistance = ISO_DISTANCE;
    current.maxDistance = ISO_DISTANCE;
    current.mouseButtons.left = locked ? CameraControlsImpl.ACTION.TRUCK : CameraControlsImpl.ACTION.ROTATE;
    current.mouseButtons.right = CameraControlsImpl.ACTION.TRUCK;
    current.mouseButtons.wheel = CameraControlsImpl.ACTION.ZOOM;
    current.touches.one = locked ? CameraControlsImpl.ACTION.TOUCH_TRUCK : CameraControlsImpl.ACTION.TOUCH_ROTATE;
    current.touches.two = CameraControlsImpl.ACTION.TOUCH_ZOOM;
    current.minAzimuthAngle = -Infinity;
    current.maxAzimuthAngle = Infinity;

    const { width, height } = sizeRef.current;
    const camera = current.camera;
    if (camera instanceof OrthographicCamera) {
      camera.near = 1;
      camera.far = 400;
      camera.updateProjectionMatrix();
    }
    if (level === "workplace") {
      const limits = workplaceZoom(width, height, snap.current);
      current.setBoundary();
      current.minZoom = limits.minimum;
      zoomAzimuth.current = snap.current;
      pose(ISO_DISTANCE, snap.current, ISO_POLAR, target.set(BUILDING_CENTER[0], 0.55, BUILDING_CENTER[1]));
      void current.setLookAt(eye.x, eye.y, eye.z, target.x, target.y, target.z, smooth);
      void current.zoomTo(limits.framed, smooth);
      return;
    }
    current.setBoundary(siteBounds);

    if (level === "equipment" && device) {
      const frame = deviceFrame(env.config, device);
      pose(ISO_DISTANCE, frame.rotationY + Math.PI, MathUtils.degToRad(42), target.set(frame.position[0], frame.position[1], frame.position[2]));
      void current.setLookAt(eye.x, eye.y, eye.z, target.x, target.y, target.z, smooth);
      const span = Math.max(frame.size[0], frame.size[2], 0.4);
      void current.zoomTo(fitZoom(width, height, span, span, 0.45, frame.size[1]), smooth);
      return;
    }

    if (using && simDevice) {
      const frame = deviceFrame(env.config, simDevice);
      const look = worldPoint(frame, [0, 0.4, 0.29]);
      const polar = MathUtils.degToRad(78);
      const zoom = Math.min((width * 0.9) / 1.15, (height * 0.7) / 0.42);
      current.smoothTime = smooth ? 0.6 : 0;
      current.minPolarAngle = MathUtils.degToRad(70);
      current.maxPolarAngle = MathUtils.degToRad(85);
      current.maxZoom = Math.max(90, zoom);
      pose(ISO_DISTANCE, frame.rotationY + Math.PI, polar, target.set(look[0], look[1], look[2]));
      void current.setLookAt(eye.x, eye.y, eye.z, target.x, target.y, target.z, smooth);
      void current.zoomTo(zoom, smooth);
      return;
    }

    if (room) {
      const [cx, cz] = roomCenter(room);
      const widthM = room.bounds.max[0] - room.bounds.min[0];
      const depthM = room.bounds.max[1] - room.bounds.min[1];
      pose(ISO_DISTANCE, snap.current, ISO_POLAR, target.set(cx, 1, cz));
      void current.setLookAt(eye.x, eye.y, eye.z, target.x, target.y, target.z, smooth);
      void current.zoomTo(fitZoom(width, height, widthM + 1.4, depthM + 1.4, 0.78, 2.2), smooth);
    }
  }, [device, env, level, room, simDevice, using, viewport]);

  useEffect(() => {
    const current = controls.current;
    if (!current) return;
    const onRest = () => {
      if (levelRef.current === "equipment" || usingRef.current) return;
      const turned = Math.atan2(Math.sin(current.azimuthAngle - snap.current), Math.cos(current.azimuthAngle - snap.current));
      if (Math.abs(turned) > 0.08) return;
      current.minAzimuthAngle = current.azimuthAngle;
      current.maxAzimuthAngle = current.azimuthAngle;
      snap.current = current.azimuthAngle;
    };
    current.addEventListener("rest", onRest);
    return () => current.removeEventListener("rest", onRest);
  }, []);

  useEffect(() => {
    function down(event: KeyboardEvent) {
      if (usingRef.current) return;
      const tag = event.target instanceof HTMLElement ? event.target.tagName : "";
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const key = event.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d", "q", "e", "+", "=", "-", "_"].includes(key)) {
        event.preventDefault();
      }
      if ((key === "q" || key === "e") && !event.repeat) pending.current = { type: "rotate", dir: key === "e" ? 1 : -1 };
      if ((key === "+" || key === "=") && !event.repeat) pending.current = { type: "zoom", dir: 1 };
      if ((key === "-" || key === "_") && !event.repeat) pending.current = { type: "zoom", dir: -1 };
      invalidate();
    }
    function press(event: KeyboardEvent) {
      if (usingRef.current) return;
      const key = event.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(key)) {
        keys.current.add(key);
        invalidate();
      }
    }
    function up(event: KeyboardEvent) {
      keys.current.delete(event.key.toLowerCase());
    }
    const pressed = keys.current;
    window.addEventListener("keydown", down);
    window.addEventListener("keydown", press);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keydown", press);
      window.removeEventListener("keyup", up);
      pressed.clear();
    };
  }, [invalidate]);

  useFrame((state, delta) => {
    const current = controls.current;
    if (!current) return;
    if (usingRef.current) {
      pending.current = null;
      keys.current.clear();
      return;
    }
    const request = pending.current;
    if (request) {
      pending.current = null;
      const smooth = !reducedRef.current;
      const camera = current.camera;
      if (request.type === "reset") {
        snap.current = HOME_AZIMUTH;
        current.minAzimuthAngle = -Infinity;
        current.maxAzimuthAngle = Infinity;
        if (levelRef.current === "equipment") {
          void current.rotateTo(HOME_AZIMUTH, MathUtils.degToRad(42), smooth);
        } else {
          void current.rotateTo(HOME_AZIMUTH, ISO_POLAR, smooth);
        }
      } else if (request.type === "rotate") {
        if (levelRef.current === "equipment") {
          void current.rotate(request.dir * (Math.PI / 2), 0, smooth);
        } else {
          snap.current += request.dir * (Math.PI / 2);
          current.minAzimuthAngle = -Infinity;
          current.maxAzimuthAngle = Infinity;
          void current.rotateTo(snap.current, ISO_POLAR, smooth);
        }
      } else if (camera instanceof OrthographicCamera) {
        const next = MathUtils.clamp(camera.zoom * (request.dir > 0 ? 1.18 : 0.84), current.minZoom, current.maxZoom);
        void current.zoomTo(next, smooth);
      }
    }
    const cam = current.camera;
    const pressed = keys.current;
    if (pressed.size > 0) {
      const step = delta * 2.2;
      if (pressed.has("w") || pressed.has("arrowup")) void current.forward(step, false);
      if (pressed.has("s") || pressed.has("arrowdown")) void current.forward(-step, false);
      if (pressed.has("a") || pressed.has("arrowleft")) void current.truck(-step, 0, false);
      if (pressed.has("d") || pressed.has("arrowright")) void current.truck(step, 0, false);
      state.invalidate();
    }
    if (levelRef.current === "workplace" && cam instanceof OrthographicCamera) {
      const { width, height } = sizeRef.current;
      const azimuth = current.azimuthAngle;
      if (Math.abs(azimuth - zoomAzimuth.current) > 0.01) {
        zoomAzimuth.current = azimuth;
        const limits = workplaceZoom(width, height, azimuth);
        const atLimit = cam.zoom <= current.minZoom + 0.05;
        current.minZoom = limits.minimum;
        if (atLimit || cam.zoom < limits.minimum) void current.zoomTo(limits.minimum, false);
      }
      current.getTarget(target);
      cam.updateMatrixWorld();
      right.setFromMatrixColumn(cam.matrixWorld, 0);
      camUp.setFromMatrixColumn(cam.matrixWorld, 1);
      panOffset.copy(buildingCenter).sub(target);
      const across = panOffset.dot(right);
      const lifted = panOffset.dot(camUp);
      const halfW = width / cam.zoom / 2;
      const halfH = height / cam.zoom / 2;
      const dx = across - MathUtils.clamp(across, -halfW, halfW);
      const dy = lifted - MathUtils.clamp(lifted, -halfH, halfH);
      if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) {
        void current.moveTo(target.x + right.x * dx + camUp.x * dy, target.y + right.y * dx + camUp.y * dy, target.z + right.z * dx + camUp.z * dy, false);
      }
    }
  });

  return <CameraControls ref={controls} makeDefault />;
}
