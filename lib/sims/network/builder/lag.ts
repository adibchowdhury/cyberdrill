import { portsOf, shortPort } from "./catalog";
import { cableAt, getDevice, linkUpRaw, otherEnd } from "./sim";
import type { BDevice, BuilderState, Iface } from "./types";

/**
 * Link aggregation (EtherChannel) for the network builder.
 *
 * Nothing is stored except what the learner typed: `channel-group` on member ports, `speed`, the
 * Port-channel interface settings and `port-channel load-balance`. Which members really bundle is worked
 * out here from both ends of every cable, the way the switches would agree it: modes that can negotiate,
 * the same partner switch, the same speed. A member is `P` (bundled), `I` (stand-alone), `s` (suspended)
 * or `D` (down). Only bundled members carry traffic, and they share the Port-channel's settings.
 */

export type MemberFlag = "P" | "I" | "s" | "D";
export type Member = { port: string; flag: MemberFlag; speed: number; reason: string | null };
export type Group = {
  device: string;
  group: number;
  name: string;
  protocol: "LACP" | "NONE";
  members: Member[];
  /** The switch at the other end of the bundled members, when there is one. */
  peer: string | null;
  /** Bandwidth of the bundled members, in Mb/s. */
  speed: number;
};

export const channelName = (group: number) => `Port-channel${group}`;
export const defaultSpeed = (port: string) => (port.startsWith("Gigabit") ? 1000 : 100);
export const speedOf = (cfg: Iface | undefined, port: string) => cfg?.speed ?? defaultSpeed(port);
export const speedText = (mbps: number) => `${mbps}M`;
const blank = (): Iface => ({ ip: "", mask: "", shutdown: false, mode: "access", vlan: 1 });

const cache = new WeakMap<BuilderState, Map<string, Group[]>>();
const anyChannel = new WeakMap<BuilderState, boolean>();

const hasChannels = (state: BuilderState) => {
  let found = anyChannel.get(state);
  if (found === undefined) {
    found = state.devices.some((device) => device.kind === "switch" && Object.values(device.ifaces).some((cfg) => cfg.channel));
    anyChannel.set(state, found);
  }
  return found;
};

/** Every channel group of a switch, with the state of each member. */
export function groupsOf(state: BuilderState, device: BDevice): Group[] {
  if (device.kind !== "switch" || !hasChannels(state)) return [];
  let perDevice = cache.get(state);
  if (!perDevice) cache.set(state, (perDevice = new Map()));
  const known = perDevice.get(device.id);
  if (known) return known;
  const result = computeGroups(state, device);
  perDevice.set(device.id, result);
  return result;
}

function computeGroups(state: BuilderState, device: BDevice): Group[] {
  const numbers = [...new Set(portsOf("switch").map((port) => device.ifaces[port]?.channel?.group).filter((n): n is number => n !== undefined))].sort((a, b) => a - b);
  return numbers.map((number) => {
    const ports = portsOf("switch").filter((port) => device.ifaces[port]?.channel?.group === number);
    const members: Member[] = ports.map((port) => ({ port, flag: "I" as MemberFlag, speed: speedOf(device.ifaces[port], port), reason: null }));
    const far = new Map<string, { device: BDevice; port: string; group: number; mode: string } | null>();
    const candidates: Member[] = [];
    for (const member of members) {
      const here = { device: device.id, port: member.port };
      const cfg = device.ifaces[member.port];
      if (!linkUpRaw(state, here)) {
        member.flag = "D";
        member.reason = "the port is down or has no working cable";
        continue;
      }
      const end = otherEnd(cableAt(state, here)!, here);
      const farDevice = getDevice(state, end.device);
      const farCh = farDevice?.kind === "switch" && !farDevice.unmanaged ? farDevice.ifaces[end.port]?.channel : undefined;
      if (!farDevice || !farCh) {
        member.reason = "the other end of the cable is not in a channel group";
        far.set(member.port, null);
        continue;
      }
      far.set(member.port, { device: farDevice, port: end.port, group: farCh.group, mode: farCh.mode });
      const mine = cfg.channel!.mode;
      const theirs = farCh.mode;
      const lacp = (mode: string) => mode === "active" || mode === "passive";
      const compatible = (mine === "on" && theirs === "on") || (lacp(mine) && lacp(theirs) && (mine === "active" || theirs === "active"));
      if (!compatible) {
        member.reason = mine === "passive" && theirs === "passive" ? "both ends are passive, so neither sends LACP" : `mode ${mine} here does not match mode ${theirs} at the other end`;
        continue;
      }
      candidates.push(member);
    }
    // The members must all reach the same switch and the same channel group there.
    if (candidates.length) {
      const first = far.get(candidates[0].port)!;
      for (const member of [...candidates]) {
        const other = far.get(member.port)!;
        if (other.device.id !== first.device.id || other.group !== first.group) {
          member.flag = "s";
          member.reason = `it goes to ${other.device.name}, not ${first.device.name}`;
          candidates.splice(candidates.indexOf(member), 1);
        }
      }
    }
    // Speed: a member must run at the same speed as the far port and as the rest of the bundle.
    const speeds = candidates.filter((member) => {
      const other = far.get(member.port)!;
      const otherSpeed = speedOf(other.device.ifaces[other.port], other.port);
      if (otherSpeed !== member.speed) {
        member.flag = "s";
        member.reason = `speed of ${shortPort(member.port)} is ${speedText(member.speed)}, the far port is ${speedText(otherSpeed)}`;
        return false;
      }
      return true;
    });
    if (speeds.length) {
      const counts = new Map<number, number>();
      for (const member of speeds) counts.set(member.speed, (counts.get(member.speed) ?? 0) + 1);
      const reference = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
      const anchor = speeds.find((member) => member.speed === reference)!;
      for (const member of speeds) {
        if (member.speed === reference) member.flag = "P";
        else {
          member.flag = "s";
          member.reason = `speed of ${shortPort(member.port)} is ${speedText(member.speed)}, ${shortPort(anchor.port)} is ${speedText(anchor.speed)}`;
        }
      }
    }
    const bundled = members.filter((member) => member.flag === "P");
    const peerPort = bundled.length ? far.get(bundled[0].port) : null;
    const lacpOn = bundled.length > 0 && ["active", "passive"].includes(device.ifaces[bundled[0].port].channel!.mode);
    return {
      device: device.id,
      group: number,
      name: channelName(number),
      protocol: lacpOn ? "LACP" : "NONE",
      members,
      peer: peerPort ? peerPort.device.id : null,
      speed: bundled.reduce((total, member) => total + member.speed, 0),
    } as Group;
  });
}

/** The channel group a port belongs to, with the member entry for the port. */
export function memberOf(state: BuilderState, device: BDevice, port: string): { group: Group; member: Member } | null {
  const number = device.ifaces[port]?.channel?.group;
  if (number === undefined) return null;
  const group = groupsOf(state, device).find((item) => item.group === number);
  const member = group?.members.find((item) => item.port === port);
  return group && member ? { group, member } : null;
}

/** True when the port is bundled at both ends: only then does it carry the bundle's traffic. */
function bundledBothEnds(state: BuilderState, device: BDevice, port: string) {
  const mine = memberOf(state, device, port);
  if (!mine || mine.member.flag !== "P") return false;
  const cable = cableAt(state, { device: device.id, port });
  if (!cable) return false;
  const end = otherEnd(cable, { device: device.id, port });
  const farDevice = getDevice(state, end.device);
  const theirs = farDevice ? memberOf(state, farDevice, end.port) : null;
  return Boolean(theirs && theirs.member.flag === "P");
}

/** A suspended member, or one whose partner would not bundle it, carries nothing. */
export function lagBlocks(state: BuilderState, device: BDevice, port: string) {
  if (!hasChannels(state)) return false;
  const mine = memberOf(state, device, port);
  if (!mine) return false;
  if (mine.member.flag === "s") return true;
  if (mine.member.flag === "P") return !bundledBothEnds(state, device, port);
  return false;
}

/** The settings a port really uses: a bundled member follows its Port-channel interface. */
export function effectiveCfg(state: BuilderState, device: BDevice, port: string): Iface {
  const own = device.ifaces[port] ?? blank();
  if (!own.channel || !hasChannels(state) || !bundledBothEnds(state, device, port)) return own;
  return { ...(device.ifaces[channelName(own.channel.group)] ?? blank()), shutdown: own.shutdown };
}

/** The one member that stands for the bundle in spanning tree: the first bundled port by name order. */
export function lagPrimary(state: BuilderState, device: BDevice, port: string): string {
  if (!hasChannels(state) || !bundledBothEnds(state, device, port)) return port;
  const found = memberOf(state, device, port)!;
  return found.group.members.find((member) => member.flag === "P" && bundledBothEnds(state, device, member.port))?.port ?? port;
}

// ---------------------------------------------------------------- the hash

export const METHODS = ["src-mac", "dst-mac", "src-dst-mac", "src-ip", "dst-ip", "src-dst-ip"] as const;
export const DEFAULT_METHOD = "src-mac";
export const methodOf = (device: BDevice) => device.lag?.loadBalance ?? DEFAULT_METHOD;
export const usesIp = (method: string) => method.endsWith("ip");

const lastByte = (text: string, kind: "ip" | "mac") => {
  if (kind === "ip") return Number(text.split(".")[3]) & 0xff;
  return parseInt(text.replace(/[^0-9a-f]/gi, "").slice(-2), 16) & 0xff;
};

/** The bundled member a flow would use. The sum is simplified: low-order bits of the hashed fields, modulo the member count. */
export function selectMember(device: BDevice, group: Group, kind: "ip" | "mac", src: string, dst: string): string | null {
  const bundled = group.members.filter((member) => member.flag === "P");
  if (!bundled.length) return null;
  const method = methodOf(device);
  const a = lastByte(src, kind);
  const b = lastByte(dst, kind);
  const value = method.startsWith("src-dst") ? a ^ b : method.startsWith("src") ? a : b;
  return bundled[value % bundled.length].port;
}

// ---------------------------------------------------------------- show output

const flagText = (member: Member) => `${shortPort(member.port)}(${member.flag})`;

export function showSummary(state: BuilderState, device: BDevice): string {
  const groups = groupsOf(state, device);
  const lines = [
    "Flags:  D - down        P - bundled in port-channel",
    "        I - stand-alone s - suspended",
    "        H - Hot-standby (LACP only)",
    "        R - Layer3      S - Layer2",
    "        U - in use      f - failed to allocate aggregator",
    "",
    `Number of channel-groups in use: ${groups.length}`,
    `Number of aggregators:           ${groups.length}`,
    "",
    "Group  Port-channel  Protocol    Ports",
    "------+-------------+-----------+----------------------------------------------",
  ];
  for (const group of groups) {
    const up = group.members.some((member) => member.flag === "P");
    const protocol = group.protocol === "LACP" ? "LACP" : "-";
    lines.push(`${String(group.group).padEnd(7)}${`Po${group.group}(${up ? "SU" : "SD"})`.padEnd(14)}${protocol.padEnd(12)}${group.members.map(flagText).join("  ")}`);
  }
  return `${lines.join("\n")}\n`;
}

export function showPortChannel(state: BuilderState, device: BDevice, number: number): string {
  const group = groupsOf(state, device).find((item) => item.group === number);
  if (!group) return `% Port-channel${number} does not exist.\n`;
  const lines = [`                Port-channel${number}`, `Number of ports = ${group.members.length}`, `Protocol   =   ${group.protocol === "LACP" ? "LACP" : "-"}`, `Bandwidth = ${group.speed} Mb/s`, "", "Ports in the group:", "-------------------"];
  for (const member of group.members) {
    const status = { P: "Port in Bundle", I: "Stand-alone", s: "Suspended", D: "Down" }[member.flag];
    lines.push(`Port: ${shortPort(member.port)}`, `  Port state    = ${status}${member.reason ? ` (${member.reason})` : ""}`, `  Speed         = ${speedText(member.speed)}`, `  Channel group = ${number}   Mode = ${device.ifaces[member.port].channel!.mode}`);
  }
  return `${lines.join("\n")}\n`;
}

export function showLacpNeighbor(state: BuilderState, device: BDevice): string {
  const lines: string[] = ["Flags:  S - Device is requesting Slow LACPDUs", "        F - Device is requesting Fast LACPDUs", "        A - Device is in Active mode       P - Device is in Passive mode", ""];
  let any = false;
  for (const group of groupsOf(state, device)) {
    for (const member of group.members) {
      const mode = device.ifaces[member.port].channel!.mode;
      if (mode === "on" || member.flag === "D") continue;
      const cable = cableAt(state, { device: device.id, port: member.port });
      if (!cable) continue;
      const end = otherEnd(cable, { device: device.id, port: member.port });
      const farDevice = getDevice(state, end.device);
      const farCh = farDevice?.ifaces[end.port]?.channel;
      if (!farDevice || !farCh || farCh.mode === "on") continue;
      any = true;
      lines.push(`Channel group ${group.group} neighbors`, "", "Partner's information:", "", "          LACP port                        Admin  Oper   Port    Port", `Port      Flags   Priority  Dev ID          Age   key    Key    Number  State`, `${shortPort(member.port).padEnd(9)} ${(farCh.mode === "active" ? "SA" : "SP").padEnd(7)} 32768     ${farDevice.name.padEnd(15)} 12s   0x0    0x${farCh.group.toString(16)}    0x${(portsOf("switch").indexOf(end.port) + 1).toString(16)}     ${member.flag === "P" ? "0x3D" : "0x7D"}`, "");
    }
  }
  return any ? `${lines.join("\n")}\n` : "";
}

export function showLoadBalance(device: BDevice): string {
  const method = methodOf(device);
  const text: Record<string, string> = { "src-mac": "Source MAC address", "dst-mac": "Destination MAC address", "src-dst-mac": "Source XOR Destination MAC address", "src-ip": "Source IP address", "dst-ip": "Destination IP address", "src-dst-ip": "Source XOR Destination IP address" };
  return `EtherChannel Load-Balancing Configuration:\n        ${method}\n\nEtherChannel Load-Balancing Addresses Used Per-Protocol:\nNon-IP: ${method.includes("mac") ? text[method] : "Source XOR Destination MAC address"}\n  IPv4: ${text[method]}\n  IPv6: ${text[method]}\n`;
}

/** Log lines the switch writes when a member cannot join the bundle. */
export function logLinesLag(state: BuilderState, device: BDevice): string[] {
  const lines: string[] = [];
  for (const group of groupsOf(state, device)) {
    const anchor = group.members.find((member) => member.flag === "P");
    for (const member of group.members) {
      if (member.flag === "s") lines.push(`%EC-5-CANNOT_BUNDLE2: ${shortPort(member.port)} is not compatible with ${anchor ? shortPort(anchor.port) : "the bundle"} and will be suspended (${member.reason})`);
      else if (member.flag === "I" && member.reason?.includes("mode ")) lines.push(`%EC-5-L3DONTBNDL2: ${shortPort(member.port)} suspended: ${member.reason}`);
      else if (member.flag === "I" && member.reason?.includes("both ends are passive")) lines.push(`%LACP-4-NO_PARTNER: ${shortPort(member.port)} stays stand-alone: ${member.reason}`);
    }
  }
  return lines;
}
