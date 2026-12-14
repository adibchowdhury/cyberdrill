"use client";

import { Canvas } from "@react-three/fiber";
import { ACESFilmicToneMapping, PCFShadowMap, SRGBColorSpace } from "three";
import { OfficeScene } from "@/components/hq/office-scene";
import type { ComponentProps } from "react";

export function HqCanvas(props: ComponentProps<typeof OfficeScene>) {
  return (
    <Canvas
      shadows
      orthographic
      dpr={[1, 1.25]}
      camera={{ zoom: 24, position: [26, 24, 25], near: 1, far: 300 }}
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
