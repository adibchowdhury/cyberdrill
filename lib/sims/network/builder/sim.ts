import { formatIp, networkOf, parseIp, prefixOf } from "../addressing";
import { isHost, isL3, needsCable, portsOf } from "./catalog";
import { arpPasses, deniedDevices } from "./security";
import { inStorm, isErrDisabled, macOf, stpBlocks } from "./stp";
import { parseVlanList } from "./vlanlist";
import type { BDevice, BuilderState, Cable, Iface, Route } from "./types";

/** Everything here reads the learner's topology and answers the way the real network would. */

export const getDevice = (state: BuilderState, id: string) => state.devices.find((device) => device.id === id);

type End = { device: string; port: string };

function cableAt(state: BuilderState, end: End): Cable | undefined {
  return state.cables.find((cable) => (cable.a.device === end.device && cable.a.port === end.port) || (cable.b.device === end.device && cable.b.port === end.port));
}

function otherEnd(cable: Cable, end: End): End {
  return cable.a.device === end.device && cable.a.port === end.port ? cable.b : cable.a;
}

/** Why a cable does not carry a link, or null when it does. */
export function cableFault(state: BuilderState, cable: Cable): string | null {
  const a = getDevice(state, cable.a.device);
  const b = getDevice(state, cable.b.device);
  if (!a || !b) return "A device at one end is missing.";
  if (cable.type === "serial") {
    if (!cable.a.port.startsWith("Serial") || !cable.b.port.startsWith("Serial")) return "A serial cable needs a serial port at both ends.";
    return null;
  }
  if (cable.a.port.startsWith("Serial") || cable.b.port.startsWith("Serial")) return "A serial port needs a serial cable.";
  if (cable.type === "fibre") {
    if (!cable.a.port.startsWith("Gigabit") || !cable.b.port.startsWith("Gigabit")) return "Fibre needs a gigabit port at both ends.";
    return null;
  }
  const wanted = needsCable(a.kind, b.kind);
  if (cable.type !== wanted) return wanted === "crossover" ? "Like devices need a crossover cable (auto-MDIX is off in this lab)." : "Unlike devices need a straight-through cable.";
  return null;
}

/** The interface settings of a port, which exist for every port of every device. */
function ifaceOf(device: BDevice, port: string): Iface {
  return device.ifaces[port] ?? { ip: "", mask: "", shutdown: isL3(device.kind), mode: "access", vlan: 1 };
}

/** True when the cable carries a link: the cable is right and neither end is shut down. */
export function linkUpRaw(state: BuilderState, end: End): boolean {
  const cable = cableAt(state, end);
  if (!cable || cableFault(state, cable)) return false;
  const far = otherEnd(cable, end);
  const here = getDevice(state, end.device);
  const there = getDevice(state, far.device);
  if (!here || !there) return false;
  return !ifaceOf(here, end.port).shutdown && !ifaceOf(there, far.port).shutdown;
}

/** A link that is up, with neither end shut down by BPDU Guard (err-disabled). */
export function linkUp(state: BuilderState, end: End): boolean {
  if (!linkUpRaw(state, end)) return false;
  const far = otherEnd(cableAt(state, end)!, end);
  // A port that port security shut down (err-disabled) carries no link until it is bounced.
  const tripped = (at: End) => Boolean(getDevice(state, at.device)?.ifaces[at.port]?.psecErr);
  return !isErrDisabled(state, end.device, end.port) && !isErrDisabled(state, far.device, far.port) && !tripped(end) && !tripped(far);
}

/** The native VLAN of a trunk port: the VLAN whose frames cross untagged. */
export const nativeOf = (cfg: Iface) => cfg.native ?? 1;

/** True when the trunk port's allowed VLAN list lets the VLAN through. */
export const allows = (cfg: Iface, vlan: number) => cfg.allowed === undefined || (parseVlanList(cfg.allowed) ?? []).includes(vlan);

/**
 * What a switch port really does: `trunk` or `access`. A fixed mode is what it says. A dynamic port
 * (`auto` or `desirable`) becomes a trunk only when the switch at the other end of its cable offers one
 * and neither port has negotiation turned off.
 */
export function operatingMode(state: BuilderState, device: BDevice, port: string): "trunk" | "access" {
  const cfg = ifaceOf(device, port);
  if (cfg.mode === "trunk") return "trunk";
  if (cfg.mode === "access") return "access";
  const end = { device: device.id, port };
  const cable = cableAt(state, end);
  if (!cable || !linkUp(state, end)) return "access";
  const far = otherEnd(cable, end);
  const farDevice = getDevice(state, far.device);
  if (!farDevice || farDevice.kind !== "switch") return "access";
  const farCfg = ifaceOf(farDevice, far.port);
  if (cfg.nonegotiate || farCfg.nonegotiate) return "access";
  const offers = farCfg.mode === "trunk" || farCfg.mode === "desirable";
  if (cfg.mode === "auto") return offers ? "trunk" : "access";
  return offers || farCfg.mode === "auto" ? "trunk" : "access";
}

/**
 * The devices that share a broadcast domain with `start`: walk the cables, passing through switches
 * only on ports in the same VLAN (or trunks that carry it), stopping at hosts, routers and firewalls.
 */
export function l2Peers(state: BuilderState, start: End): End[] {
  const found: End[] = [];
  if (!linkUp(state, start)) return found;
  // A port in restrict or protect mode drops the frames of an address it does not allow.
  if (deniedDevices(state).has(start.device)) return found;
  const first = otherEnd(cableAt(state, start)!, start);
  const firstDevice = getDevice(state, first.device)!;
  if (firstDevice.kind !== "switch") return [first];
  const entry = ifaceOf(firstDevice, first.port);
  // An untagged frame takes the access port's VLAN, or the native VLAN on a trunk.
  const startVlan = operatingMode(state, firstDevice, first.port) === "access" ? entry.vlan : nativeOf(entry);
  const queue: { end: End; vlan: number }[] = [{ end: first, vlan: startVlan }];
  // A forwarding loop is a broadcast storm: nothing in the VLAN gets through, ARP included.
  if (inStorm(state, first.device, startVlan) || stpBlocks(state, first.device, first.port, startVlan)) return found;
  const seen = new Set<string>([`${first.device}|${startVlan}`]);
  while (queue.length) {
    const { end, vlan } = queue.shift()!;
    const device = getDevice(state, end.device)!;
    for (const port of portsWithConfig(device)) {
      if (port === end.port) continue;
      const cfg = ifaceOf(device, port);
      const role = operatingMode(state, device, port);
      if (cfg.shutdown || (role === "access" && cfg.vlan !== vlan) || stpBlocks(state, device.id, port, vlan)) continue;
      const here = { device: device.id, port };
      if (!linkUp(state, here)) continue;
      const far = otherEnd(cableAt(state, here)!, here);
      const farDevice = getDevice(state, far.device)!;
      if (farDevice.kind !== "switch") {
        if (!(far.device === start.device && far.port === start.port) && !deniedDevices(state).has(far.device)) found.push(far);
        continue;
      }
      const farCfg = ifaceOf(farDevice, far.port);
      const farRole = operatingMode(state, farDevice, far.port);
      let next: number | null;
      if (role === "trunk") {
        // The VLAN must be allowed on this trunk and exist on this switch; a frame in the native VLAN leaves untagged.
        if (!allows(cfg, vlan) || device.vlans[String(vlan)] === undefined) continue;
        const tagged = vlan !== nativeOf(cfg);
        if (farRole === "trunk") {
          // The far end reads an untagged frame as its own native VLAN, so a mismatch moves the frame to another VLAN.
          next = tagged ? vlan : nativeOf(farCfg);
          if (tagged && !allows(farCfg, vlan)) continue;
          if (farDevice.vlans[String(next)] === undefined) continue;
        } else next = tagged ? (farCfg.vlan === vlan ? vlan : null) : farCfg.vlan;
      } else next = farRole === "access" ? farCfg.vlan : nativeOf(farCfg);
      if (next === null || stpBlocks(state, far.device, far.port, next)) continue;
      const key = `${far.device}|${next}`;
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ end: far, vlan: next });
    }
  }
  return found;
}

function portsWithConfig(device: BDevice) {
  return portsOf(device.kind);
}

export type Owner = { device: BDevice; port: string; ip: number; prefix: number };

/** The addressed, working interfaces of a device. */
export function addressed(device: BDevice): Owner[] {
  const out: Owner[] = [];
  for (const [port, cfg] of Object.entries(device.ifaces)) {
    const ip = parseIp(cfg.ip);
    const prefix = prefixOf(cfg.mask);
    if (ip !== null && prefix !== null) out.push({ device, port, ip, prefix });
  }
  return out;
}

const inNet = (ip: number, owner: Owner) => networkOf(ip, owner.prefix) === networkOf(owner.ip, owner.prefix);

/** Which of this device's interfaces is on a network containing `ip`, with a working link. */
export function connectedIface(state: BuilderState, device: BDevice, ip: number): Owner | null {
  return addressed(device).find((owner) => inNet(ip, owner) && linkUp(state, { device: device.id, port: owner.port })) ?? null;
}

export const routeAd = (route: Route) => route.ad ?? (route.source === "ospf" ? 110 : 1);
export const routeMetric = (route: Route) => route.metric ?? 0;

export type Candidate = { route: Route; net: number; prefix: number; next: number };

/**
 * A route is installed only when its next hop is on a working connected network and, for a learned route, the
 * neighbour that owns the next hop address is still answering.
 */
export function installed(state: BuilderState, device: BDevice): Candidate[] {
  const out: Candidate[] = [];
  for (const route of device.routes) {
    const net = parseIp(route.network);
    const prefix = prefixOf(route.mask) ?? (route.mask === "0.0.0.0" ? 0 : null);
    const next = parseIp(route.next);
    if (net === null || prefix === null || next === null || !connectedIface(state, device, next)) continue;
    if (route.source === "ospf") {
      const alive = state.devices.some((other) => other.id !== device.id && isL3(other.kind) && addressed(other).some((owner) => owner.ip === next && !other.ifaces[owner.port].shutdown && linkUp(state, { device: other.id, port: owner.port })));
      if (!alive) continue;
    }
    out.push({ route, net, prefix, next });
  }
  return out;
}

/** Of the installed routes, the one for each prefix that wins: lowest distance, then lowest metric. */
export function winners(state: BuilderState, device: BDevice): Candidate[] {
  const best = new Map<string, Candidate>();
  for (const item of installed(state, device)) {
    const key = `${item.net}/${item.prefix}`;
    const have = best.get(key);
    if (!have || routeAd(item.route) < routeAd(have.route) || (routeAd(item.route) === routeAd(have.route) && routeMetric(item.route) < routeMetric(have.route))) best.set(key, item);
  }
  return [...best.values()];
}

/** The route a router or firewall uses for a destination: longest prefix first, then distance, then metric. */
export function bestRoute(state: BuilderState, device: BDevice, dst: number): Candidate | null {
  const matching = winners(state, device).filter((item) => networkOf(dst, item.prefix) === networkOf(item.net, item.prefix));
  matching.sort((x, y) => y.prefix - x.prefix);
  return matching[0] ?? null;
}

export type Outcome =
  | { kind: "reply"; hops: Hop[]; destination: string }
  | { kind: "no-link" }
  | { kind: "no-route"; at: string; atIp: string; hops: Hop[] }
  | { kind: "host-unreachable"; at: string; atIp: string; hops: Hop[] }
  | { kind: "ttl-expired"; at: string; atIp: string; hops: Hop[] }
  | { kind: "timeout"; hops: Hop[] };

export type Hop = { device: string; name: string; ip: string };

const MAX_HOPS = 30;

/** Sends a packet from `from` towards `dst`, following the cabling, VLANs, gateways and routes. */
export function send(state: BuilderState, fromId: string, dst: number, ttl = 128, ctx: { srcIp?: number } = {}): Outcome {
  const origin = getDevice(state, fromId);
  if (!origin) return { kind: "no-link" };
  const hops: Hop[] = [];
  let at = origin;
  const target = dst;
  let ttlLeft = ttl;

  // Does `at` own the destination address?
  const owns = (device: BDevice, ip: number) => addressed(device).some((owner) => owner.ip === ip);

  // First hop: the source host, router or firewall decides where to send it.
  for (let step = 0; step < MAX_HOPS; step += 1) {
    if (owns(at, target)) return { kind: "reply", hops, destination: at.id };
    const direct = connectedIface(state, at, target);
    let via: Owner | null = direct;
    let nextIp = target;
    if (!direct) {
      if (isHost(at.kind)) {
        const gw = parseIp(at.gateway);
        const nic = addressed(at)[0];
        if (!nic || !linkUp(state, { device: at.id, port: nic.port })) return at === origin ? { kind: "no-link" } : { kind: "timeout", hops };
        if (gw === null || !inNet(gw, nic)) return at === origin ? { kind: "no-link" } : { kind: "timeout", hops };
        via = nic;
        nextIp = gw;
      } else {
        // Router or firewall: the best installed route (longest prefix, then lowest distance, then lowest metric).
        const hit = bestRoute(state, at, target);
        if (!hit) return { kind: "no-route", at: at.name, atIp: ingressIp(hops, at), hops };
        via = connectedIface(state, at, hit.next)!;
        nextIp = hit.next;
      }
    }
    if (!via) return { kind: "timeout", hops };
    if (step === 0) ctx.srcIp = via.ip;
    // ARP: the next hop must answer on the same broadcast domain.
    const peers = l2Peers(state, { device: at.id, port: via.port });
    // Who answers the ARP request: the owner of the address, or a spoofer claiming it. Dynamic ARP Inspection
    // drops the request or an answer whose address and MAC the switch cannot vouch for.
    const wanted = formatIp(nextIp);
    const askerOk = arpPasses(state, { device: at.id, port: via.port }, formatIp(via.ip), macOf(state, at));
    const claimants = peers
      .map((end) => ({ end, device: getDevice(state, end.device)! }))
      .filter((item) => item.device.spoofs === wanted || addressed(item.device).some((owner) => owner.port === item.end.port && owner.ip === nextIp))
      .sort((x, y) => Number(y.device.spoofs === wanted) - Number(x.device.spoofs === wanted));
    const neighbour = askerOk ? claimants.find((item) => arpPasses(state, item.end, wanted, macOf(state, item.device))) : undefined;
    if (!neighbour) {
      return { kind: "host-unreachable", at: at.name, atIp: formatIp(via.ip), hops };
    }
    const next = neighbour.device;
    const arrivedOn = addressed(next).find((owner) => owner.port === neighbour.end.port)!;
    if (next.id === at.id) return { kind: "timeout", hops };
    // A router or firewall that receives the packet and does not own it forwards it, using up one hop of its time to live.
    if (isL3(next.kind) && !owns(next, target)) {
      ttlLeft -= 1;
      hops.push({ device: next.id, name: next.name, ip: formatIp(arrivedOn.ip) });
      if (ttlLeft <= 0) return { kind: "ttl-expired", at: next.name, atIp: formatIp(arrivedOn.ip), hops };
    } else if (owns(next, target)) {
      hops.push({ device: next.id, name: next.name, ip: formatIp(target) });
      return { kind: "reply", hops, destination: next.id };
    } else {
      // A host that is not the destination (the gateway was set to a PC) drops it.
      return { kind: "timeout", hops };
    }
    at = next;
  }
  return { kind: "timeout", hops };
}

function ingressIp(hops: Hop[], at: BDevice) {
  const hop = hops.find((item) => item.device === at.id);
  if (hop) return hop.ip;
  const first = addressed(at)[0];
  return first ? formatIp(first.ip) : "";
}

export type PingResult = { forward: Outcome; back: Outcome | null; ok: boolean; srcIp: string };

/** A ping needs the request to arrive and the reply to find its way home. */
export function pingResult(state: BuilderState, fromId: string, dst: number): PingResult {
  const ctx: { srcIp?: number } = {};
  const forward = send(state, fromId, dst, 128, ctx);
  const srcIp = ctx.srcIp === undefined ? "" : formatIp(ctx.srcIp);
  if (forward.kind !== "reply" || ctx.srcIp === undefined) return { forward, back: null, ok: false, srcIp };
  const back = send(state, forward.destination, ctx.srcIp);
  return { forward, back, ok: back.kind === "reply", srcIp };
}

/** Round trip time that grows with the number of routers crossed, so a longer path looks longer. */
export function rtt(result: PingResult, sequence: number) {
  const hops = result.forward.kind === "reply" ? result.forward.hops.length : 0;
  return 1 + hops * 2 + (sequence % 3);
}

export { cableAt, otherEnd };
