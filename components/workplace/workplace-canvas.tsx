"use client";

import { Canvas } from "@react-three/fiber";
import { ACESFilmicToneMapping, PCFSoftShadowMap, SRGBColorSpace } from "three";
import { WorkplaceScene } from "@/components/workplace/scene";
import { useWorkplace } from "@/components/workplace/context";

export function WorkplaceCanvas({ visible }: { visible: boolean }) {
  const { quality, closeRack, level, network, reduced, suspended } = useWorkplace();
  const frameloop = !visible || suspended ? "never" : network === "traffic" && !reduced ? "always" : "demand";
  return (
    <Canvas
      shadows={quality === "high"}
      frameloop={frameloop}
      dpr={quality === "high" ? [1, 1.5] : 1}
      orthographic
      camera={{ zoom: 12, position: [48, 40, 48], near: 1, far: 400 }}
      gl={{ alpha: true, antialias: quality !== "high", powerPreference: "high-performance" }}
      onPointerMissed={() => {
        if (level === "room") closeRack();
      }}
      onCreated={({ gl, scene }) => {
        gl.shadowMap.type = PCFSoftShadowMap;
        gl.toneMapping = ACESFilmicToneMapping;
        gl.outputColorSpace = SRGBColorSpace;
        gl.toneMappingExposure = 1.2;
        scene.background = null;
        gl.setClearColor(0x000000, 0);
      }}
    >
      <WorkplaceScene />
    </Canvas>
  );
}
