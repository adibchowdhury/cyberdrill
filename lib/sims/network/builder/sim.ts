import { formatIp, networkOf, parseIp, prefixOf } from "../addressing";
import { isHost, isL3, needsCable, portsOf } from "./catalog";
import { dynamicRoutes } from "./dynroute";
import { arpPasses, deniedDevices } from "./security";
import { effectiveCfg, lagBlocks } from "./lag";
import { inStorm, isErrDisabled, macOf, stpBlocks } from "./stp";
import { parseVlanList } from "./vlanlist";
import { decide } from "./firewall";
import type { BDevice, BuilderState, Cable, Iface, ProbeResult, Proto } from "./types";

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
  if (/^Vlan\d+$/.test(end.port)) {
    const owner = getDevice(state, end.device);
    return !!owner && sviUp(state, owner, Number(end.port.slice(4)));
  }
  if (!linkUpRaw(state, end)) return false;
  const far = otherEnd(cableAt(state, end)!, end);
  // A port that port security shut down (err-disabled) carries no link until it is bounced.
  const tripped = (at: End) => Boolean(getDevice(state, at.device)?.ifaces[at.port]?.psecErr);
  const suspended = (at: End) => lagBlocks(state, getDevice(state, at.device)!, at.port);
  return !isErrDisabled(state, end.device, end.port) && !isErrDisabled(state, far.device, far.port) && !tripped(end) && !tripped(far) && !suspended(end) && !suspended(far);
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
  const cfg = effectiveCfg(state, device, port);
  if (cfg.mode === "trunk") return "trunk";
  if (cfg.mode === "access") return "access";
  const end = { device: device.id, port };
  const cable = cableAt(state, end);
  if (!cable || !linkUp(state, end)) return "access";
  const far = otherEnd(cable, end);
  const farDevice = getDevice(state, far.device);
  if (!farDevice || farDevice.kind !== "switch") return "access";
  const farCfg = effectiveCfg(state, farDevice, far.port);
  if (cfg.nonegotiate || farCfg.nonegotiate) return "access";
  const offers = farCfg.mode === "trunk" || farCfg.mode === "desirable";
  if (cfg.mode === "auto") return offers ? "trunk" : "access";
  return offers || farCfg.mode === "auto" ? "trunk" : "access";
}

/**
 * A switch's VLAN interface (SVI) is up when it is not shut down, its VLAN exists, and at least one
 * port that carries the VLAN (an access port in it, or a trunk) has a working link.
 */
export function sviUp(state: BuilderState, device: BDevice, vlan: number): boolean {
  const cfg = device.ifaces[`Vlan${vlan}`];
  if (device.kind !== "switch" || !cfg || cfg.shutdown) return false;
  if (vlan !== 1 && device.vlans[String(vlan)] === undefined) return false;
  return portsOf("switch").some((port) => {
    const portCfg = effectiveCfg(state, device, port);
    if (portCfg.shutdown || !linkUp(state, { device: device.id, port })) return false;
    return operatingMode(state, device, port) === "trunk" || portCfg.vlan === vlan;
  });
}

/** True when the device forwards packets between its interfaces: routers, firewalls and Layer 3 switches with `ip routing`. */
const forwards = (device: BDevice) => isL3(device.kind) || (device.kind === "switch" && !!device.ipRouting);

/**
 * The devices that share a broadcast domain with `start`: walk the cables, passing through switches
 * only on ports in the same VLAN (or trunks that carry it), stopping at hosts, routers and firewalls.
 */
export function l2Peers(state: BuilderState, start: End): End[] {
  const found: End[] = [];
  if (!linkUp(state, start)) return found;
  // A port in restrict or protect mode drops the frames of an address it does not allow.
  if (deniedDevices(state).has(start.device)) return found;
  const queue: { end: End; vlan: number }[] = [];
  if (/^Vlan\d+$/.test(start.port)) {
    // A switch's own VLAN interface sits in that VLAN on the switch itself.
    queue.push({ end: start, vlan: Number(start.port.slice(4)) });
  } else {
    const first = otherEnd(cableAt(state, start)!, start);
    const firstDevice = getDevice(state, first.device)!;
    if (firstDevice.kind !== "switch") return [first];
    const entry = effectiveCfg(state, firstDevice, first.port);
    // An untagged frame takes the access port's VLAN, or the native VLAN on a trunk.
    const startVlan = operatingMode(state, firstDevice, first.port) === "access" ? entry.vlan : nativeOf(entry);
    // A forwarding loop is a broadcast storm: nothing in the VLAN gets through, ARP included.
    if (inStorm(state, first.device, startVlan) || stpBlocks(state, first.device, first.port, startVlan)) return found;
    queue.push({ end: first, vlan: startVlan });
  }
  const seen = new Set<string>([`${queue[0].end.device}|${queue[0].vlan}`]);
  while (queue.length) {
    const { end, vlan } = queue.shift()!;
    const device = getDevice(state, end.device)!;
    // The switch's own VLAN interface answers for its VLAN, once it has an address.
    if (end.port !== `Vlan${vlan}` && sviUp(state, device, vlan) && ifaceOf(device, `Vlan${vlan}`).ip !== "") found.push({ device: device.id, port: `Vlan${vlan}` });
    for (const port of portsWithConfig(device)) {
      if (port === end.port) continue;
      const cfg = effectiveCfg(state, device, port);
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
      const farCfg = effectiveCfg(state, farDevice, far.port);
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

export type Owner = { device: BDevice; port: string; ip: number; prefix: number; vrf?: string };

/** The addressed, working interfaces of a device. */
export function addressed(device: BDevice): Owner[] {
  const out: Owner[] = [];
  for (const [port, cfg] of Object.entries(device.ifaces)) {
    const ip = parseIp(cfg.ip);
    const prefix = prefixOf(cfg.mask);
    if (ip !== null && prefix !== null) out.push({ device, port, ip, prefix, ...(cfg.vrf ? { vrf: cfg.vrf } : {}) });
  }
  return out;
}

const inNet = (ip: number, owner: Owner) => networkOf(ip, owner.prefix) === networkOf(owner.ip, owner.prefix);

/** Which of this device's interfaces in the routing table `table` (a VRF name, or the global table) is on a network containing `ip`, with a working link. */
function connectedIface(state: BuilderState, device: BDevice, ip: number, table?: string): Owner | null {
  return addressed(device).find((owner) => owner.vrf === table && inNet(ip, owner) && linkUp(state, { device: device.id, port: owner.port })) ?? null;
}

export type Outcome =
  | { kind: "reply"; hops: Hop[]; destination: string; table?: string }
  | { kind: "no-link" }
  | { kind: "no-route"; at: string; atIp: string; hops: Hop[] }
  | { kind: "host-unreachable"; at: string; atIp: string; hops: Hop[] }
  | { kind: "ttl-expired"; at: string; atIp: string; hops: Hop[] }
  | { kind: "blocked"; at: string; hops: Hop[] }
  | { kind: "timeout"; hops: Hop[] };

export type Hop = { device: string; name: string; ip: string };

const MAX_HOPS = 30;

/** Sends a packet from `from` towards `dst`, following the cabling, VLANs, gateways and routes. */
export type SendContext = {
  srcIp?: number;
  /** What the packet carries, for firewall rules. Defaults to ICMP, as a ping. */
  proto?: Proto;
  port?: number;
  /** A reply to a connection the firewall already let through: stateful firewalls pass it. */
  established?: boolean;
  /** A router's own packet: the VRF whose routing table it uses (`ping vrf NAME`). Missing means the global table. */
  vrf?: string;
};

export function send(state: BuilderState, fromId: string, dst: number, ttl = 128, ctx: SendContext = {}): Outcome {
  const origin = getDevice(state, fromId);
  if (!origin) return { kind: "no-link" };
  const hops: Hop[] = [];
  let at = origin;
  const target = dst;
  let ttlLeft = ttl;

  // The routing table the packet is looked up in: a VRF for a packet that arrived on a VRF interface, else the global table.
  let table: string | undefined = isHost(origin.kind) ? undefined : ctx.vrf;

  // Does `at` own the destination address, in the table the packet is in?
  const owns = (device: BDevice, ip: number, inTable?: string) => addressed(device).some((owner) => owner.ip === ip && owner.vrf === inTable);

  // First hop: the source host, router or firewall decides where to send it.
  for (let step = 0; step < MAX_HOPS; step += 1) {
    if (owns(at, target, table)) return { kind: "reply", hops, destination: at.id, table };
    const direct = connectedIface(state, at, target, table);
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
        // Router or firewall: longest matching static route in the packet's table, resolved to a next hop.
        // A VRF has its own static routes and no learned ones; a route with the `global` keyword resolves its next hop in the global table.
        const own = table === undefined ? at.routes : (at.vrfRoutes ?? []).filter((route) => route.vrf === table);
        const statics = own.map((route) => ({ net: parseIp(route.network), prefix: prefixOf(route.mask) ?? (route.mask === "0.0.0.0" ? 0 : null), next: parseIp(route.next), distance: route.distance ?? 1, metric: 0, port: route.port, resolve: table === undefined || route.global ? undefined : table }));
        const learned = table === undefined ? dynamicRoutes(state, at.id).map((route) => ({ net: route.network as number | null, prefix: route.prefix as number | null, next: parseIp(route.next), distance: route.distance, metric: route.metric, port: undefined as string | undefined, resolve: undefined as string | undefined })) : [];
        // The longest prefix wins; between equal prefixes the lower administrative distance (static 1, OSPF 110, RIP 120) wins.
        const candidates = [...statics, ...learned]
          .filter((item) => item.net !== null && item.prefix !== null && item.next !== null && networkOf(target, item.prefix!) === networkOf(item.net!, item.prefix!))
          .sort((x, y) => y.prefix! - x.prefix! || x.distance - y.distance || x.metric - y.metric);
        // A route that names an exit interface leaves by it, whatever table the interface is in, as long as its link is up.
        const exit = (item: (typeof candidates)[number]): Owner | null =>
          item.port ? addressed(at).find((owner) => owner.port === item.port && linkUp(state, { device: at.id, port: owner.port })) ?? null : connectedIface(state, at, item.next!, item.resolve);
        const hit = candidates.find((item) => exit(item));
        if (!hit) return { kind: "no-route", at: at.name, atIp: ingressIp(hops, at), hops };
        via = exit(hit)!;
        nextIp = hit.next!;
      }
    }
    if (!via) return { kind: "timeout", hops };
    if (step === 0 && ctx.srcIp === undefined) ctx.srcIp = via.ip;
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
    if (forwards(next) && !owns(next, target, arrivedOn.vrf)) {
      // A firewall with a rule list checks new traffic passing through; replies to allowed connections go back.
      if (next.rules && !ctx.established && !decide(next.rules, { proto: ctx.proto ?? "icmp", src: ctx.srcIp ?? via.ip, dst: target, port: ctx.port }).allowed) {
        return { kind: "blocked", at: next.name, hops };
      }
      ttlLeft -= 1;
      hops.push({ device: next.id, name: next.name, ip: formatIp(arrivedOn.ip) });
      if (ttlLeft <= 0) return { kind: "ttl-expired", at: next.name, atIp: formatIp(arrivedOn.ip), hops };
    } else if (owns(next, target, arrivedOn.vrf)) {
      hops.push({ device: next.id, name: next.name, ip: formatIp(target) });
      return { kind: "reply", hops, destination: next.id, table: arrivedOn.vrf };
    } else {
      // A host that is not the destination (the gateway was set to a PC) drops it.
      return { kind: "timeout", hops };
    }
    at = next;
    table = arrivedOn.vrf;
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
export function pingResult(state: BuilderState, fromId: string, dst: number, options: { vrf?: string; src?: number } = {}): PingResult {
  const ctx: SendContext = { ...(options.vrf ? { vrf: options.vrf } : {}), ...(options.src !== undefined ? { srcIp: options.src } : {}) };
  const forward = send(state, fromId, dst, 128, ctx);
  const srcIp = ctx.srcIp === undefined ? "" : formatIp(ctx.srcIp);
  if (forward.kind !== "reply" || ctx.srcIp === undefined) return { forward, back: null, ok: false, srcIp };
  const back = send(state, forward.destination, ctx.srcIp, 128, { established: true, ...(forward.table ? { vrf: forward.table } : {}) });
  return { forward, back, ok: back.kind === "reply", srcIp };
}

export type ProbeOutcome = { result: ProbeResult; srcIp: string };

/**
 * A port test from a host: the request has to cross the firewalls' rules, the destination has to be
 * listening, and the reply has to find its way home. A drop anywhere looks the same as silence.
 */
export function probe(state: BuilderState, fromId: string, dst: number, proto: "tcp" | "udp", port: number): ProbeOutcome {
  const ctx: SendContext = { proto, port };
  const forward = send(state, fromId, dst, 128, ctx);
  const srcIp = ctx.srcIp === undefined ? "" : formatIp(ctx.srcIp);
  if (forward.kind !== "reply" || ctx.srcIp === undefined) return { result: "silent", srcIp };
  const back = send(state, forward.destination, ctx.srcIp, 128, { established: true });
  if (back.kind !== "reply") return { result: "silent", srcIp };
  const server = getDevice(state, forward.destination);
  const listening = !!server?.services?.some((service) => service.proto === proto && service.port === port);
  return { result: listening ? "open" : "closed", srcIp };
}

/** Round trip time that grows with the number of routers crossed, so a longer path looks longer. */
export function rtt(result: PingResult, sequence: number) {
  const hops = result.forward.kind === "reply" ? result.forward.hops.length : 0;
  return 1 + hops * 2 + (sequence % 3);
}

export { cableAt, otherEnd };
