"use client";

import { Canvas } from "@react-three/fiber";
import { ACESFilmicToneMapping, PCFSoftShadowMap, SRGBColorSpace } from "three";
import { OfficeScene } from "@/components/hq/office-scene";
import type { ComponentProps } from "react";

export function HqCanvas(props: ComponentProps<typeof OfficeScene>) {
  return (
    <Canvas
      shadows
      orthographic
      dpr={[1, 1.5]}
      camera={{ zoom: 24, position: [36, 24, 24], near: 1, far: 300 }}
      onPointerMissed={() => props.onSelect(null)}
      onCreated={({ gl }) => {
        gl.shadowMap.type = PCFSoftShadowMap;
        gl.toneMapping = ACESFilmicToneMapping;
        gl.outputColorSpace = SRGBColorSpace;
        gl.toneMappingExposure = 1.25;
      }}
    >
      <OfficeScene {...props} />
    </Canvas>
  );
}
