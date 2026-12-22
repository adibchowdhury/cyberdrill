import { formatIp, networkOf, parseIp } from "../addressing";
import { isL3 } from "./catalog";
import { addressed, getDevice, l2Peers, linkUp } from "./sim";
import type { BDevice, BuilderState } from "./types";

/**
 * Dynamic routing for the network builder: OSPF (a single backbone area) and RIP version 2. Routers find neighbours
 * on the links that match their `network` statements, share what they can reach, and the routes they learn are
 * worked out from the cabling and configuration each time, so a link that goes down takes its routes with it.
 */

export const OSPF_DISTANCE = 110;
export const RIP_DISTANCE = 120;
export const OSPF_HELLO = 10;
export const OSPF_DEAD = 40;

export type DynRoute = { protocol: "O" | "R"; network: number; prefix: number; next: string; metric: number; distance: number; port: string };

type Part = { port: string; ip: number; prefix: number; passive: boolean };
type Edge = { from: string; fromPort: string; to: string; toPort: string; toIp: number };

const unsigned = (value: number) => value >>> 0;

/** True when `ip` matches `network` under the wildcard mask (a 1 bit means "do not care"). */
export function wildcardMatch(ip: number, network: number, wildcard: number) {
  return unsigned(ip | wildcard) === unsigned(network | wildcard);
}

/** A wildcard mask is a run of 1 bits at the right: 0.0.0.3, 0.0.0.255, 0.0.255.255. */
export function validWildcard(text: string) {
  const value = parseIp(text);
  if (value === null) return false;
  const w = unsigned(value);
  return unsigned(w & (w + 1)) === 0;
}

const classful = (ip: number) => {
  const first = unsigned(ip) >>> 24;
  const prefix = first < 128 ? 8 : first < 192 ? 16 : 24;
  return networkOf(ip, prefix);
};

const classfulPrefix = (ip: number) => {
  const first = unsigned(ip) >>> 24;
  return first < 128 ? 8 : first < 192 ? 16 : 24;
};

const isSerial = (port: string) => port.startsWith("Serial");

/** The interface cost OSPF uses: 1 for a 100 Mb/s or faster link (the default reference bandwidth), 64 on a T1 serial line. */
export function ospfCost(device: BDevice, port: string) {
  return device.ifaces[port]?.ospfCost ?? (isSerial(port) ? 64 : 1);
}

export const helloOf = (device: BDevice, port: string) => device.ifaces[port]?.ospfHello ?? OSPF_HELLO;
export const deadOf = (device: BDevice, port: string) => device.ifaces[port]?.ospfDead ?? OSPF_DEAD;

/** The interfaces of a router that run OSPF: addressed, up, and matched by a `network` statement. */
function ospfParts(device: BDevice): Part[] {
  const cfg = device.dyn?.ospf;
  if (!cfg || !isL3(device.kind)) return [];
  const out: Part[] = [];
  for (const owner of addressed(device)) {
    if (device.ifaces[owner.port].shutdown) continue;
    if (!cfg.networks.some((item) => wildcardMatch(owner.ip, parseIp(item.network)!, parseIp(item.wildcard)!))) continue;
    out.push({ port: owner.port, ip: owner.ip, prefix: owner.prefix, passive: cfg.passive.includes(owner.port) });
  }
  return out;
}

function ripParts(device: BDevice): Part[] {
  const cfg = device.dyn?.rip;
  if (!cfg || !isL3(device.kind)) return [];
  const out: Part[] = [];
  for (const owner of addressed(device)) {
    if (device.ifaces[owner.port].shutdown) continue;
    if (!cfg.networks.some((item) => classful(parseIp(item)!) === classful(owner.ip))) continue;
    out.push({ port: owner.port, ip: owner.ip, prefix: owner.prefix, passive: cfg.passive.includes(owner.port) });
  }
  return out;
}

type Protocol = "ospf" | "rip";

const partsOf = (device: BDevice, protocol: Protocol) => (protocol === "ospf" ? ospfParts(device) : ripParts(device));

/** Neighbours seen from one device: one entry per working, non-passive interface and the router that answers on it. */
export function neighboursOf(state: BuilderState, device: BDevice, protocol: Protocol): Edge[] {
  const out: Edge[] = [];
  for (const part of partsOf(device, protocol)) {
    if (part.passive || !linkUp(state, { device: device.id, port: part.port })) continue;
    for (const end of l2Peers(state, { device: device.id, port: part.port })) {
      const other = getDevice(state, end.device);
      if (!other || !isL3(other.kind) || other.id === device.id) continue;
      const theirs = partsOf(other, protocol).find((item) => item.port === end.port);
      if (!theirs || theirs.passive || networkOf(theirs.ip, part.prefix) !== networkOf(part.ip, part.prefix) || theirs.prefix !== part.prefix) continue;
      // OSPF neighbours must agree on the hello and dead intervals, or the hellos are ignored and no adjacency forms.
      if (protocol === "ospf" && (helloOf(device, part.port) !== helloOf(other, end.port) || deadOf(device, part.port) !== deadOf(other, end.port))) continue;
      out.push({ from: device.id, fromPort: part.port, to: other.id, toPort: end.port, toIp: theirs.ip });
    }
  }
  return out;
}

const cache = new WeakMap<BuilderState, Map<string, DynRoute[]>>();

function routesFor(state: BuilderState, origin: BDevice, protocol: Protocol): DynRoute[] {
  const routers = state.devices.filter((device) => (protocol === "ospf" ? device.dyn?.ospf : device.dyn?.rip) && isL3(device.kind));
  const edges = new Map<string, Edge[]>();
  for (const router of routers) edges.set(router.id, neighboursOf(state, router, protocol));
  const cost = (device: BDevice, port: string) => (protocol === "ospf" ? ospfCost(device, port) : 1);
  // Shortest paths from the origin (Dijkstra for OSPF, which is a plain hop count for RIP).
  const dist = new Map<string, number>([[origin.id, 0]]);
  const first = new Map<string, { port: string; next: number }>();
  const done = new Set<string>();
  for (;;) {
    let best: string | null = null;
    for (const [id, value] of dist) if (!done.has(id) && (best === null || value < dist.get(best)! || (value === dist.get(best)! && id < best))) best = id;
    if (best === null) break;
    done.add(best);
    const here = getDevice(state, best)!;
    for (const edge of edges.get(best) ?? []) {
      const total = dist.get(best)! + cost(here, edge.fromPort);
      if (!dist.has(edge.to) || total < dist.get(edge.to)!) {
        dist.set(edge.to, total);
        first.set(edge.to, best === origin.id ? { port: edge.fromPort, next: edge.toIp } : first.get(best)!);
      }
    }
  }
  const mine = new Set(partsOf(origin, protocol).map((part) => `${networkOf(part.ip, part.prefix)}/${part.prefix}`));
  const best = new Map<string, DynRoute>();
  for (const [id, distance] of dist) {
    if (id === origin.id) continue;
    const router = getDevice(state, id)!;
    const hop = first.get(id)!;
    for (const part of partsOf(router, protocol)) {
      if (!linkUp(state, { device: id, port: part.port })) continue;
      const network = networkOf(part.ip, part.prefix);
      const key = `${network}/${part.prefix}`;
      if (mine.has(key)) continue;
      // RIP version 1 carries no subnet masks, so it advertises only networks that use the classful mask of their address.
      if (protocol === "rip" && router.dyn!.rip!.version === 1 && part.prefix !== classfulPrefix(part.ip)) continue;
      const metric = protocol === "ospf" ? distance + cost(router, part.port) : distance;
      if (protocol === "rip" && metric > 15) continue;
      const route: DynRoute = { protocol: protocol === "ospf" ? "O" : "R", network, prefix: part.prefix, next: formatIp(hop.next), metric, distance: protocol === "ospf" ? OSPF_DISTANCE : RIP_DISTANCE, port: hop.port };
      const current = best.get(key);
      if (!current || route.metric < current.metric) best.set(key, route);
    }
  }
  return [...best.values()];
}

/** Every route a router has learned from OSPF and RIP. When both know a network, the lower administrative distance wins. */
export function dynamicRoutes(state: BuilderState, deviceId: string): DynRoute[] {
  let table = cache.get(state);
  if (!table) {
    table = new Map();
    cache.set(state, table);
  }
  const hit = table.get(deviceId);
  if (hit) return hit;
  const device = getDevice(state, deviceId);
  let routes: DynRoute[] = [];
  if (device && isL3(device.kind) && device.dyn && (device.dyn.ospf || device.dyn.rip)) {
    const all = [...(device.dyn.ospf ? routesFor(state, device, "ospf") : []), ...(device.dyn.rip ? routesFor(state, device, "rip") : [])];
    const chosen = new Map<string, DynRoute>();
    for (const route of all) {
      const key = `${route.network}/${route.prefix}`;
      const current = chosen.get(key);
      if (!current || route.distance < current.distance) chosen.set(key, route);
    }
    routes = [...chosen.values()].sort((x, y) => x.network - y.network || x.prefix - y.prefix);
  }
  table.set(deviceId, routes);
  return routes;
}

/** The OSPF router ID: the highest IP address on the router (this lab has no loopbacks). */
export function routerId(device: BDevice) {
  const ips = addressed(device).map((owner) => owner.ip);
  return ips.length ? formatIp(Math.max(...ips)) : "0.0.0.0";
}

export const ripUpdateEvery = 30;

// ---------------------------------------------------------------- show commands and saved configuration

/** The learned routes as `show ip route` prints them. */
export function routeLines(state: BuilderState, device: BDevice): string[] {
  return dynamicRoutes(state, device.id).map((route) => `${route.protocol}    ${formatIp(route.network)}/${route.prefix} [${route.distance}/${route.metric}] via ${route.next}, ${route.port}`);
}

/** `show ip protocols`. */
export function showProtocols(state: BuilderState, device: BDevice): string {
  const lines: string[] = [];
  const ospf = device.dyn?.ospf;
  if (ospf) {
    lines.push(`Routing Protocol is "ospf ${ospf.pid}"`, "  Outgoing update filter list for all interfaces is not set", "  Incoming update filter list for all interfaces is not set", `  Router ID ${routerId(device)}`, "  Number of areas in this router is 1. 1 normal 0 stub 0 nssa", "  Routing for Networks:");
    for (const item of ospf.networks) lines.push(`    ${item.network} ${item.wildcard} area ${item.area}`);
    lines.push("  Passive Interface(s):", ...ospf.passive.map((port) => `    ${port}`), "  Routing Information Sources:", "    Gateway         Distance      Last Update");
    for (const edge of neighboursOf(state, device, "ospf")) lines.push(`    ${formatIp(edge.toIp)}`.padEnd(20) + `${OSPF_DISTANCE}      00:00:12`);
    lines.push(`  Distance: (default is ${OSPF_DISTANCE})`);
  }
  const rip = device.dyn?.rip;
  if (rip) {
    if (lines.length) lines.push("");
    lines.push('Routing Protocol is "rip"', `  Sending updates every ${ripUpdateEvery} seconds, next due in 11 seconds`, "  Invalid after 180 seconds, hold down 180, flushed after 240", `  Default version control: send version ${rip.version}, receive version ${rip.version}`, "  Routing for Networks:");
    for (const network of rip.networks) lines.push(`    ${network}`);
    lines.push("  Passive Interface(s):", ...rip.passive.map((port) => `    ${port}`), "  Routing Information Sources:", "    Gateway         Distance      Last Update");
    for (const edge of neighboursOf(state, device, "rip")) lines.push(`    ${formatIp(edge.toIp)}`.padEnd(20) + `${RIP_DISTANCE}      00:00:07`);
    lines.push(`  Distance: (default is ${RIP_DISTANCE})`);
  }
  return lines.length ? `${lines.join("\n")}\n` : "";
}

/** `show ip ospf neighbor`. */
export function showOspfNeighbour(state: BuilderState, device: BDevice): string {
  if (!device.dyn?.ospf) return "";
  const rows = ["Neighbor ID     Pri   State           Dead Time   Address         Interface"];
  for (const edge of neighboursOf(state, device, "ospf")) {
    const other = getDevice(state, edge.to)!;
    const id = routerId(other);
    const point = isSerial(edge.fromPort);
    const role = point ? "-" : unsigned(parseIp(id)!) > unsigned(parseIp(routerId(device))!) ? "DR" : "BDR";
    rows.push(`${id.padEnd(15)} ${point ? "  0" : "  1"}   ${`FULL/${role}`.padEnd(15)} ${"00:00:3" + (1 + (edge.fromPort.length % 8))}    ${formatIp(edge.toIp).padEnd(15)} ${edge.fromPort}`);
  }
  return rows.length > 1 ? `${rows.join("\n")}\n` : "";
}

/** `show ip ospf interface <port>`. */
export function showOspfInterface(state: BuilderState, device: BDevice, port: string): string {
  const ospf = device.dyn?.ospf;
  const cfg = device.ifaces[port];
  const part = ospfParts(device).find((item) => item.port === port);
  const up = linkUp(state, { device: device.id, port });
  if (!ospf || !cfg || !part) return `${port} is ${cfg?.shutdown ? "administratively down" : up ? "up" : "down"}, line protocol is ${cfg?.shutdown || !up ? "down" : "up"}\n  OSPF not enabled on this interface\n`;
  const count = neighboursOf(state, device, "ospf").filter((edge) => edge.fromPort === port).length;
  const lines = [`${port} is ${up ? "up" : "down"}, line protocol is ${up ? "up" : "down"}`, `  Internet Address ${cfg.ip}/${part.prefix}, Area 0`, `  Process ID ${ospf.pid}, Router ID ${routerId(device)}, Network Type ${isSerial(port) ? "POINT_TO_POINT" : "BROADCAST"}, Cost: ${ospfCost(device, port)}`];
  if (part.passive) lines.push("  No Hellos (Passive interface)");
  else lines.push(`  Timer intervals configured, Hello ${helloOf(device, port)}, Dead ${deadOf(device, port)}, Wait ${deadOf(device, port)}, Retransmit 5`, `  Neighbor Count is ${count}, Adjacent neighbor count is ${count}`);
  return `${lines.join("\n")}\n`;
}

/** `show ip rip database`. */
export function showRipDatabase(state: BuilderState, device: BDevice): string {
  if (!device.dyn?.rip) return "";
  const lines: string[] = [];
  for (const part of ripParts(device)) lines.push(`${formatIp(networkOf(part.ip, part.prefix))}/${part.prefix}    directly connected, ${part.port}`);
  for (const route of dynamicRoutes(state, device.id).filter((item) => item.protocol === "R")) lines.push(`${formatIp(route.network)}/${route.prefix}`, `    [${route.metric}] via ${route.next}, 00:00:12, ${route.port}`);
  return `${lines.join("\n")}\n`;
}

/** The `router ...` sections of the running configuration. */
export function dynConfigLines(device: BDevice): string[] {
  const lines: string[] = [];
  const ospf = device.dyn?.ospf;
  if (ospf) {
    lines.push(`router ospf ${ospf.pid}`);
    for (const item of ospf.networks) lines.push(` network ${item.network} ${item.wildcard} area ${item.area}`);
    for (const port of ospf.passive) lines.push(` passive-interface ${port}`);
    lines.push("!");
  }
  const rip = device.dyn?.rip;
  if (rip) {
    lines.push("router rip", ` version ${rip.version}`);
    for (const network of rip.networks) lines.push(` network ${network}`);
    for (const port of rip.passive) lines.push(` passive-interface ${port}`);
    lines.push("!");
  }
  return lines;
}
