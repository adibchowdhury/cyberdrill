import { formatIp, networkOf, parseIp } from "../addressing";
import { bgpConfigLines, bgpRoutes, policyConfigLines, showBgpProtocols } from "./bgp";
import { isL3 } from "./catalog";
import { eigrpConfigLines, eigrpRoutes, showEigrpProtocols } from "./eigrp";
import { externalRoutes, redistributeLines } from "./redist";
import { applyAreas, areaConfigLines, authMatches, areaFlag, discardLines } from "./ospfarea";
import { addressed, getDevice, l2Peers, linkUp } from "./sim";
import type { BDevice, BuilderState } from "./types";

/**
 * Dynamic routing for the network builder: OSPF (areas, router IDs, cost, passive interfaces) and RIP version 2. Routers find neighbours
 * on the links that match their `network` statements, share what they can reach, and the routes they learn are
 * worked out from the cabling and configuration each time, so a link that goes down takes its routes with it.
 */

export const OSPF_DISTANCE = 110;
export const RIP_DISTANCE = 120;
export const OSPF_HELLO = 10;
export const OSPF_DEAD = 40;

export type DynRoute = { protocol: "O" | "R" | "D" | "B"; network: number; prefix: number; next: string; metric: number; distance: number; port: string; external?: boolean; tag?: number; type1?: boolean; area?: string; ia?: boolean; nssa?: boolean; def?: boolean; summary?: boolean; asbr?: string };

type Part = { port: string; ip: number; prefix: number; passive: boolean; area: string };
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

export const classfulPrefix = (ip: number) => {
  const first = unsigned(ip) >>> 24;
  return first < 128 ? 8 : first < 192 ? 16 : 24;
};

const isSerial = (port: string) => port.startsWith("Serial");

export const OSPF_DEFAULT_REFERENCE = 100;

/** The bandwidth OSPF divides into the reference bandwidth, in Mb/s: a T1 serial line, 100 or 1000 on Ethernet. */
export function bandwidthMbps(device: BDevice, port: string) {
  return device.ifaces[port]?.speed ?? (isSerial(port) ? 1.544 : port.startsWith("Gigabit") ? 1000 : 100);
}

/** The interface cost OSPF uses: `ip ospf cost` if set, else the reference bandwidth over the interface bandwidth, never below 1. */
export function ospfCost(device: BDevice, port: string) {
  const set = device.ifaces[port]?.ospfCost;
  if (set !== undefined) return set;
  return Math.max(1, Math.floor((device.dyn?.ospf?.refBw ?? OSPF_DEFAULT_REFERENCE) / bandwidthMbps(device, port)));
}

/** `passive-interface <port>`, or `passive-interface default` without a `no passive-interface <port>` for it. */
export function isPassive(cfg: { passive: string[]; passiveDefault?: boolean; active?: string[] }, port: string) {
  return cfg.passiveDefault ? !(cfg.active ?? []).includes(port) : cfg.passive.includes(port);
}

export const mtuOf = (device: BDevice, port: string) => device.ifaces[port]?.mtu ?? 1500;

export const helloOf = (device: BDevice, port: string) => device.ifaces[port]?.ospfHello ?? OSPF_HELLO;
export const deadOf = (device: BDevice, port: string) => device.ifaces[port]?.ospfDead ?? OSPF_DEAD;

/** The interfaces of a router that run OSPF: addressed, up, and matched by a `network` statement. */
export function ospfParts(device: BDevice): Part[] {
  const cfg = device.dyn?.ospf;
  if (!cfg || !isL3(device.kind)) return [];
  const out: Part[] = [];
  for (const owner of addressed(device)) {
    if (device.ifaces[owner.port].shutdown) continue;
    const match = cfg.networks.find((item) => wildcardMatch(owner.ip, parseIp(item.network)!, parseIp(item.wildcard)!));
    if (!match) continue;
    out.push({ port: owner.port, ip: owner.ip, prefix: owner.prefix, passive: isPassive(cfg, owner.port), area: match.area });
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
    out.push({ port: owner.port, ip: owner.ip, prefix: owner.prefix, passive: cfg.passive.includes(owner.port), area: "0" });
  }
  return out;
}

export type Protocol = "ospf" | "rip";

const partsOf = (device: BDevice, protocol: Protocol) => (protocol === "ospf" ? ospfParts(device) : ripParts(device));

/**
 * Routers that hear each other's hellos on the same link: both ends run OSPF on it and neither is passive, they share the
 * subnet, the area, the hello and dead intervals. `stuck` are those whose interface MTUs differ: they exchange hellos but
 * never finish the database exchange (ExStart), unless the end with the smaller MTU ignores the check.
 */
function adjacencies(state: BuilderState, device: BDevice, protocol: Protocol): { edges: Edge[]; stuck: Edge[] } {
  const edges: Edge[] = [];
  const stuck: Edge[] = [];
  for (const part of partsOf(device, protocol)) {
    if (part.passive || !linkUp(state, { device: device.id, port: part.port })) continue;
    for (const end of l2Peers(state, { device: device.id, port: part.port })) {
      const other = getDevice(state, end.device);
      if (!other || !isL3(other.kind) || other.id === device.id) continue;
      const theirs = partsOf(other, protocol).find((item) => item.port === end.port);
      if (!theirs || theirs.passive || networkOf(theirs.ip, part.prefix) !== networkOf(part.ip, part.prefix) || theirs.prefix !== part.prefix) continue;
      if (protocol === "ospf") {
        // Hellos carry the area and the timers: neighbours must agree on both, or the hellos are ignored and no adjacency forms.
        if (part.area !== theirs.area) continue;
        // The stub and NSSA flags are in the hello too, and so is the authentication: neighbours that disagree never form.
        if (areaFlag(device, part.area) !== areaFlag(other, theirs.area)) continue;
        if (!authMatches(device, part.port, part.area, other, end.port, theirs.area)) continue;
        if (helloOf(device, part.port) !== helloOf(other, end.port) || deadOf(device, part.port) !== deadOf(other, end.port)) continue;
      }
      const edge = { from: device.id, fromPort: part.port, to: other.id, toPort: end.port, toIp: theirs.ip };
      if (protocol === "ospf") {
        const mine = mtuOf(device, part.port);
        const peer = mtuOf(other, end.port);
        // The router with the smaller MTU rejects the larger database description, unless it has `ip ospf mtu-ignore`.
        const smaller = mine < peer ? device.ifaces[part.port] : peer < mine ? other.ifaces[end.port] : undefined;
        if (mine !== peer && !smaller?.ospfMtuIgnore) {
          stuck.push(edge);
          continue;
        }
      }
      edges.push(edge);
    }
  }
  return { edges, stuck };
}

/** Neighbours seen from one device that reach the FULL state: one entry per working interface and the router that answers on it. */
export function neighboursOf(state: BuilderState, device: BDevice, protocol: Protocol): Edge[] {
  return adjacencies(state, device, protocol).edges;
}

/** OSPF neighbours stuck in ExStart because the two interface MTUs differ. */
export function stuckNeighboursOf(state: BuilderState, device: BDevice): Edge[] {
  return adjacencies(state, device, "ospf").stuck;
}

const cache = new WeakMap<BuilderState, Map<string, DynRoute[]>>();

/** Shortest paths from `origin` over the neighbours of one protocol (Dijkstra for OSPF, a plain hop count for RIP). */
export function spf(state: BuilderState, origin: BDevice, protocol: Protocol) {
  const routers = state.devices.filter((device) => (protocol === "ospf" ? device.dyn?.ospf : device.dyn?.rip) && isL3(device.kind));
  const edges = new Map<string, Edge[]>();
  for (const router of routers) edges.set(router.id, neighboursOf(state, router, protocol));
  const cost = (device: BDevice, port: string) => (protocol === "ospf" ? ospfCost(device, port) : 1);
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
  return { dist, first };
}

/** Routes one router learns from OSPF or RIP: the networks of every router it can reach, at the cost of the shortest path. */
export function baseRoutes(state: BuilderState, origin: BDevice, protocol: Protocol): DynRoute[] {
  return routesFor(state, origin, protocol);
}

function routesFor(state: BuilderState, origin: BDevice, protocol: Protocol): DynRoute[] {
  const cost = (device: BDevice, port: string) => (protocol === "ospf" ? ospfCost(device, port) : 1);
  const { dist, first } = spf(state, origin, protocol);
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
      const route: DynRoute = { protocol: protocol === "ospf" ? "O" : "R", network, prefix: part.prefix, next: formatIp(hop.next), metric, distance: protocol === "ospf" ? origin.dyn!.ospf!.distance ?? OSPF_DISTANCE : RIP_DISTANCE, port: hop.port, ...(protocol === "ospf" ? { area: part.area } : {}) };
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
  if (device && isL3(device.kind) && device.dyn && (device.dyn.ospf || device.dyn.rip || device.dyn.eigrp || device.dyn.bgp)) {
    const all = [...(device.dyn.bgp ? bgpRoutes(state, device) : []), ...(device.dyn.eigrp ? eigrpRoutes(state, device) : []), ...(device.dyn.ospf ? routesFor(state, device, "ospf") : []), ...(device.dyn.rip ? routesFor(state, device, "rip") : []), ...externalRoutes(state, device)];
    const chosen = new Map<string, DynRoute>();
    for (const route of all) {
      const key = `${route.network}/${route.prefix}`;
      const current = chosen.get(key);
      if (!current || route.distance < current.distance) chosen.set(key, route);
    }
    routes = applyAreas(state, device, [...chosen.values()]).sort((x, y) => x.network - y.network || x.prefix - y.prefix);
  }
  table.set(deviceId, routes);
  return routes;
}

/** The OSPF router ID: the `router-id` command if set, else the highest IP address on the router (this lab has no loopbacks). */
export function routerId(device: BDevice) {
  if (device.dyn?.ospf?.routerId) return device.dyn.ospf.routerId;
  const ips = addressed(device).map((owner) => owner.ip);
  return ips.length ? formatIp(Math.max(...ips)) : "0.0.0.0";
}

export const ripUpdateEvery = 30;

// ---------------------------------------------------------------- show commands and saved configuration

/** The learned routes as `show ip route` prints them. */
export function routeLines(state: BuilderState, device: BDevice): string[] {
  const lines = dynamicRoutes(state, device.id).map((route) => `${routeCode(route)}${formatIp(route.network)}/${route.prefix} [${route.distance}/${route.metric}] via ${route.next}, ${route.port}`);
  return [...lines, ...discardLines(device)];
}

/** The code column of `show ip route`: `O E2` and `D EX` mark external (redistributed) routes. */
export const routeCode = (route: DynRoute) => (route.def && route.protocol === "O" ? (route.nssa ? "O*N2  " : "O*IA  ") : route.nssa && route.external ? "O N2  " : route.ia ? "O IA  " : route.external ? (route.protocol === "O" ? (route.type1 ? "O E1  " : "O E2  ") : "D EX  ") : `${route.protocol}    `);

/** Every addressed interface of the router that is passive for OSPF. */
function passiveList(device: BDevice) {
  const cfg = device.dyn!.ospf!;
  return addressed(device).map((owner) => owner.port).filter((port) => isPassive(cfg, port));
}

/** `show ip protocols`. */
export function showProtocols(state: BuilderState, device: BDevice): string {
  const lines: string[] = [];
  const ospf = device.dyn?.ospf;
  if (ospf) {
    const areaSet = new Set(ospf.networks.map((item) => item.area));
    const areas = areaSet.size;
    const kinds = [...areaSet].map((area) => ospf.areas?.[area]?.type);
    const stubs = kinds.filter((kind) => kind === "stub").length;
    const nssas = kinds.filter((kind) => kind === "nssa").length;
    lines.push(`Routing Protocol is "ospf ${ospf.pid}"`, "  Outgoing update filter list for all interfaces is not set", "  Incoming update filter list for all interfaces is not set", `  Router ID ${routerId(device)}`, `  Number of areas in this router is ${areas}. ${areas - stubs - nssas} normal ${stubs} stub ${nssas} nssa`, "  Routing for Networks:");
    for (const item of ospf.networks) lines.push(`    ${item.network} ${item.wildcard} area ${item.area}`);
    if (ospf.redistribute?.length) {
      lines.push("  It is an autonomous system boundary router", "  Redistributing External Routes from,");
      for (const item of ospf.redistribute) lines.push(`    ${item.source} ${item.id}${item.subnets ? ", includes subnets in redistribution" : ""}${item.routeMap ? `, route-map ${item.routeMap}` : ""}`);
    }
    lines.push("  Passive Interface(s):", ...passiveList(device).map((port) => `    ${port}`), "  Routing Information Sources:", "    Gateway         Distance      Last Update");
    for (const edge of neighboursOf(state, device, "ospf")) lines.push(`    ${formatIp(edge.toIp)}`.padEnd(20) + `${OSPF_DISTANCE}      00:00:12`);
    lines.push(ospf.distance !== undefined ? `  Distance: (default is ${OSPF_DISTANCE}), intra-area ${ospf.distance} inter-area ${ospf.distance} external ${ospf.distance}` : `  Distance: (default is ${OSPF_DISTANCE})`);
  }
  const eigrp = showEigrpProtocols(state, device);
  if (eigrp.length) {
    if (lines.length) lines.push("");
    lines.push(...eigrp);
  }
  const bgp = showBgpProtocols(state, device);
  if (bgp.length) {
    if (lines.length) lines.push("");
    lines.push(...bgp);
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

/** `show ip ospf neighbor`: neighbours at FULL, and any stuck in ExStart on an MTU mismatch. */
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
  for (const edge of stuckNeighboursOf(state, device)) {
    const id = routerId(getDevice(state, edge.to)!);
    rows.push(`${id.padEnd(15)} ${isSerial(edge.fromPort) ? "  0" : "  1"}   ${"EXSTART/-".padEnd(15)} ${"00:00:33"}    ${formatIp(edge.toIp).padEnd(15)} ${edge.fromPort}`);
  }
  return rows.length > 1 ? `${rows.join("\n")}\n` : "";
}

/** `show ip ospf interface brief`. */
export function showOspfInterfaceBrief(state: BuilderState, device: BDevice): string {
  const ospf = device.dyn?.ospf;
  if (!ospf) return "";
  const rows = ["Interface    PID   Area            IP Address/Mask    Cost  State Nbrs F/C"];
  const full = neighboursOf(state, device, "ospf");
  const stuck = stuckNeighboursOf(state, device);
  for (const part of ospfParts(device)) {
    const up = linkUp(state, { device: device.id, port: part.port });
    const count = full.filter((edge) => edge.fromPort === part.port).length;
    const all = count + stuck.filter((edge) => edge.fromPort === part.port).length;
    const status = !up ? "DOWN" : part.passive ? "DR" : isSerial(part.port) ? "P2P" : count ? "BDR" : "DR";
    rows.push(`${shortPort(part.port).padEnd(12)} ${String(ospf.pid).padEnd(5)} ${part.area.padEnd(15)} ${`${formatIp(part.ip)}/${part.prefix}`.padEnd(18)} ${String(ospfCost(device, part.port)).padEnd(5)} ${status.padEnd(5)} ${count}/${all}`);
  }
  return `${rows.join("\n")}\n`;
}

const shortPort = (port: string) => port.replace("GigabitEthernet", "Gi").replace("FastEthernet", "Fa").replace("Serial", "Se");

/** `show ip ospf interface <port>`. */
export function showOspfInterface(state: BuilderState, device: BDevice, port: string): string {
  const ospf = device.dyn?.ospf;
  const cfg = device.ifaces[port];
  const part = ospfParts(device).find((item) => item.port === port);
  const up = linkUp(state, { device: device.id, port });
  if (!ospf || !cfg || !part) return `${port} is ${cfg?.shutdown ? "administratively down" : up ? "up" : "down"}, line protocol is ${cfg?.shutdown || !up ? "down" : "up"}\n  OSPF not enabled on this interface\n`;
  const count = neighboursOf(state, device, "ospf").filter((edge) => edge.fromPort === port).length;
  const lines = [`${port} is ${up ? "up" : "down"}, line protocol is ${up ? "up" : "down"}`, `  Internet Address ${cfg.ip}/${part.prefix}, Area ${part.area}`, `  Process ID ${ospf.pid}, Router ID ${routerId(device)}, Network Type ${isSerial(port) ? "POINT_TO_POINT" : "BROADCAST"}, Cost: ${ospfCost(device, port)}`];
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
  const lines: string[] = [...policyConfigLines(device)];
  const ospf = device.dyn?.ospf;
  if (ospf) {
    lines.push(`router ospf ${ospf.pid}`);
    if (ospf.routerId) lines.push(` router-id ${ospf.routerId}`);
    if (ospf.refBw !== undefined) lines.push(` auto-cost reference-bandwidth ${ospf.refBw}`);
    for (const item of ospf.networks) lines.push(` network ${item.network} ${item.wildcard} area ${item.area}`);
    lines.push(...areaConfigLines(device));
    if (ospf.passiveDefault) lines.push(" passive-interface default");
    for (const port of ospf.passiveDefault ? ospf.active ?? [] : ospf.passive) lines.push(ospf.passiveDefault ? ` no passive-interface ${port}` : ` passive-interface ${port}`);
    lines.push(...redistributeLines(ospf.redistribute, "ospf"));
    if (ospf.distance !== undefined) lines.push(` distance ${ospf.distance}`);
    lines.push("!");
  }
  lines.push(...eigrpConfigLines(device));
  lines.push(...bgpConfigLines(device));
  const rip = device.dyn?.rip;
  if (rip) {
    lines.push("router rip", ` version ${rip.version}`);
    for (const network of rip.networks) lines.push(` network ${network}`);
    for (const port of rip.passive) lines.push(` passive-interface ${port}`);
    lines.push("!");
  }
  return lines;
}
