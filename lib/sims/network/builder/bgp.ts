import { formatIp, networkOf, parseIp, prefixOf } from "../addressing";
import { isL3 } from "./catalog";
import { addressed, getDevice, l2Peers, linkUp } from "./sim";
import type { BDevice, BgpNeighbour, BuilderState, PrefixEntry, RouteMapEntry } from "./types";

/**
 * eBGP for the network builder. Two routers form a session when each has a `neighbor` statement for the other's address on a
 * working directly connected link and each names the other's real AS. Every router keeps one best path per prefix, chosen
 * by local preference, then the shortest AS path, then the lowest neighbour address; it sends only that best path on, with
 * its own AS added in front (plus any prepending from an outbound route map). A path that already holds the receiver's AS
 * is dropped, which is how BGP prevents loops. Inbound and outbound route maps and prefix lists work as on Cisco IOS:
 * the first matching sequence decides, and a route map ends with an implicit deny.
 */

export const BGP_DISTANCE = 20;
export const DEFAULT_LOCAL_PREF = 100;

export type BgpPath = {
  network: number;
  prefix: number;
  /** AS_PATH as received (the neighbour's AS first); empty for a prefix this router originates. */
  asPath: number[];
  /** Next hop address; 0 for a prefix this router originates. */
  next: number;
  /** The neighbour's address the path came from; 0 for a prefix this router originates. */
  from: number;
  /** The device the path came from, empty when originated here. */
  fromDevice: string;
  /** Local preference, and whether an inbound route map set it (an unset one is not printed in the table). */
  localPref: number;
  localPrefSet: boolean;
  /** The port the next hop is reached through. */
  port: string;
  local: boolean;
};

export type Session = {
  neighbour: BgpNeighbour;
  /** `idle` is a rejected OPEN (the AS number is wrong); `active` is a TCP connection that did not open. */
  state: "established" | "active" | "idle";
  peer: string | null;
  peerPort: string | null;
  port: string | null;
  myIp: number | null;
  reason?: string;
};

const unsigned = (value: number) => value >>> 0;
const key = (network: number, prefix: number) => `${unsigned(network)}/${prefix}`;

// ---------------------------------------------------------------- policy

/** Does the prefix list permit this prefix? A prefix that matches no line is denied. */
export function prefixListPermits(entries: PrefixEntry[] | undefined, network: number, prefix: number): boolean {
  for (const entry of [...(entries ?? [])].sort((x, y) => x.seq - y.seq)) {
    const base = parseIp(entry.network);
    if (base === null || prefix < entry.len || networkOf(network, entry.len) !== networkOf(base, entry.len)) continue;
    const low = entry.ge ?? entry.len;
    const high = entry.le ?? (entry.ge !== undefined ? 32 : entry.len);
    if (prefix >= low && prefix <= high) return entry.action === "permit";
  }
  return false;
}

type Verdict = { permit: boolean; entry?: RouteMapEntry };

/**
 * Runs a route map on a route being redistributed: the first sequence whose `match ip address prefix-list` and `match tag`
 * both apply decides. A route that matches no sequence is denied (the implicit deny at the end). A name with no route map
 * behind it redistributes nothing.
 */
export function redistributeVerdict(device: BDevice, name: string | undefined, network: number, prefix: number, tag: number): Verdict {
  if (!name) return { permit: true };
  const map = device.policy?.routeMaps[name];
  // A name with no route map behind it redistributes nothing.
  if (!map || !map.length) return { permit: false };
  for (const entry of [...map].sort((x, y) => x.seq - y.seq)) {
    if (entry.matchPrefixList !== undefined && !prefixListPermits(device.policy?.prefixLists[entry.matchPrefixList], network, prefix)) continue;
    if (entry.matchTag !== undefined && entry.matchTag !== tag) continue;
    return { permit: entry.action === "permit", entry };
  }
  return { permit: false };
}

/** Runs a route map: the first sequence whose match applies decides. A name with no route map behind it passes everything. */
function runRouteMap(device: BDevice, name: string | undefined, network: number, prefix: number): Verdict {
  if (!name) return { permit: true };
  const map = device.policy?.routeMaps[name];
  if (!map || !map.length) return { permit: true };
  for (const entry of [...map].sort((x, y) => x.seq - y.seq)) {
    if (entry.matchPrefixList !== undefined && !prefixListPermits(device.policy?.prefixLists[entry.matchPrefixList], network, prefix)) continue;
    return { permit: entry.action === "permit", entry };
  }
  return { permit: false };
}

/** Does the router's outbound policy toward a neighbour let this prefix through? A neighbour with no route map sends everything. */
export function outboundPermits(device: BDevice, neighbourIp: string, network: string, prefix: number): boolean {
  const neighbour = device.dyn?.bgp?.neighbours.find((item) => item.ip === neighbourIp);
  const net = parseIp(network);
  return !!neighbour && net !== null && runRouteMap(device, neighbour.routeMapOut, net, prefix).permit;
}

// ---------------------------------------------------------------- what a router owns

/** The prefixes a router can originate: its working connected networks and its static routes. */
function ownRoutes(state: BuilderState, device: BDevice): Set<string> {
  const found = new Set<string>();
  for (const owner of addressed(device)) {
    if (!device.ifaces[owner.port].shutdown && linkUp(state, { device: device.id, port: owner.port })) found.add(key(networkOf(owner.ip, owner.prefix), owner.prefix));
  }
  for (const route of device.routes) {
    const net = parseIp(route.network);
    const prefix = prefixOf(route.mask);
    const next = parseIp(route.next);
    if (net === null || prefix === null || next === null) continue;
    if (addressed(device).some((owner) => !device.ifaces[owner.port].shutdown && linkUp(state, { device: device.id, port: owner.port }) && networkOf(next, owner.prefix) === networkOf(owner.ip, owner.prefix))) found.add(key(net, prefix));
  }
  return found;
}

/** The BGP router ID: the `bgp router-id` command if set, else the highest interface address (this lab has no loopbacks). */
export function bgpRouterId(device: BDevice) {
  if (device.dyn?.bgp?.routerId) return device.dyn.bgp.routerId;
  const ips = addressed(device).map((owner) => owner.ip);
  return ips.length ? formatIp(Math.max(...ips)) : "0.0.0.0";
}

// ---------------------------------------------------------------- sessions

/** The state of every configured neighbour of a router. */
export function sessionsOf(state: BuilderState, device: BDevice): Session[] {
  const cfg = device.dyn?.bgp;
  if (!cfg || !isL3(device.kind)) return [];
  return cfg.neighbours.map((neighbour) => {
    const target = parseIp(neighbour.ip);
    const base: Session = { neighbour, state: "active", peer: null, peerPort: null, port: null, myIp: null };
    if (target === null) return base;
    const mine = addressed(device).find((owner) => !device.ifaces[owner.port].shutdown && networkOf(target, owner.prefix) === networkOf(owner.ip, owner.prefix) && owner.ip !== target);
    if (!mine || !linkUp(state, { device: device.id, port: mine.port })) return { ...base, reason: "no route to the neighbour" };
    const end = l2Peers(state, { device: device.id, port: mine.port }).find((peerEnd) => {
      const other = getDevice(state, peerEnd.device);
      return !!other && other.id !== device.id && addressed(other).some((owner) => owner.port === peerEnd.port && owner.ip === target && !other.ifaces[owner.port].shutdown);
    });
    if (!end) return { ...base, reason: "no route to the neighbour", port: mine.port, myIp: mine.ip };
    const other = getDevice(state, end.device)!;
    const theirs = other.dyn?.bgp;
    const known = { ...base, peer: other.id, peerPort: end.port, port: mine.port, myIp: mine.ip };
    // The far end must be configured for this router's address, or it refuses the TCP connection and this end stays Active.
    const back = theirs?.neighbours.find((item) => item.ip === formatIp(mine.ip));
    if (!theirs || !back) return { ...known, reason: "the neighbour has no neighbor statement for this router" };
    // An OPEN message carries the sender's real AS number; either end rejects the session when it is not the one it expects.
    if (theirs.asn !== neighbour.remoteAs) return { ...known, state: "idle", reason: "bad peer AS" };
    if (cfg.asn !== back.remoteAs) return { ...known, state: "idle", reason: "bad peer AS" };
    if (theirs.asn === cfg.asn) return { ...known, state: "idle", reason: "iBGP is not simulated in this lab" };
    return { ...known, state: "established" };
  });
}

export const established = (state: BuilderState, a: string, b: string) => {
  const device = getDevice(state, a);
  return !!device && sessionsOf(state, device).some((session) => session.peer === b && session.state === "established");
};

// ---------------------------------------------------------------- best path

type Table = Map<string, Map<string, BgpPath[]>>;
const cache = new WeakMap<BuilderState, Table>();

const better = (x: BgpPath, y: BgpPath) => {
  if (x.localPref !== y.localPref) return x.localPref > y.localPref;
  if (x.local !== y.local) return x.local;
  if (x.asPath.length !== y.asPath.length) return x.asPath.length < y.asPath.length;
  return unsigned(x.from) < unsigned(y.from);
};

/** Every candidate path of every BGP router, best first, worked out from the cabling and configuration. */
function tables(state: BuilderState): Table {
  const hit = cache.get(state);
  if (hit) return hit;
  const routers = state.devices.filter((device) => device.dyn?.bgp && isL3(device.kind));
  const sessions = new Map(routers.map((router) => [router.id, sessionsOf(state, router).filter((session) => session.state === "established")]));
  const own = new Map(routers.map((router) => [router.id, ownRoutes(state, router)]));
  let best = new Map<string, Map<string, BgpPath>>();
  let result: Table = new Map();
  for (let round = 0; round <= routers.length + 2; round += 1) {
    const nextBest = new Map<string, Map<string, BgpPath>>();
    result = new Map();
    for (const router of routers) {
      const cfg = router.dyn!.bgp!;
      const candidates = new Map<string, BgpPath[]>();
      const add = (path: BgpPath) => candidates.set(key(path.network, path.prefix), [...(candidates.get(key(path.network, path.prefix)) ?? []), path]);
      // A `network` statement originates a prefix only when the same prefix and mask is in the routing table.
      for (const item of cfg.networks) {
        const net = parseIp(item.network);
        const prefix = prefixOf(item.mask);
        if (net === null || prefix === null || !own.get(router.id)!.has(key(net, prefix))) continue;
        add({ network: net, prefix, asPath: [], next: 0, from: 0, fromDevice: "", localPref: DEFAULT_LOCAL_PREF, localPrefSet: false, port: "", local: true });
      }
      for (const session of sessions.get(router.id) ?? []) {
        const peer = getDevice(state, session.peer!)!;
        const peerCfg = peer.dyn!.bgp!;
        const sentBy = peerCfg.neighbours.find((item) => item.ip === formatIp(session.myIp!))!;
        for (const theirs of (best.get(peer.id) ?? new Map()).values()) {
          // The peer sends only its best path, and not back to the router it learned it from.
          if (theirs.fromDevice === router.id) continue;
          const out = runRouteMap(peer, sentBy.routeMapOut, theirs.network, theirs.prefix);
          if (!out.permit) continue;
          // The sender adds its own AS to the front (after any prepending its route map did).
          const prepended = [peerCfg.asn, ...(out.entry?.prepend ?? []), ...theirs.asPath];
          if (prepended.includes(cfg.asn)) continue;
          const incoming = runRouteMap(router, session.neighbour.routeMapIn, theirs.network, theirs.prefix);
          if (!incoming.permit) continue;
          const setPref = incoming.entry?.localPref;
          add({
            network: theirs.network,
            prefix: theirs.prefix,
            asPath: prepended,
            next: parseIp(session.neighbour.ip)!,
            from: parseIp(session.neighbour.ip)!,
            fromDevice: peer.id,
            localPref: setPref ?? DEFAULT_LOCAL_PREF,
            localPrefSet: setPref !== undefined,
            port: session.port!,
            local: false,
          });
        }
      }
      const sorted = new Map<string, BgpPath[]>();
      const chosen = new Map<string, BgpPath>();
      for (const [name, paths] of candidates) {
        paths.sort((x, y) => (better(x, y) ? -1 : better(y, x) ? 1 : 0));
        sorted.set(name, paths);
        chosen.set(name, paths[0]);
      }
      result.set(router.id, sorted);
      nextBest.set(router.id, chosen);
    }
    best = nextBest;
  }
  cache.set(state, result);
  return result;
}

/** Every path a router holds for a prefix, best first. */
export function bgpPaths(state: BuilderState, device: BDevice): BgpPath[] {
  const table = tables(state).get(device.id);
  if (!table) return [];
  return [...table.values()].flat().sort((x, y) => unsigned(x.network) - unsigned(y.network) || x.prefix - y.prefix);
}

/** The best path for each prefix. */
export function bgpBest(state: BuilderState, device: BDevice): BgpPath[] {
  const table = tables(state).get(device.id);
  return table ? [...table.values()].map((paths) => paths[0]).sort((x, y) => unsigned(x.network) - unsigned(y.network) || x.prefix - y.prefix) : [];
}

/** The best path to one prefix, if the router has any. */
export function bgpBestFor(state: BuilderState, device: BDevice, network: string, prefix: number): BgpPath | undefined {
  const net = parseIp(network);
  return net === null ? undefined : tables(state).get(device.id)?.get(key(net, prefix))?.[0];
}

/** Routes BGP installs: the best external path of every prefix the router does not originate. */
export function bgpRoutes(state: BuilderState, device: BDevice) {
  return bgpBest(state, device)
    .filter((path) => !path.local)
    .map((path) => ({ protocol: "B" as const, network: path.network, prefix: path.prefix, next: formatIp(path.next), metric: 0, distance: BGP_DISTANCE, port: path.port }));
}

/** What a router sends to one neighbour after its outbound route map: the prefixes and the AS_PATH the neighbour will see. */
export function advertisedTo(state: BuilderState, device: BDevice, session: Session): { network: number; prefix: number; asPath: number[]; next: number }[] {
  if (session.state !== "established" || session.myIp === null) return [];
  const cfg = device.dyn!.bgp!;
  const out: { network: number; prefix: number; asPath: number[]; next: number }[] = [];
  for (const path of bgpBest(state, device)) {
    if (path.fromDevice === session.peer) continue;
    const verdict = runRouteMap(device, session.neighbour.routeMapOut, path.network, path.prefix);
    if (!verdict.permit) continue;
    out.push({ network: path.network, prefix: path.prefix, asPath: [cfg.asn, ...(verdict.entry?.prepend ?? []), ...path.asPath], next: session.myIp });
  }
  return out;
}

// ---------------------------------------------------------------- show commands

const asText = (path: number[]) => path.join(" ");
const padLeft = (text: string | number, width: number) => String(text).padStart(width);

const HEADER = [
  "Status codes: s suppressed, d damped, h history, * valid, > best, i - internal,",
  "              r RIB-failure, S Stale, m multipath, b backup-path, f RT-Filter,",
  "              x best-external, a additional-path, c RIB-compressed,",
  "Origin codes: i - IGP, e - EGP, ? - incomplete",
];

function row(path: BgpPath, best: boolean) {
  const network = `${formatIp(path.network)}/${path.prefix}`;
  const next = path.local ? "0.0.0.0" : formatIp(path.next);
  const pref = path.localPrefSet ? String(path.localPref) : "";
  const weight = path.local ? 32768 : 0;
  return ` *${best ? ">" : " "}  ${network.padEnd(17)}${next.padEnd(20)}${padLeft(0, 6)} ${padLeft(pref, 6)} ${padLeft(weight, 6)} ${asText(path.asPath)}${path.asPath.length ? " " : ""}i`.replace(/\s+$/, "");
}

const TABLE_HEAD = "     Network          Next Hop            Metric LocPrf Weight Path";

/** `show ip bgp`. */
export function showBgpTable(state: BuilderState, device: BDevice): string {
  const cfg = device.dyn?.bgp;
  if (!cfg) return "% BGP not active\n";
  const table = tables(state).get(device.id);
  const lines = [`BGP table version is ${(table?.size ?? 0) + 1}, local router ID is ${bgpRouterId(device)}`, ...HEADER, ""];
  if (!table || !table.size) return `${lines.slice(0, 1).join("\n")}\n`;
  lines.push(TABLE_HEAD);
  for (const paths of [...table.values()].sort((x, y) => unsigned(x[0].network) - unsigned(y[0].network) || x[0].prefix - y[0].prefix)) paths.forEach((path, index) => lines.push(row(path, index === 0)));
  return `${lines.join("\n")}\n`;
}

/** `show ip bgp <prefix>`. */
export function showBgpPrefix(state: BuilderState, device: BDevice, network: string, prefixText?: string): string {
  const cfg = device.dyn?.bgp;
  if (!cfg) return "% BGP not active\n";
  const net = parseIp(network);
  if (net === null) return "% Invalid input detected at '^' marker.\n";
  const table = tables(state).get(device.id);
  const prefix = prefixText ? Number(prefixText) : [...(table?.keys() ?? [])].map((name) => name.split("/")).find(([base]) => Number(base) === unsigned(net))?.[1];
  const paths = prefix === undefined ? undefined : table?.get(key(net, Number(prefix)));
  if (!paths) return "% Network not in table\n";
  const lines = [`BGP routing table entry for ${formatIp(net)}/${prefix}, version ${paths.length + 1}`, `Paths: (${paths.length} available, best #1, table default)`];
  paths.forEach((path, index) => {
    lines.push(`  ${path.asPath.length ? asText(path.asPath) : "Local"}`);
    lines.push(path.local ? "    0.0.0.0 from 0.0.0.0 (" + bgpRouterId(device) + ")" : `    ${formatIp(path.next)} from ${formatIp(path.from)} (${bgpRouterId(getDevice(state, path.fromDevice)!)})`);
    lines.push(`      Origin IGP, metric 0, localpref ${path.localPref}, valid, ${path.local ? "sourced" : "external"}${index === 0 ? ", best" : ""}`);
  });
  return `${lines.join("\n")}\n`;
}

const stateText = (session: Session) => (session.state === "established" ? "Established" : session.state === "idle" ? "Idle" : "Active");

/** `show ip bgp summary`. */
export function showBgpSummary(state: BuilderState, device: BDevice): string {
  const cfg = device.dyn?.bgp;
  if (!cfg) return "% BGP not active\n";
  const table = tables(state).get(device.id);
  const lines = [`BGP router identifier ${bgpRouterId(device)}, local AS number ${cfg.asn}`, `BGP table version is ${(table?.size ?? 0) + 1}, main routing table version ${(table?.size ?? 0) + 1}`, `${table?.size ?? 0} network entries using ${(table?.size ?? 0) * 240} bytes of memory`, ""];
  lines.push("Neighbor        V           AS MsgRcvd MsgSent   TblVer  InQ OutQ Up/Down  State/PfxRcd");
  for (const session of sessionsOf(state, device)) {
    const up = session.state === "established";
    const received = up ? [...(table?.values() ?? [])].flat().filter((path) => path.from === parseIp(session.neighbour.ip)).length : 0;
    lines.push(`${session.neighbour.ip.padEnd(15)} 4 ${padLeft(session.neighbour.remoteAs, 10)} ${padLeft(up ? 45 : 0, 7)} ${padLeft(up ? 47 : 0, 7)} ${padLeft(up ? 9 : 1, 8)} ${padLeft(0, 4)} ${padLeft(0, 4)} ${(up ? "00:12:09" : "never").padEnd(8)}  ${up ? received : stateText(session)}`);
  }
  return `${lines.join("\n")}\n`;
}

/** `show ip bgp neighbors <ip>`, with `advertised-routes` and `routes` as the two views of what is exchanged. */
export function showBgpNeighbour(state: BuilderState, device: BDevice, ip: string, view?: "advertised-routes" | "routes"): string {
  const cfg = device.dyn?.bgp;
  if (!cfg) return "% BGP not active\n";
  const session = sessionsOf(state, device).find((item) => item.neighbour.ip === ip);
  if (!session) return "% No such neighbor\n";
  if (view) {
    if (session.state !== "established") return `%No BGP neighbor ${ip} is not Established\n`;
    const lines = [`BGP table version is 1, local router ID is ${bgpRouterId(device)}`, ...HEADER, "", TABLE_HEAD];
    if (view === "advertised-routes") {
      const sent = advertisedTo(state, device, session);
      for (const item of sent) lines.push(row({ network: item.network, prefix: item.prefix, asPath: item.asPath, next: item.next, from: 0, fromDevice: "", localPref: 100, localPrefSet: false, port: "", local: false }, true));
      lines.push("", `Total number of prefixes ${sent.length}`);
    } else {
      const got = [...(tables(state).get(device.id)?.values() ?? [])].flat().filter((path) => path.from === parseIp(ip));
      for (const path of got) lines.push(row(path, bgpBestFor(state, device, formatIp(path.network), path.prefix) === path));
      lines.push("", `Total number of prefixes ${got.length}`);
    }
    return `${lines.join("\n")}\n`;
  }
  const lines = [`BGP neighbor is ${ip},  remote AS ${session.neighbour.remoteAs}, ${session.neighbour.remoteAs === cfg.asn ? "internal" : "external"} link`];
  if (session.state === "established") {
    lines.push(`  BGP version 4, remote router ID ${bgpRouterId(getDevice(state, session.peer!)!)}`, "  BGP state = Established, up for 00:12:09", "  Last read 00:00:21, last write 00:00:04, hold time is 180, keepalive interval is 60 seconds");
  } else {
    lines.push("  BGP version 4, remote router ID 0.0.0.0", `  BGP state = ${stateText(session)}`);
    if (session.state === "idle" && session.reason === "bad peer AS") lines.push("  Last reset 00:00:07, due to BGP Notification sent, OPEN Message Error/Bad Peer AS");
    if (session.state === "active") lines.push("  Last reset never");
  }
  if (session.neighbour.routeMapIn) lines.push(`  Route map for incoming advertisements is ${session.neighbour.routeMapIn}`);
  if (session.neighbour.routeMapOut) lines.push(`  Route map for outgoing advertisements is ${session.neighbour.routeMapOut}`);
  if (session.myIp !== null) lines.push(`  Local host: ${formatIp(session.myIp)}, Local port: 179`, `  Foreign host: ${ip}, Foreign port: 179`);
  return `${lines.join("\n")}\n`;
}

/** The `show ip protocols` section for BGP. */
export function showBgpProtocols(state: BuilderState, device: BDevice): string[] {
  const cfg = device.dyn?.bgp;
  if (!cfg) return [];
  const lines = [`Routing Protocol is "bgp ${cfg.asn}"`, "  Outgoing update filter list for all interfaces is not set", "  Incoming update filter list for all interfaces is not set", "  IGP synchronization is disabled", "  Automatic route summarization is disabled", "  Neighbor(s):", "    Address          FiltIn FiltOut DistIn DistOut Weight RouteMap"];
  for (const neighbour of cfg.neighbours) lines.push(`    ${neighbour.ip.padEnd(16)} ${"".padEnd(6)} ${"".padEnd(7)} ${"".padEnd(6)} ${"".padEnd(7)} ${"".padEnd(6)} ${[neighbour.routeMapIn, neighbour.routeMapOut].filter(Boolean).join(",")}`.trimEnd());
  lines.push("  Maximum path: 1", "  Routing Information Sources:", "    Gateway         Distance      Last Update");
  for (const session of sessionsOf(state, device).filter((item) => item.state === "established")) lines.push(`    ${session.neighbour.ip.padEnd(15)} ${BGP_DISTANCE}      00:00:21`);
  lines.push(`  Distance: external ${BGP_DISTANCE} internal 200 local 200`);
  return lines;
}

/** `show route-map [name]`. */
export function showRouteMaps(device: BDevice, name?: string): string {
  const maps = Object.entries(device.policy?.routeMaps ?? {}).filter(([mapName]) => !name || mapName === name);
  if (!maps.length) return name ? `route-map ${name} not found\n` : "";
  const lines: string[] = [];
  for (const [mapName, entries] of maps) {
    for (const entry of [...entries].sort((x, y) => x.seq - y.seq)) {
      lines.push(`route-map ${mapName}, ${entry.action}, sequence ${entry.seq}`, "  Match clauses:");
      if (entry.matchPrefixList) lines.push(`    ip address prefix-lists: ${entry.matchPrefixList}`);
      if (entry.matchTag !== undefined) lines.push(`    tag ${entry.matchTag}`);
      lines.push("  Set clauses:");
      if (entry.setTag !== undefined) lines.push(`    tag ${entry.setTag}`);
      if (entry.localPref !== undefined) lines.push(`    local-preference ${entry.localPref}`);
      if (entry.prepend?.length) lines.push(`    as-path prepend ${entry.prepend.join(" ")}`);
      lines.push("  Policy routing matches: 0 packets, 0 bytes");
    }
  }
  return `${lines.join("\n")}\n`;
}

/** `show ip prefix-list [name]`. */
export function showPrefixLists(device: BDevice, name?: string): string {
  const lists = Object.entries(device.policy?.prefixLists ?? {}).filter(([listName]) => !name || listName === name);
  if (!lists.length) return name ? `% Prefix-list ${name} not found\n` : "";
  const lines: string[] = [];
  for (const [listName, entries] of lists) {
    lines.push(`ip prefix-list ${listName}: ${entries.length} entries`);
    for (const entry of [...entries].sort((x, y) => x.seq - y.seq)) lines.push(`   seq ${entry.seq} ${entry.action} ${prefixText(entry)}`);
  }
  return `${lines.join("\n")}\n`;
}

const prefixText = (entry: PrefixEntry) => `${entry.network}/${entry.len}${entry.ge !== undefined ? ` ge ${entry.ge}` : ""}${entry.le !== undefined ? ` le ${entry.le}` : ""}`;

// ---------------------------------------------------------------- saved configuration

export function policyConfigLines(device: BDevice): string[] {
  const lines: string[] = [];
  for (const [name, entries] of Object.entries(device.policy?.prefixLists ?? {})) {
    for (const entry of [...entries].sort((x, y) => x.seq - y.seq)) lines.push(`ip prefix-list ${name} seq ${entry.seq} ${entry.action} ${prefixText(entry)}`);
  }
  for (const [name, entries] of Object.entries(device.policy?.routeMaps ?? {})) {
    for (const entry of [...entries].sort((x, y) => x.seq - y.seq)) {
      lines.push(`route-map ${name} ${entry.action} ${entry.seq}`);
      if (entry.matchPrefixList) lines.push(` match ip address prefix-list ${entry.matchPrefixList}`);
      if (entry.matchTag !== undefined) lines.push(` match tag ${entry.matchTag}`);
      if (entry.setTag !== undefined) lines.push(` set tag ${entry.setTag}`);
      if (entry.localPref !== undefined) lines.push(` set local-preference ${entry.localPref}`);
      if (entry.prepend?.length) lines.push(` set as-path prepend ${entry.prepend.join(" ")}`);
      lines.push("!");
    }
  }
  return lines;
}

export function bgpConfigLines(device: BDevice): string[] {
  const cfg = device.dyn?.bgp;
  if (!cfg) return [];
  const lines = [`router bgp ${cfg.asn}`];
  if (cfg.routerId) lines.push(` bgp router-id ${cfg.routerId}`);
  for (const neighbour of cfg.neighbours) {
    lines.push(` neighbor ${neighbour.ip} remote-as ${neighbour.remoteAs}`);
    if (neighbour.routeMapIn) lines.push(` neighbor ${neighbour.ip} route-map ${neighbour.routeMapIn} in`);
    if (neighbour.routeMapOut) lines.push(` neighbor ${neighbour.ip} route-map ${neighbour.routeMapOut} out`);
  }
  for (const item of cfg.networks) lines.push(` network ${item.network} mask ${item.mask}`);
  lines.push("!");
  return lines;
}
