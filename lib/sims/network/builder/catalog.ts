import type { CableType, DeviceKind, Iface } from "./types";

export const KINDS: { kind: DeviceKind; label: string; prefix: string }[] = [
  { kind: "pc", label: "PC", prefix: "PC" },
  { kind: "server", label: "Server", prefix: "SRV" },
  { kind: "switch", label: "Switch", prefix: "SW" },
  { kind: "router", label: "Router", prefix: "R" },
  { kind: "firewall", label: "Firewall", prefix: "FW" },
];

export const CABLES: { type: CableType; label: string }[] = [
  { type: "straight", label: "Straight-through copper" },
  { type: "crossover", label: "Crossover copper" },
  { type: "serial", label: "Serial (WAN)" },
  { type: "fibre", label: "Fibre" },
];

/** Ports of each kind of device. `Gi` ports on a switch take fibre; routers' `Se` port takes the serial cable. */
export function portsOf(kind: DeviceKind): string[] {
  switch (kind) {
    case "pc":
    case "server":
      return ["Ethernet0"];
    case "switch":
      return [...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `FastEthernet0/${n}`), "GigabitEthernet0/1", "GigabitEthernet0/2"];
    case "router":
      return ["GigabitEthernet0/0", "GigabitEthernet0/1", "GigabitEthernet0/2", "Serial0/0/0"];
    case "firewall":
      return ["GigabitEthernet0/0", "GigabitEthernet0/1", "GigabitEthernet0/2"];
  }
}

export const isHost = (kind: DeviceKind) => kind === "pc" || kind === "server";
export const isL3 = (kind: DeviceKind) => kind === "router" || kind === "firewall";

export function blankIface(kind: DeviceKind): Iface {
  return { ip: "", mask: "", shutdown: isL3(kind), mode: "access", vlan: 1 };
}

export function shortPort(port: string) {
  return port.replace("FastEthernet", "Fa").replace("GigabitEthernet", "Gi").replace("Ethernet0", "Eth0").replace("Serial", "Se");
}

const FULL: [string, string][] = [
  ["fastethernet", "FastEthernet"],
  ["fa", "FastEthernet"],
  ["gigabitethernet", "GigabitEthernet"],
  ["gig", "GigabitEthernet"],
  ["gi", "GigabitEthernet"],
  ["g", "GigabitEthernet"],
  ["serial", "Serial"],
  ["se", "Serial"],
  ["s", "Serial"],
  ["f", "FastEthernet"],
];

/** `g0/0`, `gi0/0` or `GigabitEthernet0/0` to the full port name, or null. */
export function fullPortName(text: string): string | null {
  const match = /^([a-z]+)\s*(\d+(?:\/\d+)*)$/i.exec(text.trim());
  if (!match) return null;
  const word = match[1].toLowerCase();
  const hit = FULL.find(([abbr]) => abbr === word);
  return hit ? `${hit[1]}${match[2]}` : null;
}

/**
 * Cable rules, with auto-MDIX switched off as in the lessons' lab gear: unlike devices (host or router
 * to switch) need straight-through, like devices (switch to switch, host to host, router to host) need crossover.
 */
export function needsCable(a: DeviceKind, b: DeviceKind): "straight" | "crossover" {
  const switchLike = (kind: DeviceKind) => kind === "switch";
  return switchLike(a) === switchLike(b) ? "crossover" : "straight";
}

export const isSwitch = (kind: DeviceKind) => kind === "switch";
