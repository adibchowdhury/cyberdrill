import {
  U,
  isRackPlacement,
  type Device,
  type DeviceKind,
  type EnvironmentConfig,
  type Link,
  type Port,
  type Rack,
  type RackKind,
  type RackStyle,
} from "@/lib/workplace/types";

export type Frame = {
  position: [number, number, number];
  rotationY: number;
  size: [number, number, number];
};

export const TRAY_Y = 2.6;

export const BUILDING = { minX: 0, maxX: 34, minZ: 0, maxZ: 22 };

export const BUILDING_CENTER: [number, number] = [(BUILDING.minX + BUILDING.maxX) / 2, (BUILDING.minZ + BUILDING.maxZ) / 2];

export function buildingDiagonal() {
  return Math.hypot(BUILDING.maxX - BUILDING.minX, BUILDING.maxZ - BUILDING.minZ);
}

export const COLD_AISLES = [
  { minX: 23.45, maxX: 24.6, minZ: 9.85, maxZ: 14.25 },
  { minX: 27.9, maxX: 29.05, minZ: 9.85, maxZ: 14.25 },
];

const CORRIDOR_Z = [8, 17.45] as const;

export function rackHeight(units: number) {
  if (units >= 40) return 2;
  return 0.08 + units * U;
}

export const RAIL_OPENING = 0.483;
export const RACK_BASE = 0.1;

export function rackStyle(rack: Rack): RackStyle {
  if (rack.style) return rack.style;
  if (rack.kind === "two-post") return "two-post";
  if (rack.kind === "open") return "four-post-open";
  return "cabinet";
}

export function rackFootprint(rack: Rack): { width: number; depth: number } {
  const style = rackStyle(rack);
  if (style === "two-post") return { width: 0.643, depth: 0.6 };
  return { width: 0.6, depth: 1.07 };
}

export function rackDepth(kind: RackKind) {
  if (kind === "two-post") return 0.6;
  if (kind === "wall") return 0.36;
  if (kind === "open") return 1.07;
  return 1.07;
}

export function rackWidth() {
  return 0.6;
}

export function deviceDepth(kind: DeviceKind) {
  if (kind === "switch" || kind === "patch-panel" || kind === "cable-manager" || kind === "kvm" || kind === "router" || kind === "firewall" || kind === "console-server") {
    return 0.34;
  }
  if (kind === "tape-library") return 0.78;
  if (kind === "ups") return 0.28;
  return 0.72;
}

export function openRackDepth(kind: DeviceKind) {
  if (kind === "patch-panel" || kind === "cable-manager") return 0.12;
  if (kind === "router" || kind === "firewall") return 0.5;
  if (kind === "ups") return 0.6;
  if (kind === "switch" || kind === "console-server") return 0.4;
  return 0.36;
}

export function deviceSize(device: Device): [number, number, number] {
  if (isRackPlacement(device.placement)) {
    return [0.448, device.placement.uHeight * U * 0.94, deviceDepth(device.kind)];
  }
  switch (device.kind) {
    case "pdu":
      return [0.055, 1.86, 0.08];
    case "crac":
      return [0.6, 2, 1.07];
    case "workstation":
    case "laptop":
      return [1.6, 1.25, 1.15];
    case "printer":
      return [0.72, 1.02, 0.52];
    case "access-point":
      return [0.22, 0.04, 0.22];
    case "employee":
      return [0.48, 1.25, 0.42];
    case "laptop-cart":
      return [0.7, 1.1, 0.46];
    case "video-wall":
      return [2.16, 1.12, 0.08];
    case "fiber-enclosure":
      return [0.48, 0.4, 0.12];
    case "kiosk":
      return [0.42, 1.4, 0.36];
    case "badge-reader":
      return [0.14, 0.2, 0.06];
    case "secure-storage":
      return [0.5, 1.32, 0.46];
    case "phone":
      return [0.2, 0.08, 0.16];
    case "display":
      return [1.4, 0.8, 0.06];
    case "conference-bar":
      return [0.72, 0.1, 0.14];
    case "presentation":
      return [0.14, 0.04, 0.14];
    case "conference-table":
      return [2.4, 0.76, 1.2];
    case "spare-equipment":
      return [0.46, 0.32, 0.36];
    case "sensor":
      return [0.12, 0.08, 0.04];
    case "generator":
      return [2.5, 2.1, 1.45];
    case "transfer-switch":
      return [0.85, 1.7, 0.5];
    case "condenser":
      return [1.55, 1.15, 1.2];
    case "transformer":
      return [1.5, 1.6, 1.25];
    case "cable-manager":
      return [0.15, 2.1, 0.2];
    case "patch-panel":
      return [0.4, 0.09, 0.04];
    default:
      return [0.5, 0.4, 0.4];
  }
}

export function deviceFrame(config: EnvironmentConfig, device: Device): Frame {
  const placement = device.placement;
  if (!isRackPlacement(placement)) {
    return { position: placement.position, rotationY: placement.rotationY, size: deviceSize(device) };
  }
  const rack = config.racks.find((item) => item.id === placement.rackId);
  const cabinetSize = deviceSize(device);
  if (!rack) return { position: [0, cabinetSize[1] / 2, 0], rotationY: 0, size: cabinetSize };
  if (rackStyle(rack) === "cabinet") {
    const y = rack.position[1] + 0.04 + (placement.uPosition - 1) * U + (placement.uHeight * U) / 2;
    return { position: [rack.position[0], y, rack.position[2]], rotationY: rack.rotationY, size: cabinetSize };
  }
  const depth = openRackDepth(device.kind);
  const height = placement.uHeight * U;
  const size: [number, number, number] = [0.44, height, depth];
  const localY = rack.position[1] + RACK_BASE + (placement.uPosition - 1) * U + height / 2;
  const localZ = rackStyle(rack) === "two-post" ? 0 : rackFootprint(rack).depth / 2 - depth / 2;
  const position = worldPoint({ position: rack.position, rotationY: rack.rotationY, size }, [0, localY - rack.position[1], localZ]);
  return { position, rotationY: rack.rotationY, size };
}

export function worldPoint(frame: Frame, local: [number, number, number]): [number, number, number] {
  const cos = Math.cos(frame.rotationY);
  const sin = Math.sin(frame.rotationY);
  return [
    frame.position[0] + local[0] * cos + local[2] * sin,
    frame.position[1] + local[1],
    frame.position[2] - local[0] * sin + local[2] * cos,
  ];
}

export function portLocal(device: Device, port: Port, size: [number, number, number]): [number, number, number] {
  const siblings = device.ports.filter((item) => item.kind === port.kind);
  const index = Math.max(0, siblings.findIndex((item) => item.id === port.id));
  const span = Math.min(size[0] * 0.72, siblings.length * 0.018);
  const x = siblings.length <= 1 ? 0 : -span / 2 + (index * span) / (siblings.length - 1);
  const rear = port.kind === "power";
  const z = (rear ? -1 : 1) * (size[2] / 2 + 0.008);
  const y = rear ? -size[1] * 0.18 : size[1] * 0.05;
  return [x, y, z];
}

export function portWorld(config: EnvironmentConfig, device: Device, port: Port) {
  const frame = deviceFrame(config, device);
  return worldPoint(frame, portLocal(device, port, frame.size));
}

export function rackOf(config: EnvironmentConfig, device: Device): Rack | null {
  if (!isRackPlacement(device.placement)) return null;
  return config.racks.find((rack) => rack.id === (device.placement as { rackId: string }).rackId) ?? null;
}

export function roomCenter(room: { bounds: { min: [number, number]; max: [number, number] } }): [number, number] {
  return [(room.bounds.min[0] + room.bounds.max[0]) / 2, (room.bounds.min[1] + room.bounds.max[1]) / 2];
}

export function nearestTrayPoint(x: number, z: number): [number, number, number] {
  const cx = Math.min(Math.max(x, BUILDING.minX), BUILDING.maxX);
  const edge = Math.abs(z - CORRIDOR_Z[0]) <= Math.abs(z - CORRIDOR_Z[1]) ? CORRIDOR_Z[0] : CORRIDOR_Z[1];
  return [cx, TRAY_Y, edge];
}

function alongCorridor(from: [number, number, number], to: [number, number, number]): [number, number, number][] {
  if (Math.abs(from[2] - to[2]) < 0.08) return [from, to];
  return [from, [from[0], TRAY_Y, to[2]], to];
}

export const ROOM_TRAYS: Record<string, [number, number, number][][]> = {};

export function linkRoute(config: EnvironmentConfig, link: Link): [number, number, number][] {
  const fromDevice = config.devices.find((device) => device.id === link.from.deviceId);
  const toDevice = config.devices.find((device) => device.id === link.to.deviceId);
  const fromPort = fromDevice?.ports.find((port) => port.id === link.from.portId);
  const toPort = toDevice?.ports.find((port) => port.id === link.to.portId);
  if (!fromDevice || !toDevice || !fromPort || !toPort) return [];
  const start = portWorld(config, fromDevice, fromPort);
  const end = portWorld(config, toDevice, toPort);
  const upStart: [number, number, number] = [start[0], TRAY_Y, start[2]];
  const upEnd: [number, number, number] = [end[0], TRAY_Y, end[2]];
  const tray = alongCorridor(nearestTrayPoint(start[0], start[2]), nearestTrayPoint(end[0], end[2]));
  return [start, upStart, ...tray, upEnd, end];
}

export function inRackCable(config: EnvironmentConfig, link: Link) {
  const fromDevice = config.devices.find((device) => device.id === link.from.deviceId);
  const toDevice = config.devices.find((device) => device.id === link.to.deviceId);
  const fromPort = fromDevice?.ports.find((port) => port.id === link.from.portId);
  const toPort = toDevice?.ports.find((port) => port.id === link.to.portId);
  if (!fromDevice || !toDevice || !fromPort || !toPort) return null;
  const fromRack = isRackPlacement(fromDevice.placement) ? fromDevice.placement.rackId : null;
  const toRack = isRackPlacement(toDevice.placement) ? toDevice.placement.rackId : null;
  const local = fromRack && fromRack === toRack;
  const powerBeside = link.medium === "power" && fromDevice.roomId === toDevice.roomId;
  if (!local && !powerBeside) return null;
  const start = portWorld(config, fromDevice, fromPort);
  const end = portWorld(config, toDevice, toPort);
  const lift: [number, number, number] = [(start[0] + end[0]) / 2, Math.max(start[1], end[1]) + 0.12, (start[2] + end[2]) / 2];
  return [start, lift, end];
}

export function dropRoute(config: EnvironmentConfig, deviceId: string) {
  const device = config.devices.find((item) => item.id === deviceId);
  const port = device?.ports[0];
  if (!device || !port) return null;
  const start = portWorld(config, device, port);
  const top: [number, number, number] = [start[0], TRAY_Y, start[2]];
  return [start, top, nearestTrayPoint(start[0], start[2])];
}

export function sameRoomCable(config: EnvironmentConfig, link: Link) {
  const local = inRackCable(config, link);
  if (local) return local;
  const fromDevice = config.devices.find((device) => device.id === link.from.deviceId);
  const toDevice = config.devices.find((device) => device.id === link.to.deviceId);
  const fromPort = fromDevice?.ports.find((port) => port.id === link.from.portId);
  const toPort = toDevice?.ports.find((port) => port.id === link.to.portId);
  if (!fromDevice || !toDevice || !fromPort || !toPort || fromDevice.roomId !== toDevice.roomId) return null;
  const start = portWorld(config, fromDevice, fromPort);
  const end = portWorld(config, toDevice, toPort);
  const mid: [number, number, number] = [(start[0] + end[0]) / 2, Math.max(start[1], end[1]) + 0.18, (start[2] + end[2]) / 2];
  return [start, mid, end];
}

export function externalDrops(config: EnvironmentConfig) {
  const drops = new Map<string, { id: string; color: string; points: [number, number, number][] }>();
  for (const link of config.links) {
    if (inRackCable(config, link)) continue;
    for (const end of [link.from.deviceId, link.to.deviceId]) {
      const device = config.devices.find((item) => item.id === end);
      if (!device) continue;
      const rack = rackOf(config, device);
      const key = rack?.id ?? device.id;
      if (drops.has(key)) continue;
      const frame = deviceFrame(config, device);
      const x = rack ? rack.position[0] : frame.position[0];
      const z = rack ? rack.position[2] : frame.position[2];
      const y = rack ? rack.position[1] + rackHeight(rack.units) : frame.position[1] + frame.size[1] / 2;
      const top: [number, number, number] = [x, TRAY_Y, z];
      drops.set(key, { id: key, color: link.color, points: [[x, y, z], top] });
    }
  }
  return [...drops.values()];
}

export function roomPairKey(roomA: string, roomB: string) {
  return [roomA, roomB].sort().join(":");
}
