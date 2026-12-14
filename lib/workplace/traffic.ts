import { deviceRoute, routeLength } from "@/lib/workplace/routes";
import type { Device, EnvironmentConfig } from "@/lib/workplace/types";

export const FLOW_TYPES = ["web", "file", "database", "auth", "dns", "backup", "management", "storage"] as const;

export type FlowType = (typeof FLOW_TYPES)[number];

export type Flow = {
  id: string;
  from: string;
  to: string;
  type: FlowType;
  protocol: string;
  port: number;
  rate: number;
  hops: string[];
};

export const FLOW_COLOR: Record<FlowType, string> = {
  web: "#60a5fa",
  file: "#4ade80",
  database: "#c084fc",
  auth: "#fbbf24",
  dns: "#67e8f9",
  backup: "#fb923c",
  management: "#f87171",
  storage: "#2dd4bf",
};

export const FLOW_LABEL: Record<FlowType, string> = {
  web: "Web",
  file: "File",
  database: "Database",
  auth: "Directory",
  dns: "DNS",
  backup: "Backup",
  management: "Management",
  storage: "Storage",
};

const HOP = new Set(["switch", "router", "firewall"]);

const flowsCache = new WeakMap<EnvironmentConfig, Flow[]>();
const drawnCache = new WeakMap<EnvironmentConfig, Map<string, { points: [number, number, number][]; length: number }>>();

function unit(seed: string) {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967296;
}

function span(seed: string, min: number, max: number) {
  return min + unit(seed) * (max - min);
}

function pick(devices: Device[], seed: string) {
  if (devices.length === 0) return null;
  return devices[Math.floor(unit(seed) * devices.length)] ?? devices[0] ?? null;
}

function adjacency(config: EnvironmentConfig) {
  const map = new Map<string, string[]>();
  const add = (from: string, to: string) => {
    const list = map.get(from);
    if (list) list.push(to);
    else map.set(from, [to]);
  };
  for (const link of config.links) {
    if (link.medium === "power") continue;
    add(link.from.deviceId, link.to.deviceId);
    add(link.to.deviceId, link.from.deviceId);
  }
  return map;
}

function compress(config: EnvironmentConfig, path: string[]) {
  const kind = new Map(config.devices.map((device) => [device.id, device.kind]));
  return path.filter((id, index) => index === 0 || index === path.length - 1 || HOP.has(kind.get(id) ?? ""));
}

function bfs(config: EnvironmentConfig, neighbors: Map<string, string[]>, start: string, goal: (id: string) => boolean) {
  const queue = [start];
  const prev = new Map<string, string | null>([[start, null]]);
  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) break;
    if (current !== start && goal(current)) {
      const path: string[] = [];
      for (let cursor: string | null = current; cursor; cursor = prev.get(cursor) ?? null) path.push(cursor);
      path.reverse();
      return compress(config, path);
    }
    for (const next of neighbors.get(current) ?? []) {
      if (prev.has(next)) continue;
      prev.set(next, current);
      queue.push(next);
    }
  }
  return null;
}

function join(parts: string[][]) {
  const hops: string[] = [];
  for (const part of parts) {
    for (const id of part) {
      if (hops[hops.length - 1] !== id) hops.push(id);
    }
  }
  return hops;
}

function internetHops(config: EnvironmentConfig, neighbors: Map<string, string[]>, from: string) {
  const firewall = bfs(config, neighbors, from, (id) => id === "HL-NET-FW01" || id === "HL-NET-FW02");
  const first = firewall?.[firewall.length - 1];
  if (!firewall || !first) return null;
  const pair = bfs(config, neighbors, first, (id) => (id === "HL-NET-FW01" || id === "HL-NET-FW02") && id !== first) ?? [first];
  const gate = pair[pair.length - 1] ?? first;
  const router = bfs(config, neighbors, gate, (id) => id === "HL-NET-RTR01" || id === "HL-NET-RTR02");
  const edge = router?.[router.length - 1];
  if (!router || !edge) return null;
  const demarc = bfs(config, neighbors, edge, (id) => id.startsWith("HL-NET-ISP"));
  if (!demarc) return null;
  return join([firewall, pair, router, demarc]);
}

function flow(id: string, from: string, to: string, type: FlowType, protocol: string, port: number, min: number, max: number, hops: string[]): Flow {
  return { id, from, to, type, protocol, port, rate: span(id, min, max), hops };
}

export function trafficFlows(config: EnvironmentConfig) {
  const cached = flowsCache.get(config);
  if (cached) return cached;
  const neighbors = adjacency(config);
  const role = (pattern: RegExp) => config.devices.filter((device) => pattern.test(device.role));
  const desks = config.devices.filter((device) => (device.kind === "workstation" || device.kind === "laptop") && device.roomId !== "datacenter");
  const files = role(/filer|file server|nas/i);
  const databases = role(/database/i);
  const directories = role(/domain controller/i);
  const resolvers = role(/dns/i);
  const backups = role(/backup server/i);
  const tapes = role(/tape library/i);
  const monitors = role(/siem|log collector|monitoring/i);
  const arrays = role(/san storage/i);
  const hosts = role(/virtualization host/i);
  const servers = config.devices.filter((device) => device.kind === "server" && !/backup server/i.test(device.role));
  const watched = config.devices.filter((device) => device.kind !== "employee" && device.kind !== "cable-manager" && device.kind !== "conference-table" && (neighbors.get(device.id)?.length ?? 0) > 0);
  const flows: Flow[] = [];
  for (const desk of desks) {
    const web = internetHops(config, neighbors, desk.id);
    const demarc = web?.[web.length - 1];
    if (web && demarc) flows.push(flow(`web:${desk.id}`, desk.id, "internet", "web", "TCP", 443, 0.7, 2.1, web));
    const resolver = pick(resolvers, `dns:${desk.id}`);
    const dns = resolver ? bfs(config, neighbors, desk.id, (id) => id === resolver.id) : null;
    if (resolver && dns) flows.push(flow(`dns:${desk.id}`, desk.id, resolver.id, "dns", "UDP", 53, 0.2, 0.55, dns));
    const directory = pick(directories, `auth:${desk.id}`);
    const secure = unit(`auth-port:${desk.id}`) > 0.5;
    const auth = directory ? bfs(config, neighbors, desk.id, (id) => id === directory.id) : null;
    if (directory && auth) flows.push(flow(`auth:${desk.id}`, desk.id, directory.id, "auth", "TCP", secure ? 88 : 389, 0.12, 0.4, auth));
    if (desk.roomId === "finance" || desk.roomId === "operations") {
      const database = pick(databases, `db:${desk.id}`);
      const query = database ? bfs(config, neighbors, desk.id, (id) => id === database.id) : null;
      if (database && query) flows.push(flow(`db:${desk.id}`, desk.id, database.id, "database", "TCP", 1433, 0.35, 1.15, query));
    }
    if (desk.roomId === "finance" || desk.roomId === "hr") {
      const share = pick(files, `file:${desk.id}`);
      const copy = share ? bfs(config, neighbors, desk.id, (id) => id === share.id) : null;
      if (share && copy) flows.push(flow(`file:${desk.id}`, desk.id, share.id, "file", "TCP", 445, 0.25, 0.85, copy));
    }
  }
  for (const server of servers) {
    const pool = unit(`bk:${server.id}`) > 0.72 ? tapes : backups;
    const target = pick(pool.length > 0 ? pool : backups, `bk-target:${server.id}`);
    const path = target ? bfs(config, neighbors, server.id, (id) => id === target.id) : null;
    if (target && path) flows.push(flow(`bk:${server.id}`, server.id, target.id, "backup", "TCP", 443, 0.05, 0.22, path));
  }
  for (const device of watched) {
    if (monitors.some((item) => item.id === device.id)) continue;
    const target = pick(monitors, `mon:${device.id}`);
    const path = target ? bfs(config, neighbors, device.id, (id) => id === target.id) : null;
    if (target && path) flows.push(flow(`mon:${device.id}`, device.id, target.id, "management", "UDP", unit(`mon-port:${device.id}`) > 0.5 ? 161 : 514, 0.04, 0.18, path));
  }
  for (const host of hosts) {
    const array = pick(arrays, `san:${host.id}`);
    const path = array ? bfs(config, neighbors, host.id, (id) => id === array.id) : null;
    if (array && path) flows.push(flow(`san:${host.id}`, host.id, array.id, "storage", "TCP", 3260, 0.45, 1.35, path));
  }
  flowsCache.set(config, flows);
  return flows;
}

export function flowRoute(config: EnvironmentConfig, flow: Flow) {
  let cache = drawnCache.get(config);
  if (!cache) {
    cache = new Map();
    drawnCache.set(config, cache);
  }
  const hit = cache.get(flow.id);
  if (hit) return hit;
  const points: [number, number, number][] = [];
  for (let index = 1; index < flow.hops.length; index += 1) {
    const from = flow.hops[index - 1];
    const to = flow.hops[index];
    if (!from || !to) continue;
    const segment = deviceRoute(config, from, to);
    for (const point of segment) {
      const last = points[points.length - 1];
      if (last && Math.hypot(last[0] - point[0], last[1] - point[1], last[2] - point[2]) < 0.04) continue;
      points.push(point);
    }
  }
  const drawn = { points, length: routeLength(points) };
  cache.set(flow.id, drawn);
  return drawn;
}

export function flowCaption(flow: Flow, devices: Map<string, Device>) {
  const from = devices.get(flow.from)?.hostname ?? flow.from;
  const to = flow.to === "internet" ? "Internet" : devices.get(flow.to)?.hostname ?? flow.to;
  return `${from} → ${to} · ${FLOW_LABEL[flow.type]} · ${flow.protocol} ${flow.port} · simulated`;
}

export function flowSpeed(type: FlowType) {
  return type === "backup" ? 0.72 : 1.85;
}

export function packetScale(type: FlowType) {
  return type === "backup" ? 1.45 : 1;
}
