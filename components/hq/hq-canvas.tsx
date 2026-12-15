"use client";

import { Canvas } from "@react-three/fiber";
import { ACESFilmicToneMapping, PCFShadowMap, SRGBColorSpace } from "three";
import { OfficeScene, VIEW_FOV, VIEW_POSITION } from "@/components/hq/office-scene";
import type { ComponentProps } from "react";

export function HqCanvas(props: ComponentProps<typeof OfficeScene>) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.25]}
      camera={{ fov: VIEW_FOV, position: VIEW_POSITION, near: 1, far: 400 }}
      onPointerMissed={() => props.onSelect(null)}
      onCreated={({ gl }) => {
        gl.shadowMap.type = PCFShadowMap;
        gl.toneMapping = ACESFilmicToneMapping;
        gl.outputColorSpace = SRGBColorSpace;
        gl.toneMappingExposure = 1.25;
      }}
    >
      <OfficeScene {...props} />
    </Canvas>
  );
}
