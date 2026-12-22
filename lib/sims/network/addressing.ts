import type { DeviceId, MachineState } from "./types";

/**
 * The "small office, no addresses yet" lab for module 5. Five devices are cabled to one switch and none
 * has an address plan. The learner picks a private range and fills in an address, mask and default
 * gateway for each device in the address plan panel (the equivalent of a PC's IPv4 properties page or
 * a router's web page). `ipconfig` and `ping` on the two PCs then follow what was entered.
 */

export type AddressConfig = { ip: string; mask: string; gateway: string };

export type AddressDevice = {
  id: "gw1" | "file-srv" | "pc-a" | "pc-b" | "printer";
  name: string;
  role: string;
  /** The router has no default gateway of its own in this lab: its other side is the internet. */
  needsGateway: boolean;
  ttl: number;
  mac: string;
};

export const ADDRESS_DEVICES: AddressDevice[] = [
  { id: "gw1", name: "GW1", role: "Router (office side, also the internet connection)", needsGateway: false, ttl: 64, mac: "00-1B-54-AA-01-01" },
  { id: "file-srv", name: "FILE-SRV", role: "File server", needsGateway: true, ttl: 128, mac: "00-15-5D-0A-14-20" },
  { id: "pc-a", name: "PC-A", role: "Reception PC", needsGateway: true, ttl: 128, mac: "00-15-5D-0A-14-2C" },
  { id: "pc-b", name: "PC-B", role: "Sales PC", needsGateway: true, ttl: 128, mac: "00-15-5D-0A-14-2D" },
  { id: "printer", name: "PRINTER-1", role: "Office printer", needsGateway: true, ttl: 64, mac: "00-80-77-31-0C-19" },
];

/** Windows users shown at each PC's prompt. */
const USERS: Record<string, string> = { "pc-a": "ana", "pc-b": "ben" };

/** The office must have room to grow to 25 devices, so at least 30 usable host addresses. */
export const MIN_USABLE_HOSTS = 30;

export function emptyAddresses(): Record<string, AddressConfig> {
  return Object.fromEntries(ADDRESS_DEVICES.map((device) => [device.id, { ip: "", mask: "", gateway: "" }]));
}

export function addressingPrompt(device: DeviceId) {
  return `C:\\Users\\${USERS[device] ?? "ana"}>`;
}

// ---------------------------------------------------------------- address maths

/** An IPv4 address as a 32-bit unsigned number, or null when the text is not a valid dotted-decimal address. */
export function parseIp(text: string): number | null {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(text.trim());
  if (!match) return null;
  let value = 0;
  for (let index = 1; index <= 4; index += 1) {
    const octet = Number(match[index]);
    if (octet > 255) return null;
    value = value * 256 + octet;
  }
  return value;
}

export function formatIp(value: number) {
  return [24, 16, 8, 0].map((shift) => Math.floor(value / 2 ** shift) % 256).join(".");
}

/** The prefix length of a contiguous subnet mask (1 to 31), or null when the mask is not valid. */
export function prefixOf(mask: string): number | null {
  const value = parseIp(mask);
  if (value === null) return null;
  const bits = value.toString(2).padStart(32, "0");
  // A mask is ones then zeros; 255.255.255.255 (a host route) is 32 ones.
  if (!/^1+0*$/.test(bits)) return null;
  return bits.includes("0") ? bits.indexOf("0") : 32;
}

function maskValue(prefix: number) {
  return prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
}

export function networkOf(ip: number, prefix: number) {
  return (ip & maskValue(prefix)) >>> 0;
}

export function broadcastOf(ip: number, prefix: number) {
  return (networkOf(ip, prefix) | (~maskValue(prefix) >>> 0)) >>> 0;
}

export function usableHosts(prefix: number) {
  return 2 ** (32 - prefix) - 2;
}

/** True for the three RFC 1918 private ranges: 10/8, 172.16/12 and 192.168/16. */
export function isPrivate(ip: number) {
  return networkOf(ip, 8) === parseIp("10.0.0.0") || networkOf(ip, 12) === parseIp("172.16.0.0") || networkOf(ip, 16) === parseIp("192.168.0.0");
}

/** Loopback, link-local, multicast, reserved and the "this network" range: never valid on a host. */
function isSpecial(ip: number) {
  return networkOf(ip, 8) === 0 || networkOf(ip, 8) === parseIp("127.0.0.0") || networkOf(ip, 16) === parseIp("169.254.0.0") || ip >= parseIp("224.0.0.0")!;
}

export type Evaluated = {
  ip: number;
  prefix: number;
  /** The address is the subnet's network address or its broadcast address. */
  reserved: boolean;
};

/** The usable form of one device's address and mask, or null when either is missing or not valid. */
export function evaluate(config: AddressConfig | undefined): Evaluated | null {
  if (!config) return null;
  const ip = parseIp(config.ip);
  const prefix = prefixOf(config.mask);
  if (ip === null || prefix === null || isSpecial(ip)) return null;
  return { ip, prefix, reserved: ip === networkOf(ip, prefix) || ip === broadcastOf(ip, prefix) };
}

/** Devices whose address is shared with another device (an address conflict). */
export function duplicates(state: MachineState): Set<string> {
  const seen = new Map<number, string[]>();
  for (const device of ADDRESS_DEVICES) {
    const value = evaluate(state.addresses[device.id]);
    if (value) seen.set(value.ip, [...(seen.get(value.ip) ?? []), device.id]);
  }
  const conflicted = new Set<string>();
  for (const ids of seen.values()) if (ids.length > 1) ids.forEach((id) => conflicted.add(id));
  return conflicted;
}

export function setAddress(state: MachineState, device: string, field: keyof AddressConfig, value: string): MachineState {
  const current = state.addresses[device] ?? { ip: "", mask: "", gateway: "" };
  return { ...state, addresses: { ...state.addresses, [device]: { ...current, [field]: value.trim() } } };
}

// ---------------------------------------------------------------- the plan, as the project checks it

/** The devices that are configured with a usable address and mask. */
function configured(state: MachineState) {
  return ADDRESS_DEVICES.map((device) => ({ device, value: evaluate(state.addresses[device.id]) }));
}

/** Every device has a valid address and mask, all inside one private range. */
export function allPrivate(state: MachineState) {
  return configured(state).every(({ value }) => value !== null && isPrivate(value.ip));
}

/** Every device is on the same subnet (same mask, same network address). */
export function oneSubnet(state: MachineState) {
  const all = configured(state);
  if (all.some(({ value }) => value === null)) return false;
  const first = all[0].value!;
  return all.every(({ value }) => value!.prefix === first.prefix && networkOf(value!.ip, value!.prefix) === networkOf(first.ip, first.prefix));
}

/** The subnet has room for at least 25 devices and is not absurdly large. */
export function roomToGrow(state: MachineState) {
  const first = evaluate(state.addresses["gw1"]);
  return first !== null && usableHosts(first.prefix) >= MIN_USABLE_HOSTS && first.prefix >= 16;
}

/** No device uses its subnet's network or broadcast address, and no two devices share an address. */
export function cleanAddresses(state: MachineState) {
  const all = configured(state);
  return all.every(({ value }) => value !== null && !value.reserved) && duplicates(state).size === 0;
}

/** Every device except the router has the router's address as its default gateway, inside its own subnet. */
export function gatewaysRight(state: MachineState) {
  const router = evaluate(state.addresses["gw1"]);
  if (!router) return false;
  return ADDRESS_DEVICES.filter((device) => device.needsGateway).every((device) => {
    const own = evaluate(state.addresses[device.id]);
    const gateway = parseIp(state.addresses[device.id]?.gateway ?? "");
    return own !== null && gateway !== null && gateway === router.ip && networkOf(gateway, own.prefix) === networkOf(own.ip, own.prefix);
  });
}

// ---------------------------------------------------------------- Windows host

type Inner = { state: MachineState; output: string; code: number; canonical?: string };

export function runAddressing(state: MachineState, device: DeviceId, line: string): Inner {
  const tokens = line.split(/\s+/);
  const word = tokens[0].toLowerCase();
  const args = tokens.slice(1);
  const host = ADDRESS_DEVICES.find((item) => item.id === device)!;
  const ok = (output: string, canonical: string): Inner => ({ state, output, code: 0, canonical });

  switch (word) {
    case "hostname":
      return ok(`${host.name}\n`, "hostname");
    case "cls":
      return ok("\u001bc", "cls");
    case "ipconfig": {
      const flag = (args[0] ?? "").toLowerCase();
      if (args.length === 0) return ok(ipconfig(state, host, false), "ipconfig");
      if (flag === "/all" && args.length === 1) return ok(ipconfig(state, host, true), "ipconfig /all");
      return { state, output: "\nError: unrecognized or incomplete command line.\n\nUSAGE:\n    ipconfig [/allcompartments] [/? | /all |\n                                 /renew [adapter] | /release [adapter] |\n                                 /renew6 [adapter] | /release6 [adapter] |\n                                 /flushdns | /displaydns | /registerdns |\n                                 /showclassid adapter |\n                                 /setclassid adapter [classid] |\n                                 /showclassid6 adapter |\n                                 /setclassid6 adapter [classid] ]\n", code: 1 };
    }
    case "ping":
      return ping(state, host, args);
    default:
      return { state, output: `'${tokens[0]}' is not recognized as an internal or external command,\noperable program or batch file.\n`, code: 1 };
  }
}

/** The address Windows gives itself when nothing is configured, derived from the adapter's hardware address. */
function autoconfigured(host: AddressDevice) {
  const bytes = host.mac.split("-");
  return `169.254.${parseInt(bytes[4], 16)}.${parseInt(bytes[5], 16)}`;
}

function ipconfig(state: MachineState, host: AddressDevice, all: boolean) {
  const config = state.addresses[host.id];
  const value = evaluate(config);
  const conflict = duplicates(state).has(host.id);
  const gateway = parseIp(config.gateway) !== null ? config.gateway : "";
  const lines: string[] = [];
  if (all) {
    lines.push(
      `   Host Name . . . . . . . . . . . . : ${host.name}`,
      "   Primary Dns Suffix  . . . . . . . : ",
      "   Node Type . . . . . . . . . . . . : Hybrid",
      "   IP Routing Enabled. . . . . . . . : No",
      "   WINS Proxy Enabled. . . . . . . . : No",
      "",
    );
  }
  const adapter = ["Ethernet adapter Ethernet:", "", "   Connection-specific DNS Suffix  . : "];
  if (all) {
    adapter.push(
      "   Description . . . . . . . . . . . : Intel(R) Ethernet Connection",
      `   Physical Address. . . . . . . . . : ${host.mac}`,
      `   DHCP Enabled. . . . . . . . . . . : ${value ? "No" : "Yes"}`,
      "   Autoconfiguration Enabled . . . . : Yes",
    );
  }
  if (value) {
    adapter.push(
      `   IPv4 Address. . . . . . . . . . . : ${formatIp(value.ip)}${all ? (conflict ? "(Duplicate)" : "(Preferred)") : ""}`,
      `   Subnet Mask . . . . . . . . . . . : ${config.mask}`,
      `   Default Gateway . . . . . . . . . : ${gateway}`,
    );
  } else {
    adapter.push(
      `   Autoconfiguration IPv4 Address. . : ${autoconfigured(host)}${all ? "(Preferred)" : ""}`,
      "   Subnet Mask . . . . . . . . . . . : 255.255.0.0",
      "   Default Gateway . . . . . . . . . : ",
    );
  }
  return `\nWindows IP Configuration\n\n${lines.length ? `${lines.join("\n")}\n` : ""}\n${adapter.join("\n")}\n`;
}

function ping(state: MachineState, host: AddressDevice, args: string[]): Inner {
  const target = args.filter((arg, index) => !arg.startsWith("-") && !(index > 0 && /^-[nl]$/i.test(args[index - 1])))[0];
  if (!target) {
    return { state, output: "\nUsage: ping [-t] [-a] [-n count] [-l size] [-f] [-i TTL] [-v TOS]\n            [-r count] [-s count] [[-j host-list] | [-k host-list]]\n            [-w timeout] [-R] [-S srcaddr] [-c compartment] [-p]\n            [-4] [-6] target_name\n", code: 1 };
  }
  const destination = parseIp(target);
  if (destination === null) {
    return { state, output: `Ping request could not find host ${target}. Please check the name and try again.\n`, code: 1 };
  }
  const canonical = `ping ${target}`;
  const header = `\nPinging ${target} with 32 bytes of data:\n`;
  const stats = (received: number, times: string) => {
    const lost = 4 - received;
    const base = `\nPing statistics for ${target}:\n    Packets: Sent = 4, Received = ${received}, Lost = ${lost} (${lost * 25}% loss),\n`;
    return received > 0 ? `${base}Approximate round trip times in milli-seconds:\n    Minimum = ${times}, Maximum = ${times}, Average = ${times}\n` : base;
  };
  const replies = (text: string) => Array.from({ length: 4 }, () => text).join("\n");
  const success = (ttl: number, time: string) => ({
    state,
    output: `${header}${replies(`Reply from ${target}: bytes=32 time${time === "<1ms" ? "<1ms" : `=${time}`} TTL=${ttl}`)}\n${stats(4, time === "<1ms" ? "0ms" : time)}`,
    code: 0,
    canonical,
  });
  const failure = (text: string, received = 0): Inner => ({ state, output: `${header}${replies(text)}\n${stats(received, "0ms")}`, code: 1, canonical });
  // With no usable route, Windows does not even send the request.
  const noRoute: Inner = { state, output: `${header}${replies("PING: transmit failed. General failure.")}\n${stats(0, "0ms")}`, code: 1, canonical };

  const mine = evaluate(state.addresses[host.id]);
  if (destination === parseIp("127.0.0.1")) return success(128, "<1ms");
  if (!mine) return noRoute;
  const own = formatIp(mine.ip);
  if (destination === mine.ip) return success(128, "<1ms");

  const local = networkOf(destination, mine.prefix) === networkOf(mine.ip, mine.prefix);
  if (local) {
    const peer = ADDRESS_DEVICES.find((item) => evaluate(state.addresses[item.id])?.ip === destination && item.id !== host.id);
    const peerValue = peer ? evaluate(state.addresses[peer.id]) : null;
    if (!peer || !peerValue) return failure(`Reply from ${own}: Destination host unreachable.`);
    // The other device must see this PC on its own subnet too, or its reply goes to the wrong place.
    if (networkOf(mine.ip, peerValue.prefix) !== networkOf(peerValue.ip, peerValue.prefix)) return failure("Request timed out.");
    return success(peer.ttl, "<1ms");
  }

  // Off the local subnet: the request must go to a default gateway that is itself on the local subnet.
  const gateway = parseIp(state.addresses[host.id].gateway);
  if (gateway === null) return noRoute;
  if (networkOf(gateway, mine.prefix) !== networkOf(mine.ip, mine.prefix)) return noRoute;
  const router = evaluate(state.addresses["gw1"]);
  if (!router || router.ip !== gateway) return failure("Request timed out.");
  if (duplicates(state).has(host.id)) return failure("Request timed out.");
  if (isPrivate(destination)) return failure(`Reply from ${formatIp(gateway)}: Destination host unreachable.`);
  return success(117, "14ms");
}
