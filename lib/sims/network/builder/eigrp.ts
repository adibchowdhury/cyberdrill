import { formatIp, networkOf, parseIp } from "../addressing";
import { isL3 } from "./catalog";
import { bandwidthMbps, isPassive, wildcardMatch } from "./dynroute";
import { redistributeLines } from "./redist";
import { addressed, getDevice, l2Peers, linkUp } from "./sim";
import type { BDevice, BuilderState } from "./types";

/**
 * EIGRP for the network builder. Routers with the same autonomous system number form neighbours on links that match a
 * `network` statement and are not passive. Each router works out the composite metric of every path (the slowest link
 * on the path and the total delay), keeps the best as the successor and any other path whose neighbour reports a
 * distance below the best (the feasibility condition) as a feasible successor. A stub router advertises only its own
 * networks, so nothing is routed through it.
 */

export const EIGRP_DISTANCE = 90;

type Part = { port: string; ip: number; prefix: number; passive: boolean };
export type EigrpEdge = { from: string; fromPort: string; to: string; toPort: string; toIp: number };
/** A path to a network as seen by one router: the slowest bandwidth (kb/s) and total delay (tens of microseconds). */
type Attrs = { bw: number; delay: number };
export type EigrpPath = { via: string; next: number; port: string; metric: number; reported: number; feasible: boolean };
export type EigrpEntry = { network: number; prefix: number; connected: boolean; paths: EigrpPath[] };

const isSerial = (port: string) => port.startsWith("Serial");
/** Interface delay in tens of microseconds, the IOS defaults: 20000 us serial, 100 us FastEthernet, 10 us gigabit. */
const delayOf = (port: string) => (isSerial(port) ? 2000 : port.startsWith("Gigabit") ? 1 : 10);
const kbps = (device: BDevice, port: string) => Math.round(bandwidthMbps(device, port) * 1000);
const composite = (a: Attrs) => 256 * (Math.floor(10_000_000 / a.bw) + a.delay);

export function eigrpParts(device: BDevice): Part[] {
  const cfg = device.dyn?.eigrp;
  if (!cfg || !isL3(device.kind)) return [];
  const out: Part[] = [];
  for (const owner of addressed(device)) {
    if (device.ifaces[owner.port].shutdown) continue;
    if (!cfg.networks.some((item) => wildcardMatch(owner.ip, parseIp(item.network)!, parseIp(item.wildcard)!))) continue;
    out.push({ port: owner.port, ip: owner.ip, prefix: owner.prefix, passive: isPassive(cfg, owner.port) });
  }
  return out;
}

/** Neighbours that hear each other's hellos: same AS number, same subnet, neither side passive. */
export function eigrpNeighbours(state: BuilderState, device: BDevice): EigrpEdge[] {
  const edges: EigrpEdge[] = [];
  const cfg = device.dyn?.eigrp;
  if (!cfg) return edges;
  for (const part of eigrpParts(device)) {
    if (part.passive || !linkUp(state, { device: device.id, port: part.port })) continue;
    for (const end of l2Peers(state, { device: device.id, port: part.port })) {
      const other = getDevice(state, end.device);
      if (!other || !isL3(other.kind) || other.id === device.id || other.dyn?.eigrp?.asn !== cfg.asn) continue;
      const theirs = eigrpParts(other).find((item) => item.port === end.port);
      if (!theirs || theirs.passive || theirs.prefix !== part.prefix || networkOf(theirs.ip, part.prefix) !== networkOf(part.ip, part.prefix)) continue;
      edges.push({ from: device.id, fromPort: part.port, to: other.id, toPort: end.port, toIp: theirs.ip });
    }
  }
  return edges;
}

type Table = Map<string, Map<string, EigrpEntry>>;
const cache = new WeakMap<BuilderState, Table>();

/** The topology table of every EIGRP router, worked out from the cabling and configuration. */
function topology(state: BuilderState): Table {
  const hit = cache.get(state);
  if (hit) return hit;
  const routers = state.devices.filter((device) => device.dyn?.eigrp && isL3(device.kind));
  const edges = new Map(routers.map((router) => [router.id, eigrpNeighbours(state, router)]));
  const key = (network: number, prefix: number) => `${network}/${prefix}`;
  // best[router][network] = the attributes the router advertises onward (its own best path), and the neighbour it came from.
  type Best = { attrs: Attrs; via: string | null };
  let best = new Map<string, Map<string, Best>>();
  const own = new Map<string, Map<string, Attrs>>();
  for (const router of routers) {
    const mine = new Map<string, Attrs>();
    for (const part of eigrpParts(router)) {
      if (!linkUp(state, { device: router.id, port: part.port })) continue;
      mine.set(key(networkOf(part.ip, part.prefix), part.prefix), { bw: kbps(router, part.port), delay: delayOf(part.port) });
    }
    own.set(router.id, mine);
    best.set(router.id, new Map([...mine].map(([k, attrs]) => [k, { attrs, via: null }])));
  }
  let result: Table = new Map();
  for (let round = 0; round <= routers.length + 1; round++) {
    const next = new Map<string, Map<string, Best>>();
    result = new Map();
    for (const router of routers) {
      const entries = new Map<string, EigrpEntry>();
      const mine = own.get(router.id)!;
      const chosen = new Map<string, Best>([...mine].map(([k, attrs]) => [k, { attrs, via: null }]));
      for (const [k] of mine) entries.set(k, { network: Number(k.split("/")[0]), prefix: Number(k.split("/")[1]), connected: true, paths: [] });
      for (const edge of edges.get(router.id) ?? []) {
        const neighbour = getDevice(state, edge.to)!;
        const stub = !!neighbour.dyn?.eigrp?.stub;
        const advertised = best.get(edge.to);
        if (!advertised) continue;
        for (const [k, theirs] of advertised) {
          if (mine.has(k)) continue;
          // A stub router passes on only its own networks; split horizon keeps a route from being sent back to where it came from.
          if (stub && theirs.via !== null) continue;
          if (theirs.via === router.id) continue;
          const attrs: Attrs = { bw: Math.min(theirs.attrs.bw, kbps(router, edge.fromPort)), delay: theirs.attrs.delay + delayOf(edge.fromPort) };
          const entry = entries.get(k) ?? { network: Number(k.split("/")[0]), prefix: Number(k.split("/")[1]), connected: false, paths: [] };
          entry.paths.push({ via: edge.to, next: edge.toIp, port: edge.fromPort, metric: composite(attrs), reported: composite(theirs.attrs), feasible: false });
          entries.set(k, entry);
          const current = chosen.get(k);
          if (!current || composite(attrs) < composite(current.attrs)) chosen.set(k, { attrs, via: edge.to });
        }
      }
      for (const entry of entries.values()) {
        entry.paths.sort((x, y) => x.metric - y.metric || x.via.localeCompare(y.via));
        const fd = entry.paths[0]?.metric ?? 0;
        entry.paths.forEach((path, index) => { path.feasible = index === 0 || path.reported < fd; });
      }
      next.set(router.id, chosen);
      result.set(router.id, entries);
    }
    best = next;
  }
  cache.set(state, result);
  return result;
}

export const eigrpTopology = (state: BuilderState, device: BDevice) => [...(topology(state).get(device.id)?.values() ?? [])].sort((x, y) => x.network - y.network);

/** Routes EIGRP installs: the successor of every network the router does not own. */
export function eigrpRoutes(state: BuilderState, device: BDevice) {
  const distance = EIGRP_DISTANCE;
  return eigrpTopology(state, device)
    .filter((entry) => !entry.connected && entry.paths.length)
    .map((entry) => ({ protocol: "D" as const, network: entry.network, prefix: entry.prefix, next: formatIp(entry.paths[0].next), metric: entry.paths[0].metric, distance, port: entry.paths[0].port }));
}

const shortPort = (port: string) => port.replace("GigabitEthernet", "Gi").replace("FastEthernet", "Fa").replace("Serial", "Se");

export function showEigrpNeighbours(state: BuilderState, device: BDevice, detail = false): string {
  const cfg = device.dyn?.eigrp;
  if (!cfg) return "";
  const rows = [`EIGRP-IPv4 Neighbors for AS(${cfg.asn})`, "H   Address         Interface   Hold Uptime   SRTT   RTO  Q  Seq", "                                (sec)         (ms)       Cnt Num"];
  eigrpNeighbours(state, device).forEach((edge, index) => {
    rows.push(`${String(index).padEnd(3)} ${formatIp(edge.toIp).padEnd(15)} ${shortPort(edge.fromPort).padEnd(11)} 13   00:12:41  1      200  0  ${12 + index}`);
    if (detail) {
      const other = getDevice(state, edge.to)!;
      rows.push("   Version 23.0/2.0, Retrans: 0, Retries: 0, Prefixes: " + (eigrpTopology(state, other).length));
      if (other.dyn?.eigrp?.stub) rows.push(`   Stub Peer Advertising (${other.dyn.eigrp.stub.toUpperCase()}) Routes`, "   Suppressing queries");
    }
  });
  return `${rows.join("\n")}\n`;
}

export function showEigrpTopology(state: BuilderState, device: BDevice, allLinks = false): string {
  const cfg = device.dyn?.eigrp;
  if (!cfg) return "";
  const lines = [`EIGRP-IPv4 Topology Table for AS(${cfg.asn})/ID(${formatIp(Math.max(...addressed(device).map((owner) => owner.ip), 0))})`, "Codes: P - Passive, A - Active, U - Update, Q - Query, R - Reply", ""];
  for (const entry of eigrpTopology(state, device)) {
    const net = `${formatIp(entry.network)}/${entry.prefix}`;
    if (entry.connected) {
      lines.push(`P ${net}, 1 successors, FD is ${composite({ bw: 1000000, delay: 1 })}`, "        via Connected");
      continue;
    }
    const fd = entry.paths[0].metric;
    const successors = 1;
    lines.push(`P ${net}, ${successors} successors, FD is ${fd}`);
    for (const path of entry.paths) if (allLinks || path.feasible) lines.push(`        via ${formatIp(path.next)} (${path.metric}/${path.reported}), ${path.port}`);
  }
  return `${lines.join("\n")}\n`;
}

export function showEigrpProtocols(state: BuilderState, device: BDevice): string[] {
  const cfg = device.dyn?.eigrp;
  if (!cfg) return [];
  const redistributing = cfg.redistribute?.length ? [`  Redistributing: eigrp ${cfg.asn}, ${cfg.redistribute.map((item) => `${item.source} ${item.id}${item.routeMap ? ` (route-map ${item.routeMap})` : ""}`).join(", ")}`] : [];
  const lines = [`Routing Protocol is "eigrp ${cfg.asn}"`, ...redistributing, "  Outgoing update filter list for all interfaces is not set", "  Incoming update filter list for all interfaces is not set", "  Default networks flagged in outgoing updates", "  EIGRP-IPv4 Protocol for AS(" + cfg.asn + ")", "    Metric weight K1=1, K2=0, K3=1, K4=0, K5=0", cfg.stub ? `    Stub, ${cfg.stub} routes advertised` : "    NSF-aware route hold timer is 240", "  Automatic Summarization: disabled", "  Routing for Networks:"];
  for (const item of cfg.networks) lines.push(`    ${item.network} ${item.wildcard}`);
  lines.push("  Passive Interface(s):", ...addressed(device).map((owner) => owner.port).filter((port) => isPassive(cfg, port)).map((port) => `    ${port}`), "  Routing Information Sources:", "    Gateway         Distance      Last Update");
  for (const edge of eigrpNeighbours(state, device)) lines.push(`    ${formatIp(edge.toIp)}`.padEnd(20) + `${EIGRP_DISTANCE}      00:00:12`);
  lines.push(`  Distance: internal ${EIGRP_DISTANCE} external 170`);
  return lines;
}

export function eigrpConfigLines(device: BDevice): string[] {
  const cfg = device.dyn?.eigrp;
  if (!cfg) return [];
  const lines = [`router eigrp ${cfg.asn}`];
  for (const item of cfg.networks) lines.push(` network ${item.network} ${item.wildcard}`);
  if (cfg.passiveDefault) lines.push(" passive-interface default");
  for (const port of cfg.passiveDefault ? cfg.active ?? [] : cfg.passive) lines.push(cfg.passiveDefault ? ` no passive-interface ${port}` : ` passive-interface ${port}`);
  if (cfg.stub) lines.push(` eigrp stub ${cfg.stub}`);
  if (cfg.defaultMetric) lines.push(` default-metric ${cfg.defaultMetric.text}`);
  lines.push(...redistributeLines(cfg.redistribute, "eigrp"));
  lines.push("!");
  return lines;
}
