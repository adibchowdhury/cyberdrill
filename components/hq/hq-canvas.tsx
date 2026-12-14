"use client";

import { Canvas } from "@react-three/fiber";
import { ACESFilmicToneMapping, PCFSoftShadowMap, SRGBColorSpace } from "three";
import { WarehouseScene } from "@/components/hq/warehouse-scene";
import type { ComponentProps } from "react";

export function HqCanvas(props: ComponentProps<typeof WarehouseScene>) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      camera={{ fov: 62, position: [7.8, 5.6, 6.2], near: 0.1, far: 900 }}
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
