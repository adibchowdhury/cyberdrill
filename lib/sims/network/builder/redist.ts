import { formatIp, networkOf, parseIp } from "../addressing";
import { bgpRoutes, redistributeVerdict } from "./bgp";
import { isL3 } from "./catalog";
import { eigrpNeighbours, eigrpParts, eigrpRoutes } from "./eigrp";
import { baseRoutes, classfulPrefix, ospfParts, OSPF_DISTANCE, spf } from "./dynroute";
import type { DynRoute } from "./dynroute";
import { addressed, getDevice, linkUp } from "./sim";
import type { BDevice, BuilderState, Redistribute } from "./types";

/**
 * Redistribution between OSPF and EIGRP on the boundary routers of the network builder. A boundary router takes the routes it
 * has installed from one protocol, applies the `redistribute` options (the `subnets` keyword, the seed metric, a route map
 * that can match prefixes and tags and set a tag) and advertises the survivors into the other protocol as external routes
 * (`O E2`, `O E1`, `D EX`). Routers in that protocol learn them from the boundary router the way they learn any route. The
 * boundary routers feed each other, so a route can leave one protocol and come back by the other boundary router: that is a
 * redistribution loop, and the tag and prefix filters of the lessons are what stop it.
 */

export const EIGRP_EXTERNAL_DISTANCE = 170;

type Proto = "ospf" | "eigrp";
export type Origin = {
  asbr: string;
  into: Proto;
  network: number;
  prefix: number;
  tag: number;
  metric: number;
  type1: boolean;
  /** The route being redistributed was itself an external route that came from the other protocol: it is on its way back. */
  again: boolean;
};

type Source = { network: number; prefix: number; tag: number; external: boolean };

const key = (network: number, prefix: number) => `${network}/${prefix}`;
const idOf = (device: BDevice, proto: Proto) => (proto === "ospf" ? device.dyn?.ospf?.pid : device.dyn?.eigrp?.asn);
const configs = (device: BDevice, into: Proto): Redistribute[] => (into === "ospf" ? device.dyn?.ospf?.redistribute : device.dyn?.eigrp?.redistribute) ?? [];
const codeOf = (proto: Proto) => (proto === "ospf" ? "O" : "D");

/** The composite EIGRP metric of the five `metric` values: bandwidth (kb/s), delay (tens of microseconds), reliability, load, MTU. */
export function eigrpSeedMetric(bandwidth: number, delay: number) {
  return 256 * (Math.floor(10_000_000 / bandwidth) + delay);
}

/** Hops from one EIGRP router to every router it can reach through neighbours, with the first hop. */
function eigrpHops(state: BuilderState, origin: BDevice) {
  const hops = new Map<string, { count: number; next: number; port: string }>();
  const seen = new Set([origin.id]);
  let front = [{ id: origin.id, first: null as null | { next: number; port: string } }];
  let count = 0;
  while (front.length) {
    count += 1;
    const following: typeof front = [];
    for (const here of front) {
      for (const edge of eigrpNeighbours(state, getDevice(state, here.id)!)) {
        if (seen.has(edge.to)) continue;
        seen.add(edge.to);
        const first = here.first ?? { next: edge.toIp, port: edge.fromPort };
        hops.set(edge.to, { count, ...first });
        following.push({ id: edge.to, first });
      }
    }
    front = following;
  }
  return hops;
}

/** Externals a router learns from the boundary routers' origins in a protocol it runs. */
function received(state: BuilderState, device: BDevice, origins: Origin[]): DynRoute[] {
  const out: DynRoute[] = [];
  const mine = new Set(addressed(device).map((owner) => key(networkOf(owner.ip, owner.prefix), owner.prefix)));
  for (const into of ["ospf", "eigrp"] as Proto[]) {
    if (!device.dyn?.[into]) continue;
    const reach = into === "ospf" ? spf(state, device, "ospf") : null;
    const hops = into === "eigrp" ? eigrpHops(state, device) : null;
    const best = new Map<string, { route: DynRoute; rank: number }>();
    for (const origin of origins) {
      if (origin.into !== into || origin.asbr === device.id) continue;
      const id = key(origin.network, origin.prefix);
      if (mine.has(id)) continue;
      let route: DynRoute;
      let rank: number;
      if (into === "ospf") {
        const dist = reach!.dist.get(origin.asbr);
        const first = reach!.first.get(origin.asbr);
        if (dist === undefined || !first) continue;
        // Type 2 keeps the seed metric across the network; type 1 adds the cost to the boundary router, so the nearer one wins.
        const metric = origin.type1 ? origin.metric + dist : origin.metric;
        route = { protocol: "O", network: origin.network, prefix: origin.prefix, next: formatIp(first.next), metric, distance: device.dyn!.ospf!.distance ?? OSPF_DISTANCE, port: first.port, external: true, tag: origin.tag, type1: origin.type1, asbr: origin.asbr };
        rank = origin.type1 ? metric : metric * 1_000_000 + dist;
      } else {
        const hop = hops!.get(origin.asbr);
        if (!hop) continue;
        route = { protocol: "D", network: origin.network, prefix: origin.prefix, next: formatIp(hop.next), metric: origin.metric + 256 * hop.count, distance: EIGRP_EXTERNAL_DISTANCE, port: hop.port, external: true, tag: origin.tag };
        rank = route.metric;
      }
      const current = best.get(id);
      if (!current || rank < current.rank) best.set(id, { route, rank });
    }
    out.push(...[...best.values()].map((item) => item.route));
  }
  return out;
}

/** What a boundary router has installed from one protocol: its own interfaces in it, what it learned, and the externals it received. */
function sourcesOf(state: BuilderState, asbr: BDevice, from: Proto, origins: Origin[]): Source[] {
  const out: Source[] = [];
  const parts = from === "ospf" ? ospfParts(asbr) : eigrpParts(asbr);
  for (const part of parts) {
    if (!linkUp(state, { device: asbr.id, port: part.port })) continue;
    out.push({ network: networkOf(part.ip, part.prefix), prefix: part.prefix, tag: 0, external: false });
  }
  const learned = [
    ...(asbr.dyn?.bgp ? bgpRoutes(state, asbr) : []),
    ...(asbr.dyn?.eigrp ? eigrpRoutes(state, asbr) : []),
    ...(asbr.dyn?.ospf ? baseRoutes(state, asbr, "ospf") : []),
    ...(asbr.dyn?.rip ? baseRoutes(state, asbr, "rip") : []),
    ...received(state, asbr, origins),
  ];
  // The routing table keeps one route per network: the lowest administrative distance, and the first of equals.
  const installed = new Map<string, DynRoute>();
  for (const route of learned) {
    const id = key(route.network, route.prefix);
    const current = installed.get(id);
    if (!current || route.distance < current.distance) installed.set(id, route);
  }
  for (const route of installed.values()) if (route.protocol === codeOf(from)) out.push({ network: route.network, prefix: route.prefix, tag: route.tag ?? 0, external: !!route.external });
  return out;
}

/** The static routes a router has installed (next hop on a working connected network), apart from the default route. */
function staticSources(state: BuilderState, asbr: BDevice): Source[] {
  const live = addressed(asbr).filter((owner) => linkUp(state, { device: asbr.id, port: owner.port }));
  const out: Source[] = [];
  for (const route of asbr.routes) {
    const next = parseIp(route.next);
    const mask = parseIp(route.mask);
    const network = parseIp(route.network);
    if (next === null || mask === null || network === null || route.network === "0.0.0.0") continue;
    if (!live.some((owner) => networkOf(next, owner.prefix) === networkOf(owner.ip, owner.prefix))) continue;
    out.push({ network, prefix: 32 - Math.log2((~mask >>> 0) + 1), tag: 0, external: false });
  }
  return out;
}

const cache = new WeakMap<BuilderState, Origin[]>();

/** Every route the boundary routers advertise into a protocol, worked out round by round until nothing changes. */
export function redistOrigins(state: BuilderState): Origin[] {
  const hit = cache.get(state);
  if (hit) return hit;
  const asbrs = state.devices.filter((device) => isL3(device.kind) && (configs(device, "ospf").length || configs(device, "eigrp").length));
  let origins: Origin[] = [];
  for (let round = 0; round < 4 && asbrs.length; round++) {
    const next: Origin[] = [];
    for (const asbr of asbrs) {
      for (const into of ["ospf", "eigrp"] as Proto[]) {
        for (const cfg of configs(asbr, into)) {
          const from = cfg.source;
          if (from === "static") {
            if (into !== "ospf" || !asbr.dyn?.ospf) continue;
          } else if (from === into || idOf(asbr, from) !== cfg.id || !asbr.dyn?.[into]) continue;
          for (const src of from === "static" ? staticSources(state, asbr) : sourcesOf(state, asbr, from, origins)) {
            // Without `subnets`, OSPF takes only classful networks. EIGRP and RIP need a seed metric or the routes are not advertised.
            if (into === "ospf" && !cfg.subnets && src.prefix !== classfulPrefix(src.network)) continue;
            const seed = cfg.metric ?? (into === "eigrp" ? asbr.dyn?.eigrp?.defaultMetric?.value : undefined);
            if (into === "eigrp" && seed === undefined) continue;
            const verdict = redistributeVerdict(asbr, cfg.routeMap, src.network, src.prefix, src.tag);
            if (!verdict.permit) continue;
            if (next.some((item) => item.asbr === asbr.id && item.into === into && item.network === src.network && item.prefix === src.prefix)) continue;
            next.push({ asbr: asbr.id, into, network: src.network, prefix: src.prefix, tag: verdict.entry?.setTag ?? cfg.tag ?? src.tag, metric: seed ?? 20, type1: !!cfg.type1, again: src.external });
          }
        }
      }
    }
    const same = JSON.stringify(next) === JSON.stringify(origins);
    origins = next;
    if (same) break;
  }
  cache.set(state, origins);
  return origins;
}

/** The external routes this router learns from the boundary routers. */
export function externalRoutes(state: BuilderState, device: BDevice): DynRoute[] {
  if (!device.dyn?.ospf && !device.dyn?.eigrp) return [];
  const origins = redistOrigins(state);
  return origins.length ? received(state, device, origins) : [];
}

/** Redistributions that send a route back into the protocol it came from (an external route re-advertised by a second boundary router). */
export const feedbackOrigins = (state: BuilderState) => redistOrigins(state).filter((origin) => origin.again);

/** The `redistribute` lines of a `router ospf` or `router eigrp` section. */
export function redistributeLines(items: Redistribute[] | undefined, into: Proto): string[] {
  return (items ?? []).map((item) => {
    const parts = [item.source === "static" ? "redistribute static" : `redistribute ${item.source} ${item.id}`];
    if (into === "ospf") {
      if (item.metric !== undefined) parts.push(`metric ${item.metric}`);
      if (item.type1) parts.push("metric-type 1");
      if (item.subnets) parts.push("subnets");
    } else if (item.metricText) parts.push(`metric ${item.metricText}`);
    if (item.tag !== undefined) parts.push(`tag ${item.tag}`);
    if (item.routeMap) parts.push(`route-map ${item.routeMap}`);
    return ` ${parts.join(" ")}`;
  });
}

/** Turns the five values of `metric <bandwidth> <delay> <reliability> <load> <mtu>` into the composite seed metric. */
export function eigrpMetricFromValues(values: number[]) {
  const [bandwidth, delay, reliability, load, mtu] = values;
  if (values.length !== 5 || bandwidth < 1 || delay < 0 || reliability < 0 || reliability > 255 || load < 1 || load > 255 || mtu < 1) return null;
  return eigrpSeedMetric(bandwidth, delay);
}
