import { building } from "@/lib/workplace/building";
import { catalogItem, isRackItem, type CatalogItem } from "@/lib/workplace/catalog";
import { deviceSize, rackFootprint } from "@/lib/workplace/placement";
import { isRackPlacement, type Device, type EnvironmentConfig, type Link, type Port, type PortKind, type Rack, type Room } from "@/lib/workplace/types";
import { validateEnvironment } from "@/lib/workplace/validate";
import { validateGeometry } from "@/lib/workplace/validate-geometry";
import { WALLS } from "@/lib/workplace/walls";

export const CELL = 0.6;

const ROOM_CODE: Record<string, string> = {
  finance: "FIN",
  sales: "SAL",
  operations: "OPS",
  hr: "HR",
  conference: "CNF",
  reception: "REC",
  "it-operations": "IT",
  network: "NET",
  datacenter: "DC",
  break: "BRK",
  manager: "MGR",
  "service-yard": "YRD",
};

const KIND_CODE: Partial<Record<Device["kind"], string>> = {
  workstation: "WS",
  laptop: "LT",
  phone: "PH",
  printer: "PRN",
  server: "SRV",
  storage: "STO",
  "drive-shelf": "STO",
  "tape-library": "BAK",
  switch: "SW",
  router: "RTR",
  firewall: "FW",
  "access-point": "AP",
  "patch-panel": "PP",
  "console-server": "CON",
  ups: "UPS",
  pdu: "PDU",
  crac: "CRAC",
  "badge-reader": "BDG",
};

const DECOR: { x: number; z: number; w: number; d: number }[] = [
  { x: 4.5, z: 19.2, w: 1.4, d: 1.4 },
  { x: 20.35, z: 21.15, w: 1.5, d: 2.2 },
  { x: 15.4, z: 19.7, w: 1.5, d: 1.5 },
  { x: 18.6, z: 19.7, w: 1.5, d: 1.5 },
  { x: 6.82, z: 15.45, w: 0.5, d: 2.3 },
  { x: 7.3, z: 21.2, w: 1, d: 0.4 },
  ...[
    [0.75, 0.75], [6.25, 0.75], [0.75, 6.25], [6.25, 6.25], [7.75, 0.75], [13.05, 0.75], [7.75, 6.25], [13.05, 6.25],
    [14.55, 0.75], [20.05, 0.75], [14.55, 6.25], [20.05, 6.25], [21.55, 0.75], [25.75, 0.75], [21.55, 6.25], [25.75, 6.25],
    [27.25, 0.75], [33.25, 0.75], [27.25, 6.25], [33.25, 6.25], [1.15, 8.6], [5.15, 8.4], [1.1, 16.2], [5.15, 20.6],
    [7.05, 9.75], [15.45, 9.75], [14.4, 21.4], [7.05, 18.95],
  ].map(([x, z]) => ({ x: x ?? 0, z: z ?? 0, w: 0.5, d: 0.5 })),
];

export type Pose = { x: number; z: number; turns: number; rackId?: string };

export function environmentProblem(config: EnvironmentConfig) {
  try {
    validateEnvironment(config);
  } catch (error) {
    return error instanceof Error ? error.message : "This environment is invalid.";
  }
  return validateGeometry(config)[0] ?? null;
}

export function snapCell(x: number, z: number): [number, number] {
  return [Math.round(x / CELL - 0.5) * CELL + CELL / 2, Math.round(z / CELL - 0.5) * CELL + CELL / 2];
}

export function roomAt(config: EnvironmentConfig, x: number, z: number) {
  return config.rooms.find((room) => x >= room.bounds.min[0] && x < room.bounds.max[0] && z >= room.bounds.min[1] && z < room.bounds.max[1]) ?? null;
}

function yawOf(turns: number) {
  return ((turns % 4) + 4) % 4 * (Math.PI / 2);
}

function overlaps(a: { minX: number; maxX: number; minZ: number; maxZ: number }, b: { minX: number; maxX: number; minZ: number; maxZ: number }) {
  return a.minX < b.maxX - 0.02 && a.maxX > b.minX + 0.02 && a.minZ < b.maxZ - 0.02 && a.maxZ > b.minZ + 0.02;
}

function box(x: number, z: number, w: number, d: number) {
  return { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 };
}

function itemBox(item: CatalogItem, x: number, z: number, turns: number) {
  const swap = ((turns % 4) + 4) % 2 === 1;
  const w = (swap ? item.cells[1] : item.cells[0]) * CELL;
  const d = (swap ? item.cells[0] : item.cells[1]) * CELL;
  return box(x, z, w, d);
}

function deviceBox(device: Device) {
  if (isRackPlacement(device.placement)) return null;
  const size = deviceSize(device);
  const yaw = device.placement.rotationY;
  const w = Math.abs(size[0] * Math.cos(yaw)) + Math.abs(size[2] * Math.sin(yaw));
  const d = Math.abs(size[0] * Math.sin(yaw)) + Math.abs(size[2] * Math.cos(yaw));
  return box(device.placement.position[0], device.placement.position[2], w, d);
}

function rackBox(rack: Rack) {
  const foot = rackFootprint(rack);
  const yaw = rack.rotationY;
  const w = Math.abs(foot.width * Math.cos(yaw)) + Math.abs(foot.depth * Math.sin(yaw));
  const d = Math.abs(foot.width * Math.sin(yaw)) + Math.abs(foot.depth * Math.cos(yaw));
  return box(rack.position[0], rack.position[2], w, d);
}

function doorBoxes() {
  const found: { minX: number; maxX: number; minZ: number; maxZ: number }[] = [];
  for (const wall of WALLS) {
    for (const opening of wall.openings) {
      if (opening.kind === "window") continue;
      const span = opening.width;
      if (wall.axis === "z") found.push(box(opening.center, wall.at, span, span));
      else found.push(box(wall.at, opening.center, span, span));
    }
  }
  return found;
}

const DOORS = doorBoxes();

function anchorY(item: CatalogItem, desk?: Device) {
  if (item.mount === "ceiling") return building.wallHeight - 0.08;
  if (item.mount === "wall") return 1.05;
  if (item.mount === "desk") return (desk && !isRackPlacement(desk.placement) ? desk.placement.position[1] : 0.625) + 0.16;
  if (item.kind === "workstation" || item.kind === "laptop") return 0.625;
  if (item.kind === "printer") return 0.51;
  if (item.kind === "ups" || item.kind === "crac") return 1;
  if (item.kind === "pdu") return 1.1;
  return 0.5;
}

export function rackUnder(config: EnvironmentConfig, x: number, z: number) {
  let best: Rack | null = null;
  let bestDistance = Infinity;
  for (const rack of config.racks) {
    const area = rackBox(rack);
    if (x < area.minX || x > area.maxX || z < area.minZ || z > area.maxZ) continue;
    const distance = Math.hypot(x - rack.position[0], z - rack.position[2]);
    if (distance < bestDistance) {
      best = rack;
      bestDistance = distance;
    }
  }
  return best;
}

export function freeU(config: EnvironmentConfig, rack: Rack, height: number, ignoreId?: string) {
  const used = config.devices.filter((device) => device.id !== ignoreId && isRackPlacement(device.placement) && device.placement.rackId === rack.id);
  for (let start = rack.units - height + 1; start >= 1; start -= 1) {
    const end = start + height - 1;
    const hit = used.some((device) => {
      if (!isRackPlacement(device.placement)) return false;
      const open = device.placement.uPosition;
      const close = open + device.placement.uHeight - 1;
      return start <= close && end >= open;
    });
    if (!hit) return start;
  }
  return null;
}

function hostDesk(config: EnvironmentConfig, x: number, z: number) {
  return config.devices.find((device) => {
    if (device.kind !== "workstation" && device.kind !== "laptop") return false;
    const area = deviceBox(device);
    return area ? x >= area.minX && x <= area.maxX && z >= area.minZ && z <= area.maxZ : false;
  }) ?? null;
}

function nextSerial(config: EnvironmentConfig, prefix: string) {
  let highest = 0;
  const take = (value: string) => {
    if (!value.startsWith(prefix)) return;
    const serial = Number(value.slice(prefix.length));
    if (serial > highest) highest = serial;
  };
  for (const device of config.devices) take(device.hostname);
  for (const rack of config.racks) take(rack.id);
  return highest + 1;
}

function nextHostname(config: EnvironmentConfig, room: Room, kind: Device["kind"]) {
  const prefix = `HL-${ROOM_CODE[room.kind] ?? "GEN"}-${KIND_CODE[kind] ?? "DEV"}`;
  return `${prefix}${String(nextSerial(config, prefix)).padStart(2, "0")}`;
}

function nextRackId(config: EnvironmentConfig, room: Room) {
  const prefix = `HL-${ROOM_CODE[room.kind] ?? "GEN"}-RK`;
  return `${prefix}${String(nextSerial(config, prefix)).padStart(2, "0")}`;
}

function freeIp(config: EnvironmentConfig, room: Room) {
  const base = room.segment.split("/")[0] ?? "";
  const parts = base.split(".");
  if (parts.length !== 4) return undefined;
  const prefix = parts.slice(0, 3).join(".");
  const used = new Set(config.devices.map((device) => device.ip).filter((ip): ip is string => Boolean(ip)));
  for (let host = 11; host <= 240; host += 1) {
    const ip = `${prefix}.${host}`;
    if (!used.has(ip)) return ip;
  }
  return undefined;
}

function stampPorts(id: string, templates: CatalogItem["ports"]): Port[] {
  const ports: Port[] = [];
  for (const template of templates) {
    for (let index = 0; index < template.count; index += 1) {
      ports.push({ id: `${id}-${template.prefix}${index + 1}`, kind: template.kind, index, label: `${template.prefix}${index + 1}` });
    }
  }
  return ports;
}

function wallPose(room: Room, x: number, z: number): { x: number; z: number; yaw: number } | null {
  const edges = [
    { axis: "z" as const, at: room.bounds.min[1], inward: 1 },
    { axis: "z" as const, at: room.bounds.max[1], inward: -1 },
    { axis: "x" as const, at: room.bounds.min[0], inward: 1 },
    { axis: "x" as const, at: room.bounds.max[0], inward: -1 },
  ];
  let best: { x: number; z: number; yaw: number; distance: number } | null = null;
  for (const edge of edges) {
    const distance = edge.axis === "z" ? Math.abs(z - edge.at) : Math.abs(x - edge.at);
    if (best && distance >= best.distance) continue;
    const along = edge.axis === "z" ? x : z;
    const min = edge.axis === "z" ? room.bounds.min[0] : room.bounds.min[1];
    const max = edge.axis === "z" ? room.bounds.max[0] : room.bounds.max[1];
    const clamped = Math.min(max - 0.3, Math.max(min + 0.3, along));
    const inset = edge.at + edge.inward * 0.08;
    const pose = edge.axis === "z" ? { x: clamped, z: inset, yaw: edge.inward > 0 ? 0 : Math.PI } : { x: inset, z: clamped, yaw: edge.inward > 0 ? Math.PI / 2 : -Math.PI / 2 };
    best = { ...pose, distance };
  }
  return best ? { x: best.x, z: best.z, yaw: best.yaw } : null;
}

export function placementProblem(config: EnvironmentConfig, item: CatalogItem, x: number, z: number, turns: number, ignoreId?: string) {
  if (item.mount === "rack") {
    const rack = rackUnder(config, x, z);
    if (!rack) return "Drop rack equipment onto a rack.";
    if (freeU(config, rack, item.uHeight ?? 1, ignoreId) === null) return "That rack is full.";
    return null;
  }
  const room = roomAt(config, x, z);
  if (!room) return "Place it inside a room.";
  if (isRackItem(item)) {
    const area = itemBox(item, x, z, turns);
    const margin = 0.12;
    if (area.minX < room.bounds.min[0] + margin || area.maxX > room.bounds.max[0] - margin || area.minZ < room.bounds.min[1] + margin || area.maxZ > room.bounds.max[1] - margin) {
      return "That rack leaves the room.";
    }
  }
  if (item.mount === "desk") {
    if (!hostDesk(config, x, z)) return "Place the phone on a desk.";
    return null;
  }
  const area = itemBox(item, x, z, turns);
  const pad = 0.18;
  if (area.minX < room.bounds.min[0] + pad || area.maxX > room.bounds.max[0] - pad || area.minZ < room.bounds.min[1] + pad || area.maxZ > room.bounds.max[1] - pad) {
    return "That spot is inside a wall.";
  }
  if (item.mount === "floor" && DOORS.some((door) => overlaps(area, door))) return "That spot is in a door swing.";
  if (item.mount === "floor" && DECOR.some((decor) => overlaps(area, box(decor.x, decor.z, decor.w, decor.d)))) return "That spot is blocked.";
  if (item.mount === "floor") {
    for (const device of config.devices) {
      if (device.id === ignoreId) continue;
      if (item.mount === "floor" && device.kind === "access-point") continue;
      const other = deviceBox(device);
      if (other && overlaps(area, other)) return "That overlaps another item.";
    }
    for (const rack of config.racks) {
      if (rack.id === ignoreId) continue;
      if (overlaps(area, rackBox(rack))) return "That overlaps a rack.";
    }
  }
  if (item.mount === "ceiling") {
    for (const device of config.devices) {
      if (device.id === ignoreId || device.kind !== "access-point" || isRackPlacement(device.placement)) continue;
      if (Math.hypot(device.placement.position[0] - x, device.placement.position[2] - z) < 0.5) return "That overlaps another access point.";
    }
  }
  if (item.mount === "wall") {
    for (const device of config.devices) {
      if (device.id === ignoreId || device.kind !== "badge-reader" || isRackPlacement(device.placement)) continue;
      if (Math.hypot(device.placement.position[0] - x, device.placement.position[2] - z) < 0.35) return "That overlaps another wall device.";
    }
  }
  return null;
}

function makeDevice(config: EnvironmentConfig, item: CatalogItem, room: Room, placement: Device["placement"]): Device {
  const hostname = nextHostname(config, room, item.kind);
  return {
    id: hostname,
    hostname,
    kind: item.kind,
    model: item.name,
    roomId: room.id,
    placement,
    role: item.role,
    os: item.os,
    ip: freeIp(config, room),
    components: item.kind === "server" || item.kind === "storage" ? [{ id: `${hostname}-PART-PSU1`, kind: "psu", slot: "PSU1", label: "PSU 1" }] : [{ id: `${hostname}-PART-NIC1`, kind: "nic", slot: "NIC1", label: "NIC 1" }],
    ports: stampPorts(hostname, item.ports),
    interfaces: item.interfaces,
  };
}

export function placeItem(config: EnvironmentConfig, itemId: string, x: number, z: number, turns: number): { config: EnvironmentConfig } | { error: string } {
  const item = catalogItem(itemId);
  if (!item) return { error: "That hardware is not in the catalog." };
  const problem = placementProblem(config, item, x, z, turns);
  if (problem) return { error: problem };
  if (item.mount === "rack") {
    const rack = rackUnder(config, x, z);
    if (!rack) return { error: "Drop rack equipment onto a rack." };
    const uPosition = freeU(config, rack, item.uHeight ?? 1);
    if (uPosition === null) return { error: "That rack is full." };
    const room = config.rooms.find((entry) => entry.id === rack.roomId);
    if (!room) return { error: "That rack is not in a room." };
    const device = makeDevice(config, item, room, { rackId: rack.id, uPosition, uHeight: item.uHeight ?? 1 });
    return { config: { ...config, devices: [...config.devices, device] } };
  }
  if (isRackItem(item)) {
    const room = roomAt(config, x, z);
    if (!room) return { error: "Place it inside a room." };
    const id = nextRackId(config, room);
    const rack: Rack = {
      id,
      name: id,
      kind: item.rackKind ?? "four-post",
      style: item.rackStyle,
      roomId: room.id,
      units: item.rackUnits ?? 42,
      position: [x, 0, z],
      rotationY: yawOf(turns),
    };
    const next = { ...config, racks: [...config.racks, rack] };
    const invalid = environmentProblem(next);
    if (invalid) return { error: invalid };
    return { config: next };
  }
  const room = roomAt(config, x, z);
  if (!room) return { error: "Place it inside a room." };
  let px = x;
  let pz = z;
  let yaw = yawOf(turns);
  const desk = item.mount === "desk" ? hostDesk(config, x, z) : null;
  if (item.mount === "wall") {
    const snapped = wallPose(room, x, z);
    if (!snapped) return { error: "Snap it to a wall." };
    px = snapped.x;
    pz = snapped.z;
    yaw = snapped.yaw;
  }
  const device = makeDevice(config, item, room, { position: [px, anchorY(item, desk ?? undefined), pz], rotationY: yaw, surface: item.mount === "desk" ? "desk" : "floor" });
  const next = { ...config, devices: [...config.devices, device] };
  const invalid = environmentProblem(next);
  if (invalid) return { error: invalid };
  return { config: next };
}

export function moveTarget(config: EnvironmentConfig, id: string, x: number, z: number, turns: number): { config: EnvironmentConfig } | { error: string } {
  const rack = config.racks.find((item) => item.id === id);
  if (rack) {
    const room = roomAt(config, x, z);
    if (!room) return { error: "Place it inside a room." };
    const nextRack = { ...rack, roomId: room.id, position: [x, 0, z] as [number, number, number], rotationY: yawOf(turns) };
    const next = { ...config, racks: config.racks.map((item) => (item.id === id ? nextRack : item)), devices: config.devices.map((device) => (isRackPlacement(device.placement) && device.placement.rackId === id ? { ...device, roomId: room.id } : device)) };
    const invalid = environmentProblem(next);
    if (invalid) return { error: invalid };
    return { config: next };
  }
  const device = config.devices.find((item) => item.id === id);
  if (!device || isRackPlacement(device.placement)) return { error: "Rack equipment moves inside its rack." };
  const room = roomAt(config, x, z);
  if (!room) return { error: "Place it inside a room." };
  const moved = { ...device, roomId: room.id, placement: { ...device.placement, position: [x, device.placement.position[1], z] as [number, number, number], rotationY: yawOf(turns) } };
  const size = deviceSize(moved);
  const spanW = Math.abs(size[0] * Math.cos(yawOf(turns))) + Math.abs(size[2] * Math.sin(yawOf(turns)));
  const spanD = Math.abs(size[0] * Math.sin(yawOf(turns))) + Math.abs(size[2] * Math.cos(yawOf(turns)));
  const area = box(x, z, spanW, spanD);
  if (device.kind !== "phone" && device.kind !== "access-point" && device.kind !== "badge-reader") {
    if (DOORS.some((door) => overlaps(area, door))) return { error: "That spot is in a door swing." };
    if (DECOR.some((decor) => overlaps(area, box(decor.x, decor.z, decor.w, decor.d)))) return { error: "That spot is blocked." };
    for (const other of config.devices) {
      if (other.id === id) continue;
      const footprint = deviceBox(other);
      if (footprint && overlaps(area, footprint)) return { error: "That overlaps another item." };
    }
    for (const other of config.racks) {
      if (overlaps(area, rackBox(other))) return { error: "That overlaps a rack." };
    }
  }
  const next = { ...config, devices: config.devices.map((item) => (item.id === id ? moved : item)) };
  const invalid = environmentProblem(next);
  if (invalid) return { error: invalid };
  return { config: next };
}

export function rotateTarget(config: EnvironmentConfig, id: string): { config: EnvironmentConfig } | { error: string } {
  const rack = config.racks.find((item) => item.id === id);
  if (rack) return moveTarget(config, id, rack.position[0], rack.position[2], Math.round(rack.rotationY / (Math.PI / 2)) + 1);
  const device = config.devices.find((item) => item.id === id);
  if (!device || isRackPlacement(device.placement)) return { error: "That equipment stays in its rack." };
  return moveTarget(config, id, device.placement.position[0], device.placement.position[2], Math.round(device.placement.rotationY / (Math.PI / 2)) + 1);
}

export function occupants(config: EnvironmentConfig, id: string) {
  const rack = config.racks.find((item) => item.id === id);
  if (rack) return config.devices.filter((device) => isRackPlacement(device.placement) && device.placement.rackId === id);
  const desk = config.devices.find((item) => item.id === id);
  if (!desk || (desk.kind !== "workstation" && desk.kind !== "laptop") || isRackPlacement(desk.placement)) return [];
  const area = deviceBox(desk);
  if (!area) return [];
  return config.devices.filter((device) => {
    if (device.id === id || device.kind !== "phone" || isRackPlacement(device.placement)) return false;
    return device.placement.position[0] >= area.minX && device.placement.position[0] <= area.maxX && device.placement.position[2] >= area.minZ && device.placement.position[2] <= area.maxZ;
  });
}

export function removalPrompt(config: EnvironmentConfig, id: string) {
  const count = occupants(config, id).length;
  if (!count) return null;
  const rack = config.racks.some((item) => item.id === id);
  return rack ? `Remove rack and ${count} device${count === 1 ? "" : "s"}?` : `Remove desk and ${count} device${count === 1 ? "" : "s"}?`;
}

function dropIds(config: EnvironmentConfig, ids: Set<string>): EnvironmentConfig {
  return {
    ...config,
    racks: config.racks.filter((rack) => !ids.has(rack.id)),
    devices: config.devices.filter((device) => !ids.has(device.id) && !(isRackPlacement(device.placement) && ids.has(device.placement.rackId))),
    links: config.links.filter((link) => !ids.has(link.from.deviceId) && !ids.has(link.to.deviceId)),
  };
}

export function removeTarget(config: EnvironmentConfig, id: string, withContents: boolean): { config: EnvironmentConfig } | { error: string } {
  const ids = new Set<string>([id]);
  if (withContents) for (const device of occupants(config, id)) ids.add(device.id);
  if (!withContents && occupants(config, id).length > 0 && config.racks.some((rack) => rack.id === id)) {
    return { error: "Remove the equipment in the rack first." };
  }
  const next = dropIds(config, ids);
  next.links = next.links.filter((link) => next.devices.some((device) => device.id === link.from.deviceId) && next.devices.some((device) => device.id === link.to.deviceId));
  const invalid = environmentProblem(next);
  if (invalid) return { error: invalid };
  return { config: next };
}

export function duplicateTarget(config: EnvironmentConfig, id: string): { config: EnvironmentConfig } | { error: string } {
  const device = config.devices.find((item) => item.id === id);
  if (!device) {
    const rack = config.racks.find((item) => item.id === id);
    const room = rack ? config.rooms.find((item) => item.id === rack.roomId) : null;
    if (!rack || !room) return { error: "Nothing is selected." };
    const copyId = nextRackId(config, room);
    const copy: Rack = { ...rack, id: copyId, name: copyId, position: [rack.position[0] + CELL, 0, rack.position[2]] };
    const next = { ...config, racks: [...config.racks, copy] };
    const invalid = environmentProblem(next);
    if (invalid) return { error: invalid };
    return { config: next };
  }
  if (isRackPlacement(device.placement)) {
    const placement = device.placement;
    const host = config.racks.find((item) => item.id === placement.rackId);
    if (!host) return { error: "That rack is missing." };
    const uPosition = freeU(config, host, placement.uHeight);
    if (uPosition === null) return { error: "That rack is full." };
    const room = config.rooms.find((item) => item.id === device.roomId);
    if (!room) return { error: "That device is not in a room." };
    const hostname = nextHostname(config, room, device.kind);
    const copy: Device = {
      ...device,
      id: hostname,
      hostname,
      ip: freeIp(config, room),
      isPlayerDesk: undefined,
      placement: { rackId: host.id, uPosition, uHeight: placement.uHeight },
      ports: device.ports.map((port) => ({ ...port, id: `${hostname}-${port.label}` })),
      components: device.components.map((part) => ({ ...part, id: `${hostname}-PART-${part.slot}` })),
    };
    const next = { ...config, devices: [...config.devices, copy] };
    const invalid = environmentProblem(next);
    if (invalid) return { error: invalid };
    return { config: next };
  }
  const room = config.rooms.find((item) => item.id === device.roomId);
  if (!room) return { error: "That device is not in a room." };
  const hostname = nextHostname(config, room, device.kind);
  const copy: Device = {
    ...device,
    id: hostname,
    hostname,
    ip: freeIp(config, room),
    isPlayerDesk: undefined,
    placement: { ...device.placement, position: [device.placement.position[0] + CELL, device.placement.position[1], device.placement.position[2]] },
    ports: device.ports.map((port) => ({ ...port, id: `${hostname}-${port.label}` })),
    components: device.components.map((part) => ({ ...part, id: `${hostname}-PART-${part.slot}` })),
  };
  const next = { ...config, devices: [...config.devices, copy] };
  const invalid = environmentProblem(next);
  if (invalid) return { error: invalid };
  return { config: next };
}

export function patchDevice(config: EnvironmentConfig, id: string, patch: { hostname?: string; role?: string; notes?: string }): { config: EnvironmentConfig } | { error: string } {
  const device = config.devices.find((item) => item.id === id);
  if (!device) return { error: "That device is missing." };
  if (patch.hostname !== undefined) {
    const hostname = patch.hostname.trim();
    if (!hostname) return { error: "Hostname cannot be empty." };
    if (config.devices.some((item) => item.id !== id && item.hostname.toLowerCase() === hostname.toLowerCase())) return { error: "That hostname is already in use." };
  }
  const next = {
    ...config,
    devices: config.devices.map((item) => (item.id === id ? { ...item, hostname: patch.hostname?.trim() || item.hostname, role: patch.role ?? item.role, notes: patch.notes ?? item.notes } : item)),
  };
  const invalid = environmentProblem(next);
  if (invalid) return { error: invalid };
  return { config: next };
}

export function moveRackUnit(config: EnvironmentConfig, id: string, uPosition: number): { config: EnvironmentConfig } | { error: string } {
  const device = config.devices.find((item) => item.id === id);
  if (!device || !isRackPlacement(device.placement)) return { error: "That device is not rack mounted." };
  const placement = device.placement;
  const host = config.racks.find((item) => item.id === placement.rackId);
  if (!host) return { error: "That rack is missing." };
  const height = placement.uHeight;
  if (uPosition < 1 || uPosition + height - 1 > host.units) return { error: "That U position is outside the rack." };
  const end = uPosition + height - 1;
  const hit = config.devices.some((other) => {
    if (other.id === id || !isRackPlacement(other.placement) || other.placement.rackId !== host.id) return false;
    const open = other.placement.uPosition;
    const close = open + other.placement.uHeight - 1;
    return uPosition <= close && end >= open;
  });
  if (hit) return { error: "That U range is occupied." };
  const next = { ...config, devices: config.devices.map((item) => (item.id === id && isRackPlacement(item.placement) ? { ...item, placement: { ...item.placement, uPosition } } : item)) };
  const invalid = environmentProblem(next);
  if (invalid) return { error: invalid };
  return { config: next };
}

type Family = "copper" | "fiber" | "power" | "console";

function family(kind: PortKind): Family {
  if (kind === "sfp") return "fiber";
  if (kind === "power") return "power";
  if (kind === "console") return "console";
  return "copper";
}

function usedPorts(config: EnvironmentConfig) {
  const used = new Set<string>();
  for (const link of config.links) {
    used.add(link.from.portId);
    used.add(link.to.portId);
  }
  return used;
}

function roleOf(device: Device) {
  if (device.kind === "switch") return "switch";
  if (device.kind === "router") return "router";
  if (device.kind === "firewall") return "firewall";
  if (device.kind === "patch-panel") return "patch";
  if (device.kind === "ups") return "ups";
  if (device.kind === "pdu") return "pdu";
  if (device.kind === "fiber-enclosure" && /demarc|isp/i.test(`${device.role} ${device.model} ${device.id}`)) return "demarc";
  if (device.kind === "console-server") return "console";
  return "endpoint";
}

export function cableProblem(a: Device, b: Device, kind: Family) {
  if (a.id === b.id) return "Pick two different devices.";
  if (kind === "power") {
    const powered = (device: Device) => device.kind === "ups" || device.kind === "pdu";
    if (powered(a) || powered(b)) return null;
    return "Power cables connect to a UPS or PDU.";
  }
  if (kind === "console") {
    if (a.kind === "console-server" || b.kind === "console-server") return null;
    return "Console cables connect to a console server.";
  }
  const left = roleOf(a);
  const right = roleOf(b);
  if (left === "demarc" || right === "demarc") {
    const other = left === "demarc" ? right : left;
    if (other === "router" || other === "firewall") return null;
    return "The ISP demarc connects to a router or firewall.";
  }
  const endpoint = (role: string) => role === "endpoint" || role === "console";
  if (endpoint(left) || endpoint(right)) {
    const other = endpoint(left) ? right : left;
    if (other === "switch" || other === "patch") return null;
    return "Endpoints connect to a switch or patch panel.";
  }
  const network = new Set(["switch", "patch", "router", "firewall"]);
  if (network.has(left) && network.has(right)) return null;
  return "Those devices can't be cabled together.";
}

const MEDIUM = { copper: { medium: "cat6" as const, color: "#3b82f6" }, fiber: { medium: "fiber" as const, color: "#2dd4bf" }, power: { medium: "power" as const, color: "#ef4444" }, console: { medium: "cat6" as const, color: "#eab308" } };

export type CableChoice = { port: Port; other: Port; family: Family };

export function cableChoices(config: EnvironmentConfig, fromId: string, toId: string): { choices: CableChoice[] } | { error: string } {
  const from = config.devices.find((item) => item.id === fromId);
  const to = config.devices.find((item) => item.id === toId);
  if (!from || !to) return { error: "Choose two devices." };
  const used = usedPorts(config);
  const choices: CableChoice[] = [];
  const taken = new Set<string>();
  for (const port of from.ports) {
    if (used.has(port.id)) continue;
    const group = family(port.kind);
    const reason = cableProblem(from, to, group);
    if (reason) continue;
    const mate = to.ports.find((item) => !used.has(item.id) && !taken.has(item.id) && family(item.kind) === group);
    if (!mate) continue;
    taken.add(mate.id);
    choices.push({ port, other: mate, family: group });
  }
  if (choices.length === 0) {
    const sample = from.ports.find((port) => !used.has(port.id));
    return { error: sample ? cableProblem(from, to, family(sample.kind)) ?? "No compatible free ports." : "No free ports on the first device." };
  }
  return { choices };
}

export function connectPorts(config: EnvironmentConfig, from: Device, fromPort: Port, to: Device, toPort: Port): { config: EnvironmentConfig } | { error: string } {
  const group = family(fromPort.kind);
  if (group !== family(toPort.kind)) return { error: "Those ports are not compatible." };
  const reason = cableProblem(from, to, group);
  if (reason) return { error: reason };
  const used = usedPorts(config);
  if (used.has(fromPort.id) || used.has(toPort.id)) return { error: "That port is already cabled." };
  const paint = MEDIUM[group];
  const link: Link = {
    id: `L-${fromPort.id}-${toPort.id}`,
    from: { deviceId: from.id, portId: fromPort.id },
    to: { deviceId: to.id, portId: toPort.id },
    medium: paint.medium,
    color: paint.color,
  };
  const next = { ...config, links: [...config.links, link] };
  const invalid = environmentProblem(next);
  if (invalid) return { error: invalid };
  return { config: next };
}

export function removeLink(config: EnvironmentConfig, id: string): { config: EnvironmentConfig } | { error: string } {
  const next = { ...config, links: config.links.filter((link) => link.id !== id) };
  const invalid = environmentProblem(next);
  if (invalid) return { error: invalid };
  return { config: next };
}
