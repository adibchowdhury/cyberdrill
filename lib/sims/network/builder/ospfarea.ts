import { formatIp, networkOf, parseIp } from "../addressing";
import { isL3 } from "./catalog";
import type { DynRoute } from "./dynroute";
import { dynamicRoutes, ospfParts, routerId, spf } from "./dynroute";
import { getDevice } from "./sim";
import type { BDevice, BuilderState, OspfArea } from "./types";

/**
 * OSPF areas for the network builder: area types (stub, totally stubby, NSSA), summaries on area borders (`area N range`)
 * and authentication. The routers still share one shortest-path calculation, but what each router is shown follows the
 * rules of its area: a route from another area is `O IA`, a stub area gets a default route instead of external routes (and
 * of inter-area routes too when the border router says `no-summary`), an NSSA carries its own external routes as type 7
 * (`O N2`), and a border router with `area N range` advertises one summary in place of the specific routes.
 */

export type AuthKind = "none" | "simple" | "md5";

export const areaConfig = (device: BDevice, area: string): OspfArea | undefined => device.dyn?.ospf?.areas?.[area];

/** The flag a router's hellos carry for an area: neighbours that disagree on it never become neighbours. */
export function areaFlag(device: BDevice, area: string): "" | "stub" | "nssa" {
  return areaConfig(device, area)?.type ?? "";
}

/** The authentication in force on an interface: its own setting, else the area's, else none. */
export function authOf(device: BDevice, port: string, area: string): AuthKind {
  return device.ifaces[port]?.ospfAuth ?? areaConfig(device, area)?.auth ?? "none";
}

/** Two ends of a link agree on authentication: the same type and the same password, or a matching key ID and key. */
export function authMatches(a: BDevice, aPort: string, aArea: string, b: BDevice, bPort: string, bArea: string): boolean {
  const kind = authOf(a, aPort, aArea);
  if (kind !== authOf(b, bPort, bArea)) return false;
  if (kind === "simple") return (a.ifaces[aPort]?.ospfPassword ?? "") === (b.ifaces[bPort]?.ospfPassword ?? "");
  if (kind === "md5") return (a.ifaces[aPort]?.ospfMd5 ?? []).some((x) => (b.ifaces[bPort]?.ospfMd5 ?? []).some((y) => x.id === y.id && x.key === y.key));
  return true;
}

const areasOf = (device: BDevice) => [...new Set(ospfParts(device).map((part) => part.area))];
const inBackbone = (device: BDevice) => areasOf(device).includes("0");

/** A border router (ABR): it has interfaces in more than one area. */
export const isAbr = (device: BDevice) => areasOf(device).length > 1;

const prefixOfMask = (mask: string) => {
  const value = parseIp(mask);
  return value === null ? null : 32 - Math.log2(((~value) >>> 0) + 1);
};

const covers = (range: { network: string; mask: string }, network: number, prefix: number) => {
  const length = prefixOfMask(range.mask);
  const base = parseIp(range.network);
  return length !== null && base !== null && prefix >= length && networkOf(network, length) === networkOf(base, length);
};

/** Border routers that summarize routes of `area`, with the ranges they advertise. */
function summarizers(state: BuilderState, area: string) {
  const out: { abr: BDevice; range: { network: string; mask: string } }[] = [];
  for (const device of state.devices) {
    if (!isL3(device.kind) || !device.dyn?.ospf || !isAbr(device) || !areasOf(device).includes(area)) continue;
    for (const range of areaConfig(device, area)?.ranges ?? []) out.push({ abr: device, range });
  }
  return out;
}

const newRoute = (base: DynRoute, change: Partial<DynRoute>): DynRoute => ({ ...base, ...change });

/** The OSPF routes a router is shown once its areas, area types and summaries are applied. `routes` is every route it learned. */
export function applyAreas(state: BuilderState, device: BDevice, routes: DynRoute[]): DynRoute[] {
  if (!device.dyn?.ospf) return routes;
  const mine = areasOf(device);
  const backbone = inBackbone(device);
  const home = backbone ? null : mine[0] ?? null;
  const homeType = home ? areaConfig(device, home)?.type : undefined;
  let out: DynRoute[] = [];
  for (const route of routes) {
    if (route.protocol !== "O") {
      out.push(route);
      continue;
    }
    if (route.external) {
      const asbr = route.asbr ? getDevice(state, route.asbr) : undefined;
      const asbrAreas = asbr ? areasOf(asbr) : [];
      // A stub area cannot contain a boundary router: nothing it redistributes is advertised at all.
      if (asbr && asbrAreas.some((area) => areaConfig(asbr, area)?.type === "stub")) continue;
      const inside = !!home && asbrAreas.includes(home);
      if (homeType === "stub") continue;
      if (homeType === "nssa" && !inside) continue;
      out.push(homeType === "nssa" && inside ? newRoute(route, { nssa: true }) : route);
      continue;
    }
    const area = route.area ?? "0";
    out.push(mine.includes(area) ? route : newRoute(route, { ia: true }));
  }
  // Summaries: the specific routes of an area are replaced by the range its border router advertises.
  const areasSeen = new Set(out.filter((route) => route.ia).map((route) => route.area ?? "0"));
  for (const area of areasSeen) {
    for (const { abr, range } of summarizers(state, area)) {
      if (abr.id === device.id || mine.includes(area)) continue;
      const hidden = out.filter((route) => route.ia && route.area === area && covers(range, route.network, route.prefix));
      if (!hidden.length) continue;
      const length = prefixOfMask(range.mask)!;
      const top = hidden.reduce((best, route) => (route.metric > best.metric ? route : best), hidden[0]);
      out = out.filter((route) => !hidden.includes(route));
      out.push(newRoute(top, { network: networkOf(parseIp(range.network)!, length), prefix: length, ia: true, summary: true }));
    }
  }
  // A stub or NSSA area is closed to the routes behind its border router. Totally stubby (`no-summary`) closes inter-area routes too.
  if (home && (homeType === "stub" || homeType === "nssa")) {
    const spfResult = spf(state, device, "ospf");
    const border = state.devices
      .filter((other) => other.id !== device.id && other.dyn?.ospf && isAbr(other) && areasOf(other).includes(home) && spfResult.dist.has(other.id))
      .sort((x, y) => spfResult.dist.get(x.id)! - spfResult.dist.get(y.id)!)[0];
    const config = border ? areaConfig(border, home) : undefined;
    const closed = !!config?.noSummary;
    if (closed) out = out.filter((route) => !(route.protocol === "O" && route.ia));
    const sendsDefault = !!border && (homeType === "stub" || closed || !!config?.defaultOriginate);
    if (sendsDefault && !out.some((route) => route.protocol === "O" && route.prefix === 0)) {
      const hop = spfResult.first.get(border!.id)!;
      const metric = (spfResult.dist.get(border!.id) ?? 0) + 1;
      out.push({ protocol: "O", network: 0, prefix: 0, next: formatIp(hop.next), metric, distance: 110, port: hop.port, ia: homeType === "stub" || closed, nssa: homeType === "nssa" && !closed, def: true });
    }
  }
  return out;
}

/** The discard routes an area border router installs for its summaries (shown in the routing table, never used to forward). */
export function discardLines(device: BDevice): string[] {
  const out: string[] = [];
  if (!device.dyn?.ospf || !isAbr(device)) return out;
  for (const area of Object.keys(device.dyn.ospf.areas ?? {})) {
    for (const range of device.dyn.ospf.areas![area].ranges ?? []) {
      const length = prefixOfMask(range.mask);
      if (length !== null) out.push(`O    ${formatIp(networkOf(parseIp(range.network)!, length))}/${length} [110/1] is a summary, Null0`);
    }
  }
  return out;
}

/** The lines `show ip ospf` prints for the areas of a router. */
export function showOspfAreas(state: BuilderState, device: BDevice, routerId: string): string {
  const ospf = device.dyn?.ospf;
  if (!ospf) return "";
  const lines = [` Routing Process "ospf ${ospf.pid}" with ID ${routerId}`];
  if (isAbr(device)) lines.push(" It is an area border router");
  if (ospf.redistribute?.length) lines.push(" It is an autonomous system boundary router");
  lines.push(` Number of areas in this router is ${areasOf(device).length}`);
  for (const area of areasOf(device)) {
    const cfg = ospf.areas?.[area];
    const label = area === "0" ? "BACKBONE(0)" : area;
    lines.push(`    Area ${label}`);
    lines.push(`        Number of interfaces in this area is ${ospfParts(device).filter((part) => part.area === area).length}`);
    if (cfg?.type === "stub") lines.push(`        It is a stub area${cfg.noSummary ? ", no summary LSA in this area" : ""}`);
    else if (cfg?.type === "nssa") lines.push(`        It is a NSSA area${cfg.noSummary ? ", no summary LSA in this area" : ""}${cfg.defaultOriginate ? ", default-information-originate" : ""}`);
    if (cfg?.auth === "md5") lines.push("        Area has message digest authentication");
    else if (cfg?.auth === "simple") lines.push("        Area has simple password authentication");
    for (const range of cfg?.ranges ?? []) lines.push(`        Area ranges are ${range.network}/${prefixOfMask(range.mask)} Active(1) Advertise`);
  }
  return `${lines.join("\n")}\n`;
}

/** The `area N ...` lines of a `router ospf` section. */
export function areaConfigLines(device: BDevice): string[] {
  const lines: string[] = [];
  const areas = device.dyn?.ospf?.areas ?? {};
  for (const area of Object.keys(areas).sort()) {
    const cfg = areas[area];
    if (cfg.auth) lines.push(` area ${area} authentication${cfg.auth === "md5" ? " message-digest" : ""}`);
    if (cfg.type) lines.push(` area ${area} ${cfg.type}${cfg.defaultOriginate ? " default-information-originate" : ""}${cfg.noSummary ? " no-summary" : ""}`);
    for (const range of cfg.ranges ?? []) lines.push(` area ${area} range ${range.network} ${range.mask}`);
  }
  return lines;
}

/** The interface lines for OSPF authentication. */
export function authInterfaceLines(device: BDevice, port: string): string[] {
  const cfg = device.ifaces[port];
  const lines: string[] = [];
  if (cfg?.ospfAuth === "simple") lines.push(" ip ospf authentication");
  if (cfg?.ospfAuth === "md5") lines.push(" ip ospf authentication message-digest");
  if (cfg?.ospfAuth === "none") lines.push(" ip ospf authentication null");
  if (cfg?.ospfPassword) lines.push(` ip ospf authentication-key ${cfg.ospfPassword}`);
  for (const key of cfg?.ospfMd5 ?? []) lines.push(` ip ospf message-digest-key ${key.id} md5 ${key.key}`);
  return lines;
}

/** `show ip ospf database`: the LSAs this router holds in each of its areas, by type. */
export function showOspfDatabase(state: BuilderState, device: BDevice): string {
  if (!device.dyn?.ospf) return "";
  const reach = spf(state, device, "ospf");
  const table = dynamicRoutes(state, device.id).filter((route) => route.protocol === "O");
  const lines = [`            OSPF Router with ID (${routerId(device)}) (Process ID ${device.dyn.ospf.pid})`];
  for (const area of areasOf(device)) {
    const type = areaConfig(device, area)?.type;
    const routers = state.devices.filter((other) => other.dyn?.ospf && (other.id === device.id || reach.dist.has(other.id)) && areasOf(other).includes(area));
    lines.push("", `                Router Link States (Area ${area})`, "Link ID         ADV Router      Age         Seq#       Checksum");
    for (const other of routers) lines.push(`${routerId(other).padEnd(15)} ${routerId(other).padEnd(15)} ${"41".padEnd(11)} 0x80000003 0x00A1B2`);
    // Summary LSAs: a border router floods them into the area; a totally stubby area gets only the default route.
    const closed = !!(isAbr(device) ? areaConfig(device, area)?.noSummary : state.devices.some((other) => other.id !== device.id && isAbr(other) && areasOf(other).includes(area) && areaConfig(other, area)?.noSummary));
    const summaries = isAbr(device) ? table.filter((route) => !route.external && !route.def && (route.area ?? "0") !== area && !route.summary) : table.filter((route) => route.ia);
    const shown = closed ? table.filter((route) => route.def && route.ia) : summaries;
    if (shown.length || (closed && isAbr(device))) {
      lines.push("", `                Summary Net Link States (Area ${area})`, "Link ID         ADV Router      Age         Seq#       Checksum");
      const rows = closed && isAbr(device) ? ["0.0.0.0"] : shown.map((route) => formatIp(route.network));
      for (const row of rows) lines.push(`${row.padEnd(15)} ${routerId(device).padEnd(15)} ${"22".padEnd(11)} 0x80000001 0x00C3D4`);
    }
    const externals = table.filter((route) => route.external);
    if (type === "nssa") {
      const inside = externals.filter((route) => route.nssa);
      if (inside.length) {
        lines.push("", `                Type-7 AS External Link States (Area ${area})`, "Link ID         ADV Router      Age         Seq#       Checksum Tag");
        for (const route of inside) lines.push(`${formatIp(route.network).padEnd(15)} ${routerId(getDevice(state, route.asbr ?? "") ?? device).padEnd(15)} ${"30".padEnd(11)} 0x80000001 0x00D1E2 0`);
      }
    }
  }
  const outside = dynamicRoutes(state, device.id).filter((route) => route.external && !route.nssa);
  const stubbed = areasOf(device).length > 0 && areasOf(device).every((area) => areaConfig(device, area)?.type);
  if (outside.length && !stubbed) {
    lines.push("", "                Type-5 AS External Link States", "Link ID         ADV Router      Age         Seq#       Checksum Tag");
    for (const route of outside) lines.push(`${formatIp(route.network).padEnd(15)} ${routerId(getDevice(state, route.asbr ?? "") ?? device).padEnd(15)} ${"88".padEnd(11)} 0x80000003 0x00C4D1 0`);
  }
  return `${lines.join("\n")}\n`;
}
