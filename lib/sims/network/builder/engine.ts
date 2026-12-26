import { currentOwner } from "../../../progress/account";
import { KINDS, blankIface, isHost, isL3, portsOf } from "./catalog";
import { runDeviceCommand } from "./cli";
import { getDevice } from "./sim";
import { BUILDER_VERSION } from "./types";
import type { BDevice, BuilderState, Cable, CableType, CommandResult, DeviceKind, Iface } from "./types";

export type StartDevice = {
  id: string;
  kind: DeviceKind;
  name: string;
  x: number;
  y: number;
  /** Interface settings by port; every port not listed keeps the default for its kind. */
  ifaces?: Record<string, Partial<Iface>>;
  gateway?: string;
  routes?: BDevice["routes"];
  vrfs?: string[];
  vrfRoutes?: BDevice["routes"];
  dyn?: BDevice["dyn"];
  policy?: BDevice["policy"];
  ipv6Routing?: boolean;
  app?: BDevice["app"];
  /** Switches: VLANs that exist from the start, id to name (VLAN 1 always exists). */
  vlans?: Record<string, string>;
  mac?: string;
  stp?: BDevice["stp"];
  lag?: BDevice["lag"];
  unmanaged?: boolean;
  dhcpClient?: boolean;
  dhcpServer?: BDevice["dhcpServer"];
  spoofs?: string;
  services?: BDevice["services"];
  rules?: BDevice["rules"];
  /** Switches: `ip routing` is already on (a Layer 3 switch). */
  ipRouting?: boolean;
};

export type StartCable = { type: CableType; a: [string, string]; b: [string, string] };

export function makeDevice(spec: StartDevice, fixed: boolean): BDevice {
  const ifaces: Record<string, Iface> = {};
  for (const port of portsOf(spec.kind)) ifaces[port] = { ...blankIface(spec.kind), ...(spec.ifaces?.[port] ?? {}) };
  // Port-channel interfaces the scenario starts with.
  for (const [port, cfg] of Object.entries(spec.ifaces ?? {})) if (port.startsWith("Port-channel")) ifaces[port] = { ...blankIface(spec.kind), ...cfg };
  return {
    id: spec.id,
    kind: spec.kind,
    name: spec.name,
    x: spec.x,
    y: spec.y,
    ifaces,
    gateway: spec.gateway ?? "",
    routes: spec.routes ?? [],
    ...(spec.vrfs ? { vrfs: [...spec.vrfs] } : {}),
    ...(spec.vrfRoutes ? { vrfRoutes: structuredClone(spec.vrfRoutes) } : {}),
    ...(spec.dyn ? { dyn: structuredClone(spec.dyn) } : {}),
    ...(spec.policy ? { policy: structuredClone(spec.policy) } : {}),
    vlans: spec.kind === "switch" ? { "1": "default", ...(spec.vlans ?? {}) } : {},
    ...(spec.services ? { services: spec.services } : {}),
    ...(spec.rules ? { rules: spec.rules } : {}),
    session: { mode: "user", iface: null },
    ...(spec.ipv6Routing ? { ipv6Routing: true } : {}),
    ...(spec.mac ? { mac: spec.mac } : {}),
    ...(spec.stp ? { stp: structuredClone(spec.stp) } : {}),
    ...(spec.lag ? { lag: structuredClone(spec.lag) } : {}),
    ...(spec.unmanaged ? { unmanaged: true } : {}),
    ...(spec.dhcpClient ? { dhcpClient: true } : {}),
    ...(spec.dhcpServer ? { dhcpServer: structuredClone(spec.dhcpServer) } : {}),
    ...(spec.spoofs ? { spoofs: spec.spoofs } : {}),
    ...(spec.ipRouting ? { ipRouting: true } : {}),
    fixed,
    ...(spec.app ? { app: structuredClone(spec.app) } : {}),
  };
}

export function createBuilder(project: string, devices: StartDevice[], cables: StartCable[]): BuilderState {
  return {
    version: BUILDER_VERSION,
    project,
    devices: devices.map((spec) => makeDevice(spec, true)),
    cables: cables.map((cable, index) => ({ id: `c${index + 1}`, type: cable.type, a: { device: cable.a[0], port: cable.a[1] }, b: { device: cable.b[0], port: cable.b[1] } })),
    nextId: devices.length + cables.length + 1,
    tests: [],
    probes: [],
    history: {},
    ticket: { collapsed: false },
  };
}

const replace = (state: BuilderState, device: BDevice): BuilderState => ({ ...state, devices: state.devices.map((item) => (item.id === device.id ? device : item)) });

/** Adds a device of `kind` with the next free name (PC1, PC2, SW1, R1 ...), in a free spot on the canvas. */
export function addDevice(state: BuilderState, kind: DeviceKind): BuilderState {
  const info = KINDS.find((item) => item.kind === kind)!;
  const count = state.devices.filter((item) => item.kind === kind).length;
  let number = count + 1;
  while (state.devices.some((item) => item.name === `${info.prefix}${number}`)) number += 1;
  const row = { pc: 86, server: 86, switch: 55, router: 24, firewall: 24 }[kind];
  const across = state.devices.filter((item) => Math.abs(item.y - row) < 10).length;
  const x = 10 + ((across * 17) % 80);
  const id = `d${state.nextId}`;
  const device = makeDevice({ id, kind, name: `${info.prefix}${number}`, x, y: row }, false);
  return { ...state, devices: [...state.devices, device], nextId: state.nextId + 1 };
}

export function removeDevice(state: BuilderState, id: string): BuilderState {
  const device = getDevice(state, id);
  if (!device || device.fixed) return state;
  const { [id]: _gone, ...history } = state.history;
  void _gone;
  return { ...state, devices: state.devices.filter((item) => item.id !== id), cables: state.cables.filter((cable) => cable.a.device !== id && cable.b.device !== id), history };
}

export function moveDevice(state: BuilderState, id: string, x: number, y: number): BuilderState {
  const device = getDevice(state, id);
  if (!device) return state;
  return replace(state, { ...device, x: Math.min(96, Math.max(4, x)), y: Math.min(94, Math.max(6, y)) });
}

export function renameDevice(state: BuilderState, id: string, name: string): BuilderState {
  const device = getDevice(state, id);
  if (!device || !/^[A-Za-z][A-Za-z0-9_-]{0,23}$/.test(name) || state.devices.some((item) => item.id !== id && item.name.toLowerCase() === name.toLowerCase())) return state;
  return replace(state, { ...device, name });
}

export type ConnectEnd = { device: string; port: string };

export function connect(state: BuilderState, a: ConnectEnd, b: ConnectEnd, type: CableType): { state: BuilderState; error?: string } {
  const first = getDevice(state, a.device);
  const second = getDevice(state, b.device);
  if (!first || !second) return { state, error: "Choose a device at both ends." };
  if (first.id === second.id) return { state, error: "A cable needs two different devices." };
  if (!portsOf(first.kind).includes(a.port) || !portsOf(second.kind).includes(b.port)) return { state, error: "That port does not exist on the device." };
  const taken = (end: ConnectEnd) => state.cables.some((cable) => (cable.a.device === end.device && cable.a.port === end.port) || (cable.b.device === end.device && cable.b.port === end.port));
  if (taken(a) || taken(b)) return { state, error: "A port can hold only one cable. Remove the cable already plugged into it first." };
  const cable: Cable = { id: `c${state.nextId}`, type, a, b };
  return { state: { ...state, cables: [...state.cables, cable], nextId: state.nextId + 1 } };
}

export function disconnect(state: BuilderState, cableId: string): BuilderState {
  return { ...state, cables: state.cables.filter((cable) => cable.id !== cableId) };
}

/** The adapter settings window of a host: address, mask and default gateway. */
export function setHostAddress(state: BuilderState, id: string, ip: string, mask: string, gateway: string): BuilderState {
  const device = getDevice(state, id);
  if (!device || !isHost(device.kind)) return state;
  const nic = device.ifaces.Ethernet0;
  return replace(state, { ...device, gateway: gateway.trim(), ifaces: { ...device.ifaces, Ethernet0: { ...nic, ip: ip.trim(), mask: mask.trim() } } });
}

export function runCommand(state: BuilderState, id: string, line: string): CommandResult {
  const result = runDeviceCommand(state, id, line);
  if (!line.trim()) return result;
  const history = result.state.history[id] ?? [];
  return { ...result, state: { ...result.state, history: { ...result.state.history, [id]: [...history, line].slice(-50) } } };
}

export { isHost, isL3 };

// ---------------------------------------------------------------- saving

export function builderStorageKey(owner: string, project: string) {
  return `cyberdrill:sims:network-engineering:${owner}:${project}:builder:v${BUILDER_VERSION}`;
}

export function builderOwnerId() {
  return currentOwner();
}

export function serializeBuilder(state: BuilderState) {
  return JSON.stringify(state);
}

const isString = (value: unknown): value is string => typeof value === "string";

export function parseBuilder(text: string | null): BuilderState | null {
  if (!text) return null;
  try {
    const value = JSON.parse(text) as BuilderState;
    if (!value || value.version !== BUILDER_VERSION || !isString(value.project) || !Array.isArray(value.devices) || !Array.isArray(value.cables) || !Array.isArray(value.tests)) return null;
    if (typeof value.nextId !== "number" || !value.history || typeof value.history !== "object" || !value.ticket) return null;
    for (const device of value.devices) {
      if (!device || !isString(device.id) || !isString(device.name) || !KINDS.some((item) => item.kind === device.kind) || !device.ifaces || typeof device.ifaces !== "object") return null;
      if (!Array.isArray(device.routes) || !device.session || !isString(device.session.mode) || !isString(device.gateway)) return null;
    }
    for (const cable of value.cables) {
      if (!cable || !isString(cable.id) || !cable.a || !cable.b || !isString(cable.a.device) || !isString(cable.b.device) || !isString(cable.a.port) || !isString(cable.b.port)) return null;
    }
    return value;
  } catch {
    return null;
  }
}
