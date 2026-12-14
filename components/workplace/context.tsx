"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  adoptWorkplaceEnv,
  beginPlace,
  cancelPlace,
  chooseCable,
  closeEditDialog,
  commitMove,
  commitPlace,
  confirmEditDialog,
  deleteSelection,
  dismissToast,
  duplicateSelection,
  getEdit,
  getServerEdit,
  importEditEnvironment,
  markWorkplaceHydrated,
  nudgeSelection,
  redoEdit,
  requestRemove,
  resetEditEnvironment,
  rotatePlacement,
  selectEdit,
  setEditTool,
  startMove,
  subscribeEdit,
  toggleEditGrid,
  undoEdit,
  updateDevice,
  relocateUnit,
  type EditSelection,
  type EditTool,
} from "@/components/workplace/edit-session";
import { indexEnvironment, peerOf, type IndexedEnvironment } from "@/lib/workplace/environment";
import { loadWorkplaceEnv, saveWorkplaceEnv } from "@/lib/workplace/env-store";
import { FLOW_TYPES, type FlowType } from "@/lib/workplace/traffic";
import { isRackPlacement, windowsDesk, type Device, type Room } from "@/lib/workplace/types";

export type NetworkMode = "off" | "topology" | "traffic";

const FLOW_ON = Object.fromEntries(FLOW_TYPES.map((type) => [type, true])) as Record<FlowType, boolean>;

export type Hover =
  | null
  | { kind: "room"; id: string }
  | { kind: "rack"; id: string }
  | { kind: "device"; id: string }
  | { kind: "component"; deviceId: string; id: string }
  | { kind: "port"; deviceId: string; id: string };

export type CameraCommand = { type: "zoom"; dir: -1 | 1 } | { type: "rotate"; dir: -1 | 1 } | { type: "reset" };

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
  network: NetworkMode;
  quality: "high" | "low";
  reduced: boolean;
  selectedFlowId: string | null;
  flowTypes: Record<FlowType, boolean>;
  command: CameraCommand | null;
  commandId: number;
  using: boolean;
  simDevice: Device | null;
  suspended: boolean;
  setSuspended: (suspended: boolean) => void;
  setHover: (hover: Hover) => void;
  setQuality: (quality: "high" | "low") => void;
  setNetwork: (mode: NetworkMode) => void;
  selectFlow: (id: string | null) => void;
  toggleFlowType: (type: FlowType) => void;
  setFlowTypes: (on: boolean) => void;
  toggleCover: () => void;
  toggleFacing: () => void;
  highlightPort: (deviceId: string, portId: string) => void;
  enterWorkplace: () => void;
  enterRoom: (roomId: string) => void;
  enterDevice: (deviceId: string) => void;
  openComputer: (deviceId: string) => void;
  activateDevice: (deviceId: string) => void;
  activateRack: (rackId: string) => void;
  closeRack: () => void;
  goBack: () => void;
  issue: (command: CameraCommand) => void;
  editing: boolean;
  setEditing: (on: boolean) => void;
  editTool: EditTool;
  editSelection: EditSelection;
  placing: { itemId: string; turns: number } | null;
  moving: boolean;
  gridOn: boolean;
  cableFrom: string | null;
  picker: ReturnType<typeof getEdit>["picker"];
  toasts: { id: number; message: string }[];
  dialog: ReturnType<typeof getEdit>["dialog"];
  canUndo: boolean;
  canRedo: boolean;
  setEditTool: typeof setEditTool;
  toggleEditGrid: typeof toggleEditGrid;
  beginPlace: typeof beginPlace;
  cancelPlace: typeof cancelPlace;
  rotatePlacement: typeof rotatePlacement;
  selectEdit: typeof selectEdit;
  chooseCable: typeof chooseCable;
  commitPlace: typeof commitPlace;
  commitMove: typeof commitMove;
  startMove: typeof startMove;
  nudgeSelection: typeof nudgeSelection;
  duplicateSelection: typeof duplicateSelection;
  deleteSelection: typeof deleteSelection;
  requestRemove: typeof requestRemove;
  updateDevice: typeof updateDevice;
  relocateUnit: typeof relocateUnit;
  undoEdit: typeof undoEdit;
  redoEdit: typeof redoEdit;
  resetEditEnvironment: typeof resetEditEnvironment;
  importEditEnvironment: typeof importEditEnvironment;
  dismissToast: typeof dismissToast;
  closeEditDialog: typeof closeEditDialog;
  confirmEditDialog: typeof confirmEditDialog;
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
  const edit = useSyncExternalStore(subscribeEdit, getEdit, getServerEdit);
  const env = useMemo(() => indexEnvironment(edit.config), [edit.config]);
  const editing = search.get("mode") === "edit";
  const requestedRoom = search.get("room");
  const requestedDevice = search.get("device");
  const matched = requestedDevice ? env.devices.get(requestedDevice) ?? env.config.devices.find((item) => item.hostname === requestedDevice) ?? null : null;
  const using = Boolean(search.get("use") === "1" && matched && windowsDesk(matched));
  const simDevice = using ? matched : null;
  const device = using ? null : matched;
  const room = matched ? env.config.rooms.find((item) => item.id === matched.roomId) ?? null : requestedRoom ? env.config.rooms.find((item) => item.id === requestedRoom) ?? null : null;
  const level: Level = device ? "equipment" : room ? "room" : "workplace";

  const [opened, setOpened] = useState<{ roomId: string; rackId: string } | null>(null);
  const openRackId = opened && room && opened.roomId === room.id ? opened.rackId : null;
  const [hover, setHover] = useState<Hover>(null);
  const [pickedPort, setPickedPort] = useState<{ deviceId: string; portId: string } | null>(null);
  const highlightedLinkId = pickedPort && device && pickedPort.deviceId === device.id ? peerOf(env, device.id, pickedPort.portId)?.link.id ?? null : null;
  const [presentation, setPresentation] = useState<{ deviceId: string; cover: boolean; facing: "front" | "rear" } | null>(null);
  const coverOn = presentation && device && presentation.deviceId === device.id ? presentation.cover : false;
  const facing = presentation && device && presentation.deviceId === device.id ? presentation.facing : "front";
  const netParam = search.get("net");
  const network: NetworkMode = netParam === "topology" || netParam === "traffic" ? netParam : "off";
  const [selectedFlowId, setSelectedFlowId] = useState<string | null>(null);
  const [flowTypes, setFlowTypeMap] = useState(FLOW_ON);
  const automatic = useSyncExternalStore(subscribeResize, autoQuality, () => "low" as const);
  const [picked, setPicked] = useState<"high" | "low" | null>(null);
  const quality = picked ?? automatic;
  const reduced = useSyncExternalStore(subscribeMotion, readMotion, () => false);
  const [command, setCommand] = useState<CameraCommand | null>(null);
  const [commandId, setCommandId] = useState(0);
  const [suspended, setSuspended] = useState(false);
  const simKey = simDevice?.id ?? null;
  const [trackedSim, setTrackedSim] = useState<string | null>(simKey);
  if (simKey !== trackedSim) {
    setTrackedSim(simKey);
    if (suspended) setSuspended(false);
  }

  useEffect(() => {
    let live = true;
    void loadWorkplaceEnv().then((saved) => {
      if (!live) return;
      if (saved) adoptWorkplaceEnv(saved);
      else markWorkplaceHydrated();
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!edit.hydrated) return;
    const timer = window.setTimeout(() => {
      void saveWorkplaceEnv(edit.config).catch(() => undefined);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [edit.config, edit.hydrated]);

  function navigate(roomId: string | null, deviceId: string | null, mode: NetworkMode = network, openComputer = false) {
    const next = new URLSearchParams();
    const envId = search.get("env");
    if (envId) next.set("env", envId);
    if (search.get("mode") === "edit") next.set("mode", "edit");
    if (roomId) next.set("room", roomId);
    if (deviceId) next.set("device", deviceId);
    if (openComputer && deviceId) next.set("use", "1");
    if (mode !== "off") next.set("net", mode);
    const query = next.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  function setEditing(on: boolean) {
    const next = new URLSearchParams(search.toString());
    if (on) {
      next.set("mode", "edit");
      next.delete("device");
      next.delete("use");
      cancelPlace();
    } else next.delete("mode");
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
  function openComputer(deviceId: string) {
    const target = env.devices.get(deviceId) ?? env.config.devices.find((item) => item.hostname === deviceId);
    if (!target || !windowsDesk(target)) return;
    navigate(target.roomId, target.hostname, network, true);
  }
  function activateDevice(deviceId: string) {
    const target = env.devices.get(deviceId);
    if (!target) return;
    if (level === "room" && windowsDesk(target)) {
      openComputer(target.id);
      return;
    }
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
    if ((using || device) && room) navigate(room.id, null);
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
  function setNetwork(mode: NetworkMode) {
    if (mode !== "traffic") setSelectedFlowId(null);
    navigate(room?.id ?? null, using ? simDevice?.hostname ?? null : device?.id ?? null, mode, using);
  }
  function selectFlow(id: string | null) {
    setSelectedFlowId(id);
  }
  function toggleFlowType(type: FlowType) {
    setFlowTypeMap((current) => ({ ...current, [type]: !current[type] }));
  }
  function setFlowTypes(on: boolean) {
    setFlowTypeMap(Object.fromEntries(FLOW_TYPES.map((type) => [type, on])) as Record<FlowType, boolean>);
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
    network,
    quality,
    reduced,
    selectedFlowId,
    flowTypes,
    command,
    commandId,
    using,
    simDevice,
    suspended,
    setSuspended,
    setHover,
    setQuality,
    setNetwork,
    selectFlow,
    toggleFlowType,
    setFlowTypes,
    toggleCover,
    toggleFacing,
    highlightPort,
    enterWorkplace,
    enterRoom,
    enterDevice,
    openComputer,
    activateDevice,
    activateRack,
    closeRack,
    goBack,
    issue,
    editing,
    setEditing,
    editTool: edit.tool,
    editSelection: edit.selection,
    placing: edit.placing,
    moving: edit.moving,
    gridOn: edit.grid,
    cableFrom: edit.cableFrom,
    picker: edit.picker,
    toasts: edit.toasts,
    dialog: edit.dialog,
    canUndo: edit.past.length > 0,
    canRedo: edit.future.length > 0,
    setEditTool,
    toggleEditGrid,
    beginPlace,
    cancelPlace,
    rotatePlacement,
    selectEdit,
    chooseCable,
    commitPlace,
    commitMove,
    startMove,
    nudgeSelection,
    duplicateSelection,
    deleteSelection,
    requestRemove,
    updateDevice,
    relocateUnit,
    undoEdit,
    redoEdit,
    resetEditEnvironment,
    importEditEnvironment,
    dismissToast,
    closeEditDialog,
    confirmEditDialog,
  };

  return <WorkplaceContext.Provider value={value}>{children}</WorkplaceContext.Provider>;
}

export function useWorkplace() {
  const value = useContext(WorkplaceContext);
  if (!value) throw new Error("Workplace controls are unavailable.");
  return value;
}
