import { isHost, isL3 } from "./catalog";
import { getDevice, l2Peers, linkUp } from "./sim";
import type { Outcome } from "./sim";
import type { BDevice, BuilderState } from "./types";

/**
 * IPv6 for the network builder: address text, Router Advertisements, SLAAC and ping.
 * Addresses are 128-bit numbers (BigInt) while they are worked on and text when they are stored.
 */

const ZERO = BigInt(0);
const ONE = BigInt(1);
const MASK128 = (ONE << BigInt(128)) - ONE;

/** Text to a 128-bit number, or null. Accepts `::` once, no embedded IPv4, and ignores a `%zone` suffix. */
export function parseIp6(text: string): bigint | null {
  const bare = text.trim().split("%")[0];
  if (!bare || !/^[0-9a-fA-F:]+$/.test(bare) || bare.includes(":::")) return null;
  const halves = bare.split("::");
  if (halves.length > 2) return null;
  const take = (part: string) => (part === "" ? [] : part.split(":"));
  const head = take(halves[0]);
  const tail = halves.length === 2 ? take(halves[1]) : [];
  const groups = halves.length === 2 ? [...head, ...Array(8 - head.length - tail.length).fill("0"), ...tail] : head;
  if (halves.length === 2 && head.length + tail.length > 7) return null;
  if (groups.length !== 8 || groups.some((group) => !/^[0-9a-fA-F]{1,4}$/.test(group))) return null;
  return groups.reduce((total, group) => (total << BigInt(16)) | BigInt(parseInt(group, 16)), ZERO);
}

/** A number to the shortest correct text (RFC 5952): lower case, leading zeros dropped, the longest run of zero groups as `::`. */
export function formatIp6(value: bigint): string {
  const groups = Array.from({ length: 8 }, (_, index) => Number((value >> BigInt((7 - index) * 16)) & BigInt(0xffff)));
  let best = { start: -1, length: 0 };
  for (let index = 0; index < 8; ) {
    if (groups[index] !== 0) {
      index += 1;
      continue;
    }
    let end = index;
    while (end < 8 && groups[end] === 0) end += 1;
    if (end - index > best.length) best = { start: index, length: end - index };
    index = end;
  }
  const text = (list: number[]) => list.map((group) => group.toString(16)).join(":");
  if (best.length < 2) return text(groups);
  return `${text(groups.slice(0, best.start))}::${text(groups.slice(best.start + best.length))}`;
}

/** `2001:db8:4a10::1/64` to its parts, or null. */
export function parsePrefix6(text: string): { ip: bigint; length: number } | null {
  const match = /^([0-9a-fA-F:]+)\/(\d{1,3})$/.exec(text.trim());
  if (!match) return null;
  const ip = parseIp6(match[1]);
  const length = Number(match[2]);
  return ip === null || length > 128 ? null : { ip, length };
}

export function networkOf6(ip: bigint, length: number): bigint {
  if (length === 0) return ZERO;
  const mask = (MASK128 << BigInt(128 - length)) & MASK128;
  return ip & mask;
}

export const sameNet6 = (a: bigint, b: bigint, length: number) => networkOf6(a, length) === networkOf6(b, length);

export const isLinkLocal6 = (ip: bigint) => sameNet6(ip, parseIp6("fe80::")!, 10);

/** The zone of the host's one adapter, as `ipconfig` shows it. */
export const ZONE = "12";

/** A stable 64-bit interface identifier for a device and port, standing in for the MAC-based or random one. */
function interfaceId(seed: string): bigint {
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (const char of seed) {
    a = Math.imul(a ^ char.charCodeAt(0), 0x01000193) >>> 0;
    b = Math.imul(b + char.charCodeAt(0), 0x85ebca6b) >>> 0;
  }
  // Clear the universal/local bit position the way a locally generated identifier does.
  return ((BigInt(a) << BigInt(32)) | BigInt(b)) & ~(BigInt(2) << BigInt(56)) & MASK128;
}

export const linkLocalOf = (device: BDevice, port: string): bigint => parseIp6("fe80::")! | interfaceId(`${device.id}|${port}`);

/** The addresses configured on a router or firewall interface that count (a shut interface has none). */
export function ifaceAddresses6(device: BDevice, port: string): { ip: bigint; length: number }[] {
  const cfg = device.ifaces[port];
  if (!cfg?.ip6 || cfg.shutdown) return [];
  return cfg.ip6.map(parsePrefix6).filter((item): item is { ip: bigint; length: number } => item !== null);
}

export type Advert = { router: BDevice; port: string; routerEnd: { device: string; port: string }; prefixes: bigint[] };

/**
 * The Router Advertisement a host hears: the first router or firewall on its broadcast domain that routes IPv6,
 * has not suppressed advertisements on that interface and advertises at least one /64 prefix. Hosts only
 * build addresses from a /64 prefix, so any other length is advertised for nothing.
 */
export function advertFor(state: BuilderState, host: BDevice): Advert | null {
  if (!isHost(host.kind)) return null;
  for (const end of l2Peers(state, { device: host.id, port: "Ethernet0" })) {
    const router = getDevice(state, end.device);
    if (!router || !isL3(router.kind) || !router.ipv6Routing || router.ifaces[end.port]?.raSuppress) continue;
    const prefixes = ifaceAddresses6(router, end.port)
      .filter((item) => item.length === 64)
      .map((item) => networkOf6(item.ip, 64));
    if (prefixes.length) return { router, port: end.port, routerEnd: end, prefixes };
  }
  return null;
}

/** The global addresses a host built for itself with SLAAC. */
export function slaacAddresses(state: BuilderState, host: BDevice): bigint[] {
  const advert = advertFor(state, host);
  if (!advert || !linkUp(state, { device: host.id, port: "Ethernet0" })) return [];
  return advert.prefixes.map((prefix) => prefix | interfaceId(`${host.id}|slaac`));
}

/** Every global address a device answers to. */
function owned(state: BuilderState, device: BDevice): bigint[] {
  if (isHost(device.kind)) return slaacAddresses(state, device);
  return Object.keys(device.ifaces).flatMap((port) => ifaceAddresses6(device, port).map((item) => item.ip));
}

/** The neighbour on the cable's broadcast domain that owns `ip` (global address, or link-local when asked). */
function neighbourOwning(state: BuilderState, at: BDevice, port: string, ip: bigint): { device: BDevice; port: string } | null {
  for (const end of l2Peers(state, { device: at.id, port })) {
    const device = getDevice(state, end.device);
    if (!device) continue;
    const here = isLinkLocal6(ip) ? linkLocalOf(device, end.port) === ip : isHost(device.kind) ? owned(state, device).includes(ip) : ifaceAddresses6(device, end.port).some((item) => item.ip === ip);
    if (here) return { device, port: end.port };
  }
  return null;
}

const label = (state: BuilderState, device: BDevice, port: string) => {
  const global = ifaceAddresses6(device, port)[0]?.ip;
  return formatIp6(global ?? linkLocalOf(device, port));
};

/** Sends a packet from a host, router or firewall: SLAAC and the advertised gateway for hosts, connected prefixes for routers. */
export function send6(state: BuilderState, fromId: string, dst: bigint, ctx: { src?: bigint } = {}): Outcome {
  const origin = getDevice(state, fromId);
  if (!origin) return { kind: "no-link" };
  const hops: { device: string; name: string; ip: string }[] = [];
  let at = origin;
  if (!isLinkLocal6(dst) && owned(state, origin).includes(dst)) {
    ctx.src = dst;
    return { kind: "reply", hops, destination: origin.id };
  }
  if (isHost(origin.kind)) {
    if (!linkUp(state, { device: origin.id, port: "Ethernet0" })) return { kind: "no-link" };
    const advert = advertFor(state, origin);
    const mine = slaacAddresses(state, origin);
    if (isLinkLocal6(dst)) {
      ctx.src = linkLocalOf(origin, "Ethernet0");
      const hit = neighbourOwning(state, origin, "Ethernet0", dst);
      if (!hit) return { kind: "host-unreachable", at: origin.name, atIp: formatIp6(ctx.src), hops };
      return { kind: "reply", hops, destination: hit.device.id };
    }
    if (!advert || !mine.length) return { kind: "no-link" };
    ctx.src = mine[0];
    // On the same /64: no router is involved.
    if (advert.prefixes.some((prefix) => sameNet6(prefix, dst, 64))) {
      const hit = neighbourOwning(state, origin, "Ethernet0", dst);
      if (!hit) return { kind: "host-unreachable", at: origin.name, atIp: formatIp6(mine[0]), hops };
      return { kind: "reply", hops, destination: hit.device.id };
    }
    // Otherwise the default gateway the advertisement named: the router's link-local address.
    at = advert.router;
    hops.push({ device: at.id, name: at.name, ip: label(state, at, advert.port) });
  }
  // A link-local destination is only ever one link away: look on each working port.
  if (isLinkLocal6(dst) && !isHost(origin.kind)) {
    for (const port of Object.keys(at.ifaces)) {
      if (!linkUp(state, { device: at.id, port })) continue;
      const hit = neighbourOwning(state, at, port, dst);
      if (hit) {
        ctx.src ??= linkLocalOf(at, port);
        return { kind: "reply", hops, destination: hit.device.id };
      }
    }
    return { kind: "host-unreachable", at: at.name, atIp: formatIp6(linkLocalOf(at, Object.keys(at.ifaces)[0])), hops };
  }
  // A router or firewall: it owns the address, or one of its connected prefixes holds it.
  if (owned(state, at).includes(dst)) {
    ctx.src ??= dst;
    return { kind: "reply", hops, destination: at.id };
  }
  const fallback = hops[0]?.ip ?? formatIp6(linkLocalOf(at, Object.keys(at.ifaces)[0]));
  if (!at.ipv6Routing) return { kind: "no-route", at: at.name, atIp: fallback, hops };
  for (const port of Object.keys(at.ifaces)) {
    const connected = ifaceAddresses6(at, port).find((item) => sameNet6(item.ip, dst, item.length));
    if (!connected || !linkUp(state, { device: at.id, port })) continue;
    ctx.src ??= connected.ip;
    const hit = neighbourOwning(state, at, port, dst);
    if (!hit) return { kind: "host-unreachable", at: at.name, atIp: formatIp6(connected.ip), hops };
    return { kind: "reply", hops, destination: hit.device.id };
  }
  return { kind: "no-route", at: at.name, atIp: fallback, hops };
}

export type Ping6Result = { forward: Outcome; back: Outcome | null; ok: boolean; src: bigint | undefined };

/** A ping needs the request to arrive and the reply to find its way back to the sender's address. */
export function ping6(state: BuilderState, fromId: string, dst: bigint): Ping6Result {
  const ctx: { src?: bigint } = {};
  const forward = send6(state, fromId, dst, ctx);
  if (forward.kind !== "reply" || ctx.src === undefined) return { forward, back: null, ok: false, src: ctx.src };
  const backCtx: { src?: bigint } = {};
  const back = send6(state, forward.destination, ctx.src, backCtx);
  return { forward, back, ok: back.kind === "reply", src: ctx.src };
}

