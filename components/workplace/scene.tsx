"use client";

import { ContactShadows, Html, useCursor, useProgress } from "@react-three/drei";
import { useLayoutEffect, useRef } from "react";
import { Object3D, OrthographicCamera, type DirectionalLight } from "three";
import { Bloom, EffectComposer, FXAA, N8AO } from "@react-three/postprocessing";
import { WorkplaceLoading } from "@/components/workplace/loading";
import { CameraRig } from "@/components/workplace/camera-rig";
import { Site } from "@/components/workplace/site";
import { building } from "@/lib/workplace/building";
import { Cables } from "@/components/workplace/cables";
import { TrafficView } from "@/components/workplace/traffic-view";
import { useWorkplace } from "@/components/workplace/context";
import { usePress } from "@/components/workplace/press";
import { DeviceMesh, MarkerField, RackMesh } from "@/components/workplace/hardware";
import { DatacenterPopulation } from "@/components/workplace/population";
import { EditWorld } from "@/components/workplace/edit-world";
import { RoomOutline, WorkplaceRooms } from "@/components/workplace/rooms";
import { peerOf } from "@/lib/workplace/environment";
import { BUILDING_CENTER, deviceFrame, roomCenter } from "@/lib/workplace/placement";
import { isRackPlacement } from "@/lib/workplace/types";

function ProgressOverlay() {
  const { active, progress } = useProgress();
  if (!active) return null;
  return (
    <Html center style={{ pointerEvents: "none" }} wrapperClass="pointer-events-none">
      <WorkplaceLoading progress={progress} />
    </Html>
  );
}

function HoverLabel() {
  const { hover, env } = useWorkplace();
  useCursor(Boolean(hover));
  if (!hover) return null;
  let text = "";
  let position: [number, number, number] = [0, 1.6, 0];
  if (hover.kind === "room") {
    const room = env.config.rooms.find((item) => item.id === hover.id);
    if (!room) return null;
    const [x, z] = roomCenter(room);
    text = room.name;
    position = [x, 1.15, z];
  } else if (hover.kind === "rack") {
    const rack = env.racks.get(hover.id);
    if (!rack) return null;
    text = rack.name;
    position = [rack.position[0], 2.15, rack.position[2]];
  } else if (hover.kind === "device") {
    const device = env.devices.get(hover.id);
    if (!device) return null;
    const frame = deviceFrame(env.config, device);
    text = `${device.hostname}\n${device.role}`;
    position = [frame.position[0], frame.position[1] + frame.size[1] / 2 + 0.18, frame.position[2]];
  } else if (hover.kind === "component") {
    const device = env.devices.get(hover.deviceId);
    const part = device?.components.find((item) => item.id === hover.id);
    if (!device || !part) return null;
    const frame = deviceFrame(env.config, device);
    text = part.label;
    position = [frame.position[0], frame.position[1] + frame.size[1] / 2 + 0.16, frame.position[2]];
  } else {
    const device = env.devices.get(hover.deviceId);
    const port = device?.ports.find((item) => item.id === hover.id);
    if (!device || !port) return null;
    const peer = peerOf(env, device.id, port.id);
    const frame = deviceFrame(env.config, device);
    text = peer ? `${port.label}\n${peer.device.hostname} ${peer.port.label}` : `${port.label}\nUnlinked`;
    position = [frame.position[0], frame.position[1] + frame.size[1] / 2 + 0.2, frame.position[2]];
  }
  return (
    <Html position={position} center zIndexRange={[30, 0]} style={{ pointerEvents: "none" }} wrapperClass="pointer-events-none">
      <div className="pointer-events-none rounded-lg border border-line bg-surface px-2.5 py-1 text-center text-[12px] leading-4 font-semibold whitespace-pre text-foreground shadow-sm">{text}</div>
    </Html>
  );
}

function Effects() {
  const { quality } = useWorkplace();
  if (quality !== "high") return null;
  return (
    <>
      <ContactShadows opacity={0.18} scale={48} blur={2.2} far={4} resolution={512} color="#14120f" />
      <EffectComposer multisampling={0} enableNormalPass>
        <N8AO halfRes aoRadius={0.45} intensity={0.85} distanceFalloff={1} quality="high" color="#16141a" />
        <Bloom luminanceThreshold={0.92} luminanceSmoothing={0.2} intensity={0.38} mipmapBlur />
        <FXAA />
      </EffectComposer>
    </>
  );
}

const shadowTarget = new Object3D();

function KeyLight({ shadows }: { shadows: boolean }) {
  const light = useRef<DirectionalLight>(null);
  useLayoutEffect(() => {
    const lamp = light.current;
    if (!lamp) return;
    lamp.target = shadowTarget;
    shadowTarget.position.set(BUILDING_CENTER[0], 0, BUILDING_CENTER[1]);
    shadowTarget.updateMatrixWorld();
    const cam = lamp.shadow.camera;
    if (cam instanceof OrthographicCamera) {
      const halfW = Math.max(BUILDING_CENTER[0] - building.site.min[0], building.site.max[0] - BUILDING_CENTER[0]);
      const halfD = Math.max(BUILDING_CENTER[1] - building.site.min[1], building.site.max[1] - BUILDING_CENTER[1]);
      cam.left = -halfW;
      cam.right = halfW;
      cam.top = halfD;
      cam.bottom = -halfD;
      cam.near = 2;
      cam.far = 140;
      cam.updateProjectionMatrix();
    }
    lamp.shadow.bias = -0.0005;
    lamp.shadow.normalBias = 0.02;
  }, []);
  return (
    <>
      <directionalLight
        ref={light}
        position={[BUILDING_CENTER[0] - 18, 24, BUILDING_CENTER[1] + 10]}
        intensity={1.55}
        castShadow={shadows}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />
      <primitive object={shadowTarget} />
    </>
  );
}

function RackHit({ rackId, position, rotationY, size }: { rackId: string; position: [number, number, number]; rotationY: number; size: [number, number, number] }) {
  const { setHover, activateRack, editing, selectEdit } = useWorkplace();
  const press = usePress(() => {
    if (editing) {
      selectEdit({ kind: "rack", id: rackId });
      return;
    }
    activateRack(rackId);
  });
  return (
    <mesh
      position={position}
      rotation={[0, rotationY, 0]}
      onPointerDown={press.onPointerDown}
      onPointerUp={press.onPointerUp}
      onPointerOver={(event) => {
        event.stopPropagation();
        setHover({ kind: "rack", id: rackId });
      }}
      onPointerOut={() => setHover(null)}
    >
      <boxGeometry args={size} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

export function WorkplaceScene() {
  const { env, level, room, device, openRackId, hover, setHover, quality, reduced, enterRoom, closeRack, editing } = useWorkplace();
  const shadows = quality === "high";
  const activeRack = device && isRackPlacement(device.placement) ? device.placement.rackId : null;
  return (
    <>
      <Site />
      <hemisphereLight args={["#ffffff", "#c9beb2", 0.62]} />
      <ambientLight intensity={0.08} />
      <KeyLight shadows={shadows} />
      <directionalLight position={[BUILDING_CENTER[0] - 12, 9, BUILDING_CENTER[1] - 10]} intensity={0.28} color="#b9cbe6" />
      <WorkplaceRooms
        rooms={env.config.rooms}
        onRoom={(roomId) => {
          if (level === "room" && room?.id === roomId) closeRack();
          else enterRoom(roomId);
        }}
        onHover={(roomId) => setHover(roomId ? { kind: "room", id: roomId } : null)}
      />
      <DatacenterPopulation />
      {env.config.racks.map((rack) => {
        const interactive = (level === "room" && rack.roomId === room?.id) || editing;
        const closedCabinet = rack.roomId === "datacenter" && rack.kind === "four-post" && openRackId !== rack.id && activeRack !== rack.id;
        return (
          <group key={rack.id}>
            {closedCabinet ? null : <RackMesh rack={rack} open={openRackId === rack.id || activeRack === rack.id} reduced={reduced} />}
            {hover?.kind === "rack" && hover.id === rack.id ? (
              <mesh position={[rack.position[0], rack.kind === "wall" ? rack.position[1] + 0.35 : 1, rack.position[2]]} raycast={() => null}>
                <boxGeometry args={[0.66, rack.kind === "wall" ? 0.75 : 2.05, rack.kind === "two-post" ? 0.5 : 1.12]} />
                <meshBasicMaterial color="#60a5fa" wireframe />
              </mesh>
            ) : null}
            {interactive ? (
              <RackHit
                rackId={rack.id}
                position={[rack.position[0], rack.kind === "wall" ? rack.position[1] + 0.35 : 1, rack.position[2]]}
                rotationY={rack.rotationY}
                size={[0.62, rack.kind === "wall" ? 0.72 : 2, rack.kind === "two-post" ? 0.48 : 1.08]}
              />
            ) : null}
          </group>
        );
      })}
      {env.config.devices.map((item) => (
        <DeviceMesh key={item.id} device={item} />
      ))}
      <MarkerField />
      <Cables />
      <TrafficView />
      {hover?.kind === "room"
        ? env.config.rooms
            .filter((item) => item.id === hover.id)
            .map((item) => <RoomOutline key={item.id} room={item} />)
        : null}
      <EditWorld />
      <HoverLabel />
      <Effects />
      <CameraRig />
      <ProgressOverlay />
    </>
  );
}
