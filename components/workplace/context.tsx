"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from "react";
import { peerOf, resolveEnvironment, type IndexedEnvironment } from "@/lib/workplace/environment";
import { isRackPlacement, type Device, type Room } from "@/lib/workplace/types";

export type Hover =
  | null
  | { kind: "room"; id: string }
  | { kind: "rack"; id: string }
  | { kind: "device"; id: string }
  | { kind: "component"; deviceId: string; id: string }
  | { kind: "port"; deviceId: string; id: string };

export type CameraCommand =
  | { type: "zoom"; dir: -1 | 1 }
  | { type: "rotate"; dir: -1 | 1 }
  | { type: "reset" }
  | { type: "frame"; bounds: { min: [number, number]; max: [number, number] } };

type Level = "workplace" | "room" | "equipment";

type WorkplaceState = {
  env: IndexedEnvironment;
  level: Level;
  room: Room | null;
  device: Device | null;
  openRackId: string | null;
  hover: Hover;
  highlightedLinkId: string | null;
  coverOn: boolean;
  facing: "front" | "rear";
  topology: boolean;
  quality: "high" | "low";
  reduced: boolean;
  command: CameraCommand | null;
  commandId: number;
  setHover: (hover: Hover) => void;
  setQuality: (quality: "high" | "low") => void;
  toggleTopology: () => void;
  toggleCover: () => void;
  toggleFacing: () => void;
  highlightPort: (deviceId: string, portId: string) => void;
  enterWorkplace: () => void;
  enterRoom: (roomId: string) => void;
  enterDevice: (deviceId: string) => void;
  activateDevice: (deviceId: string) => void;
  activateRack: (rackId: string) => void;
  closeRack: () => void;
  goBack: () => void;
  issue: (command: CameraCommand) => void;
};

const WorkplaceContext = createContext<WorkplaceState | null>(null);

function subscribeResize(onChange: () => void) {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
}

function autoQuality() {
  const cores = navigator.hardwareConcurrency ?? 8;
  return window.innerWidth >= 900 && cores > 4 ? "high" : "low";
}

function subscribeMotion(onChange: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function readMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function WorkplaceProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const env = resolveEnvironment(search.get("env"));
  const requestedRoom = search.get("room");
  const requestedDevice = search.get("device");
  const device = requestedDevice ? env.devices.get(requestedDevice) ?? null : null;
  const room = device ? env.config.rooms.find((item) => item.id === device.roomId) ?? null : requestedRoom ? env.config.rooms.find((item) => item.id === requestedRoom) ?? null : null;
  const level: Level = device ? "equipment" : room ? "room" : "workplace";

  const [opened, setOpened] = useState<{ roomId: string; rackId: string } | null>(null);
  const openRackId = opened && room && opened.roomId === room.id ? opened.rackId : null;
  const [hover, setHover] = useState<Hover>(null);
  const [pickedPort, setPickedPort] = useState<{ deviceId: string; portId: string } | null>(null);
  const highlightedLinkId = pickedPort && device && pickedPort.deviceId === device.id ? peerOf(env, device.id, pickedPort.portId)?.link.id ?? null : null;
  const [presentation, setPresentation] = useState<{ deviceId: string; cover: boolean; facing: "front" | "rear" } | null>(null);
  const coverOn = presentation && device && presentation.deviceId === device.id ? presentation.cover : false;
  const facing = presentation && device && presentation.deviceId === device.id ? presentation.facing : "front";
  const [topology, setTopology] = useState(false);
  const automatic = useSyncExternalStore(subscribeResize, autoQuality, () => "low" as const);
  const [picked, setPicked] = useState<"high" | "low" | null>(null);
  const quality = picked ?? automatic;
  const reduced = useSyncExternalStore(subscribeMotion, readMotion, () => false);
  const [command, setCommand] = useState<CameraCommand | null>(null);
  const [commandId, setCommandId] = useState(0);

  function navigate(roomId: string | null, deviceId: string | null) {
    const next = new URLSearchParams();
    const envId = search.get("env");
    if (envId) next.set("env", envId);
    if (roomId) next.set("room", roomId);
    if (deviceId) next.set("device", deviceId);
    const query = next.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  function enterWorkplace() {
    navigate(null, null);
  }
  function enterRoom(roomId: string) {
    navigate(roomId, null);
  }
  function enterDevice(deviceId: string) {
    const target = env.devices.get(deviceId);
    if (!target) return;
    if (isRackPlacement(target.placement)) setOpened({ roomId: target.roomId, rackId: target.placement.rackId });
    navigate(target.roomId, target.id);
  }
  function activateDevice(deviceId: string) {
    const target = env.devices.get(deviceId);
    if (!target) return;
    if (isRackPlacement(target.placement) && openRackId !== target.placement.rackId) {
      setOpened({ roomId: target.roomId, rackId: target.placement.rackId });
      return;
    }
    enterDevice(deviceId);
  }
  function activateRack(rackId: string) {
    if (!room) return;
    setOpened({ roomId: room.id, rackId });
  }
  function closeRack() {
    setOpened(null);
  }
  function goBack() {
    if (device && room) navigate(room.id, null);
    else navigate(null, null);
  }
  function toggleCover() {
    if (!device) return;
    setPresentation({ deviceId: device.id, cover: !coverOn, facing });
  }
  function toggleFacing() {
    if (!device) return;
    setPresentation({ deviceId: device.id, cover: coverOn, facing: facing === "front" ? "rear" : "front" });
  }
  function highlightPort(deviceId: string, portId: string) {
    setPickedPort({ deviceId, portId });
  }
  function issue(next: CameraCommand) {
    setCommand(next);
    setCommandId((value) => value + 1);
  }
  function setQuality(next: "high" | "low") {
    setPicked(next);
  }
  function toggleTopology() {
    setTopology((value) => !value);
  }

  const value = {
    env,
    level,
    room,
    device,
    openRackId,
    hover,
    highlightedLinkId,
    coverOn,
    facing,
    topology,
    quality,
    reduced,
    command,
    commandId,
    setHover,
    setQuality,
    toggleTopology,
    toggleCover,
    toggleFacing,
    highlightPort,
    enterWorkplace,
    enterRoom,
    enterDevice,
    activateDevice,
    activateRack,
    closeRack,
    goBack,
    issue,
  };

  return <WorkplaceContext.Provider value={value}>{children}</WorkplaceContext.Provider>;
}

const noop = () => {};

/**
 * A fixed, non-interactive view of the workplace for scripted scenes (the /path intro):
 * the data center is the active room and only the open rack can change.
 */
export function WorkplaceStageProvider({ openRackId, quality, children }: { openRackId: string | null; quality: "high" | "low"; children: ReactNode }) {
  const env = resolveEnvironment(null);
  const room = env.config.rooms.find((item) => item.id === "datacenter") ?? null;
  const value: WorkplaceState = {
    env,
    level: "room",
    room,
    device: null,
    openRackId,
    hover: null,
    highlightedLinkId: null,
    coverOn: false,
    facing: "front",
    topology: false,
    quality,
    reduced: false,
    command: null,
    commandId: 0,
    setHover: noop,
    setQuality: noop,
    toggleTopology: noop,
    toggleCover: noop,
    toggleFacing: noop,
    highlightPort: noop,
    enterWorkplace: noop,
    enterRoom: noop,
    enterDevice: noop,
    activateDevice: noop,
    activateRack: noop,
    closeRack: noop,
    goBack: noop,
    issue: noop,
  };
  return <WorkplaceContext.Provider value={value}>{children}</WorkplaceContext.Provider>;
}

export function useWorkplace() {
  const value = useContext(WorkplaceContext);
  if (!value) throw new Error("Workplace controls are unavailable.");
  return value;
}
