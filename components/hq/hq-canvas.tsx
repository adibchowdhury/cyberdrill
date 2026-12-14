"use client";

import { Canvas } from "@react-three/fiber";
import { ACESFilmicToneMapping, PCFSoftShadowMap, SRGBColorSpace } from "three";
import { WarehouseScene } from "@/components/hq/warehouse-scene";
import type { ComponentProps } from "react";

export function HqCanvas(props: ComponentProps<typeof WarehouseScene>) {
  return (
    <Canvas
      shadows
      orthographic
      dpr={[1, 1.5]}
      camera={{ zoom: 30, position: [26, 24, 26], near: 1, far: 300 }}
      onPointerMissed={() => props.onSelect(null)}
      onCreated={({ gl }) => {
        gl.shadowMap.type = PCFSoftShadowMap;
        gl.toneMapping = ACESFilmicToneMapping;
        gl.outputColorSpace = SRGBColorSpace;
        gl.toneMappingExposure = 1.25;
      }}
    >
      <WarehouseScene {...props} />
    </Canvas>
  );
}
