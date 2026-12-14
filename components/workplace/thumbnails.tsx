"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import { CATALOG, isRackItem, previewDevice, previewRack } from "@/lib/workplace/catalog";
import { DeviceFigure, RackMesh } from "@/components/workplace/hardware";
import { deviceSize } from "@/lib/workplace/placement";

const cache = new Map<string, string>();
const listeners = new Set<() => void>();
let thumbVersion = 0;

export function thumbnailUrl(id: string) {
  return cache.get(id) ?? null;
}

export function subscribeThumbnails(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getThumbVersion() {
  return thumbVersion;
}

function publish(id: string, url: string) {
  cache.set(id, url);
  thumbVersion += 1;
  listeners.forEach((listener) => listener());
}

function Shot({ index, onDone }: { index: number; onDone: () => void }) {
  const item = CATALOG[index];
  const frames = useRef(0);
  const taken = useRef(false);
  useFrame(({ camera, gl, invalidate }) => {
    if (!item || taken.current) return;
    camera.lookAt(0, 0.55, 0);
    frames.current += 1;
    if (frames.current < 2) {
      invalidate();
      return;
    }
    taken.current = true;
    publish(item.id, gl.domElement.toDataURL("image/png"));
    onDone();
  });
  if (!item) return null;
  if (isRackItem(item)) return <RackMesh rack={previewRack(item)} open={false} reduced />;
  const device = previewDevice(item);
  return (
    <group scale={item.mount === "rack" ? 1.6 : 0.55}>
      <DeviceFigure device={device} size={deviceSize(device)} reduced />
    </group>
  );
}

export function ThumbnailBaker() {
  const [index, setIndex] = useState(0);
  if (index >= CATALOG.length) return null;
  return (
    <div className="pointer-events-none fixed top-0 -left-[420px] h-[120px] w-[180px]" aria-hidden="true">
      <Canvas frameloop="demand" gl={{ preserveDrawingBuffer: true, antialias: true }} camera={{ position: [2.4, 1.7, 2.6], fov: 32 }}>
        <color attach="background" args={["#ece8e1"]} />
        <ambientLight intensity={0.8} />
        <directionalLight position={[3, 4, 2]} intensity={1.3} />
        <Shot key={CATALOG[index]?.id} index={index} onDone={() => setIndex((value) => value + 1)} />
      </Canvas>
    </div>
  );
}
