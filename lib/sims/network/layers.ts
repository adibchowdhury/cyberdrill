import type { DeviceId, MachineState } from "./types";

/**
 * The "three users, three problems" lab for module 2. Three PCs and a switch share one office network
 * (10.0.10.0/24). Each user's fault lives at a different layer, and only the commands the lessons teach
 * (`ipconfig`, `ping`, `nslookup`, `arp -a`, and the switch's `show` commands) tell them apart.
 */

export type LayersUser = {
  id: "pc-lena" | "pc-omar" | "pc-priya";
  name: string;
  person: string;
  complaint: string;
  ip: string;
  mac: string;
  gateway: string;
  dns: string;
  port: string;
  /** Layer the fault really lives at (OSI numbering), used only by the project's checks. */
  faultLayer: number;
  /** The cable between this PC and the switch is dead, so there is no link at all. */
  linkUp: boolean;
};

export const LAYERS_USERS: LayersUser[] = [
  {
    id: "pc-lena",
    name: "PC-LENA",
    person: "Lena (Reception)",
    complaint: "\"My computer says it has no network at all. Nothing opens.\"",
    ip: "10.0.10.31",
    mac: "00-15-5D-0A-1F-01",
    gateway: "10.0.10.1",
    dns: "10.0.10.2",
    port: "FastEthernet0/1",
    faultLayer: 1,
    linkUp: false,
  },
  {
    id: "pc-omar",
    name: "PC-OMAR",
    person: "Omar (Sales)",
    complaint: "\"I can open the shared drive but no website will load.\"",
    ip: "10.0.10.32",
    mac: "00-15-5D-0A-1F-02",
    gateway: "10.0.10.254",
    dns: "10.0.10.2",
    port: "FastEthernet0/2",
    faultLayer: 3,
    linkUp: true,
  },
  {
    id: "pc-priya",
    name: "PC-PRIYA",
    person: "Priya (Accounting)",
    complaint: "\"The supplier portal will not open, but my email works.\"",
    ip: "10.0.10.33",
    mac: "00-15-5D-0A-1F-03",
    gateway: "10.0.10.1",
    dns: "10.0.10.200",
    port: "FastEthernet0/3",
    faultLayer: 7,
    linkUp: true,
  },
];

export const LAYERS_MASK = "255.255.255.0";
export const GATEWAY_IP = "10.0.10.1";
export const DNS_SERVER_IP = "10.0.10.2";
const INTERNET_HOSTS = ["8.8.8.8", "203.0.113.80"];
const NAMES: Record<string, string> = { "portal.example.com": "203.0.113.80" };

/** Servers and the router that are cabled in but not opened by the learner. */
const INFRA = [
  { name: "DNS1", ip: DNS_SERVER_IP, mac: "00-15-5D-0A-1F-10", port: "FastEthernet0/4" },
  { name: "GW1", ip: GATEWAY_IP, mac: "00-1B-54-AA-01-01", port: "FastEthernet0/8" },
];

const SWITCH_PORTS = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `FastEthernet0/${n}`);

export type LayersResult = { state: MachineState; output: string; code: number; canonical?: string };

export function isLayersUser(device: DeviceId): device is LayersUser["id"] {
  return LAYERS_USERS.some((user) => user.id === device);
}

export function layersUser(id: DeviceId) {
  return LAYERS_USERS.find((user) => user.id === id) ?? null;
}

export function layersPrompt(state: MachineState, device: DeviceId) {
  const user = layersUser(device);
  if (user) return `C:\\Users\\${user.person.split(" ")[0].toLowerCase()}>`;
  return state.switchSession.mode === "privileged" ? "SW1#" : "SW1>";
}

/** Record the layer the learner believes a user's problem is at. */
export function setFinding(state: MachineState, user: string, layer: number | null): MachineState {
  const findings = { ...state.findings };
  if (layer === null) delete findings[user];
  else findings[user] = layer;
  return { ...state, findings };
}

export function runLayers(state: MachineState, device: DeviceId, line: string): LayersResult {
  const user = layersUser(device);
  return user ? runPc(state, user, line) : runSwitch(state, line);
}

// ---------------------------------------------------------------- Windows PCs

function runPc(state: MachineState, user: LayersUser, line: string): LayersResult {
  const tokens = line.split(/\s+/);
  const word = tokens[0].toLowerCase();
  const args = tokens.slice(1);
  const ok = (output: string, canonical: string): LayersResult => ({ state, output, code: 0, canonical });

  switch (word) {
    case "hostname":
      return ok(`${user.name}\n`, "hostname");
    case "cls":
      return ok("\u001bc", "cls");
    case "ipconfig": {
      const flag = (args[0] ?? "").toLowerCase();
      if (args.length === 0) return ok(ipconfig(user, false), "ipconfig");
      if (flag === "/all" && args.length === 1) return ok(ipconfig(user, true), "ipconfig /all");
      return { state, output: "\nError: unrecognized or incomplete command line.\n", code: 1 };
    }
    case "ping":
      return runPing(state, user, args);
    case "nslookup":
      return runNslookup(state, user, args);
    case "arp":
      return runArp(state, user, args);
    default:
      return { state, output: `'${tokens[0]}' is not recognized as an internal or external command,\noperable program or batch file.\n`, code: 1 };
  }
}

function ipconfig(user: LayersUser, all: boolean) {
  if (!user.linkUp) {
    return `\nWindows IP Configuration\n\n\nEthernet adapter Ethernet:\n\n   Media State . . . . . . . . . . . : Media disconnected\n   Connection-specific DNS Suffix  . : corp.local\n`;
  }
  if (!all) {
    return `\nWindows IP Configuration\n\n\nEthernet adapter Ethernet:\n\n   Connection-specific DNS Suffix  . : corp.local\n   IPv4 Address. . . . . . . . . . . : ${user.ip}\n   Subnet Mask . . . . . . . . . . . : ${LAYERS_MASK}\n   Default Gateway . . . . . . . . . : ${user.gateway}\n`;
  }
  return `\nWindows IP Configuration\n\n   Host Name . . . . . . . . . . . . : ${user.name}\n   Primary Dns Suffix  . . . . . . . : corp.local\n   Node Type . . . . . . . . . . . . : Hybrid\n   IP Routing Enabled. . . . . . . . : No\n   WINS Proxy Enabled. . . . . . . . : No\n\nEthernet adapter Ethernet:\n\n   Connection-specific DNS Suffix  . : corp.local\n   Description . . . . . . . . . . . : Intel(R) Ethernet Connection\n   Physical Address. . . . . . . . . : ${user.mac}\n   DHCP Enabled. . . . . . . . . . . : No\n   Autoconfiguration Enabled . . . . : Yes\n   IPv4 Address. . . . . . . . . . . : ${user.ip}(Preferred)\n   Subnet Mask . . . . . . . . . . . : ${LAYERS_MASK}\n   Default Gateway . . . . . . . . . : ${user.gateway}\n   DNS Servers . . . . . . . . . . . : ${user.dns}\n   NetBIOS over Tcpip. . . . . . . . : Enabled\n`;
}

const validIp = (value: string) => /^\d{1,3}(\.\d{1,3}){3}$/.test(value) && value.split(".").every((part) => Number(part) <= 255);

/** Does a name server at this address answer from where this PC sits? */
function dnsAnswers(user: LayersUser) {
  return user.linkUp && user.dns === DNS_SERVER_IP;
}

function runPing(state: MachineState, user: LayersUser, args: string[]): LayersResult {
  const raw = args.filter((arg) => !arg.startsWith("-"))[0];
  if (!raw) return { state, output: "\nUsage: ping [-t] [-a] [-n count] [-l size] target_name\n", code: 1 };
  const header = (target: string) => `\nPinging ${target} with 32 bytes of data:\n`;
  const stats = (target: string, sent: number, received: number) =>
    `\nPing statistics for ${target}:\n    Packets: Sent = ${sent}, Received = ${received}, Lost = ${sent - received} (${Math.round(((sent - received) / sent) * 100)}% loss),\n`;
  let target = raw;
  let label = raw;
  let resolvedFrom = "";
  if (!validIp(raw)) {
    if (!dnsAnswers(user) || !NAMES[raw.toLowerCase()]) {
      return { state, output: `Ping request could not find host ${raw}. Please check the name and try again.\n`, code: 1, canonical: `ping ${raw.toLowerCase()}` };
    }
    target = NAMES[raw.toLowerCase()];
    label = `${raw.toLowerCase()} [${target}]`;
    resolvedFrom = raw.toLowerCase();
  }
  const canonical = `ping ${resolvedFrom || target}`;
  const replies = (ttl: number, ms: string) => Array.from({ length: 4 }, () => `Reply from ${target}: bytes=32 time${ms} TTL=${ttl}`).join("\n");
  const times = (min: number, max: number, avg: number) => `Approximate round trip times in milli-seconds:\n    Minimum = ${min}ms, Maximum = ${max}ms, Average = ${avg}ms\n`;

  if (!user.linkUp) {
    // Windows cannot even send the frame when the adapter has no link.
    const lines = Array.from({ length: 4 }, () => "PING: transmit failed. General failure.").join("\n");
    return { state, output: `${header(label)}${lines}\n${stats(target, 4, 0)}`, code: 1, canonical };
  }
  if (target === user.ip || target === "127.0.0.1") {
    return { state, output: `${header(label)}${replies(128, "<1ms")}\n${stats(target, 4, 4)}${times(0, 0, 0)}`, code: 0, canonical };
  }
  const local = INFRA.find((item) => item.ip === target) ?? LAYERS_USERS.find((item) => item.ip === target && item.linkUp);
  if (local) {
    const ttl = "name" in local && (local.name === "GW1" || local.name === "DNS1") ? 64 : 128;
    return { state: learn(state, user, target), output: `${header(label)}${replies(ttl, "<1ms")}\n${stats(target, 4, 4)}${times(0, 0, 0)}`, code: 0, canonical };
  }
  if (target.startsWith("10.0.10.")) {
    // Nobody answers the ARP request for a host on our own subnet.
    const lines = Array.from({ length: 4 }, () => `Reply from ${user.ip}: Destination host unreachable.`).join("\n");
    return { state, output: `${header(label)}${lines}\n${stats(target, 4, 4)}`, code: 1, canonical };
  }
  // Off-network: the PC must reach its default gateway first.
  if (user.gateway !== GATEWAY_IP) {
    const lines = Array.from({ length: 4 }, () => `Reply from ${user.ip}: Destination host unreachable.`).join("\n");
    return { state, output: `${header(label)}${lines}\n${stats(target, 4, 4)}`, code: 1, canonical };
  }
  if (INTERNET_HOSTS.includes(target)) {
    return { state: learn(state, user, GATEWAY_IP), output: `${header(label)}${replies(116, "=14ms")}\n${stats(target, 4, 4)}${times(14, 14, 14)}`, code: 0, canonical };
  }
  const lines = Array.from({ length: 4 }, () => "Request timed out.").join("\n");
  return { state, output: `${header(label)}${lines}\n${stats(target, 4, 0)}`, code: 1, canonical };
}

function learn(state: MachineState, user: LayersUser, ip: string): MachineState {
  const key = `${user.id}:${ip}`;
  return state.layersArp.includes(key) ? state : { ...state, layersArp: [...state.layersArp, key] };
}

function runNslookup(state: MachineState, user: LayersUser, args: string[]): LayersResult {
  const name = args[0];
  if (!name || args.length > 1) return { state, output: "Usage: nslookup name\n", code: 1 };
  const canonical = `nslookup ${name.toLowerCase()}`;
  if (!user.linkUp) {
    return { state, output: "DNS request timed out.\n    timeout was 2 seconds.\nServer:  UnKnown\nAddress:  " + user.dns + "\n\nDNS request timed out.\n    timeout was 2 seconds.\n*** Request to UnKnown timed-out\n", code: 1, canonical };
  }
  if (!dnsAnswers(user)) {
    const timeout = "DNS request timed out.\n    timeout was 2 seconds.\n";
    return { state, output: `${timeout}Server:  UnKnown\nAddress:  ${user.dns}\n\n${timeout}${timeout}*** Request to UnKnown timed-out\n`, code: 1, canonical };
  }
  const address = NAMES[name.toLowerCase()];
  const server = `Server:  dns1.corp.local\nAddress:  ${DNS_SERVER_IP}\n\n`;
  if (!address) return { state, output: `${server}*** dns1.corp.local can't find ${name}: Non-existent domain\n`, code: 1, canonical };
  return { state, output: `${server}Non-authoritative answer:\nName:    ${name.toLowerCase()}\nAddress:  ${address}\n`, code: 0, canonical };
}

function runArp(state: MachineState, user: LayersUser, args: string[]): LayersResult {
  if (!(args.length === 1 && args[0].toLowerCase() === "-a")) return { state, output: "The ARP command in this simulation supports: arp -a\n", code: 1 };
  if (!user.linkUp) return { state, output: "No ARP Entries Found.\n", code: 0, canonical: "arp -a" };
  const rows = state.layersArp
    .filter((entry) => entry.startsWith(`${user.id}:`))
    .map((entry) => entry.slice(user.id.length + 1))
    .map((ip) => ({ ip, mac: (INFRA.find((item) => item.ip === ip)?.mac ?? LAYERS_USERS.find((item) => item.ip === ip)?.mac ?? "").toLowerCase() }))
    .filter((row) => row.mac);
  const body = rows.map((row) => `  ${row.ip.padEnd(22)}${row.mac.padEnd(22)}dynamic`).join("\n");
  const table = rows.length ? `\nInterface: ${user.ip} --- 0x4\n  Internet Address      Physical Address      Type\n${body}\n` : "No ARP Entries Found.\n";
  return { state, output: table, code: 0, canonical: "arp -a" };
}

// ---------------------------------------------------------------- the switch

function runSwitch(state: MachineState, line: string): LayersResult {
  const tokens = line.split(/\s+/).map((token) => token.toLowerCase());
  const prefix = (typed: string | undefined, word: string, min = 1) => typed !== undefined && typed.length >= min && word.startsWith(typed);
  const mode = state.switchSession.mode;
  const promptText = mode === "privileged" ? "SW1#" : "SW1>";
  const invalid = (index: number): LayersResult => {
    const offset = line.split(/\s+/).slice(0, index).join(" ").length + (index > 0 ? 1 : 0);
    return { state, output: `${" ".repeat(promptText.length + offset)}^\n% Invalid input detected at '^' marker.\n`, code: 1 };
  };

  if (prefix(tokens[0], "enable", 2) && tokens.length === 1 && mode === "user") {
    return { state: { ...state, switchSession: { mode: "privileged", iface: null } }, output: "", code: 0, canonical: "enable" };
  }
  if (prefix(tokens[0], "disable", 3) && tokens.length === 1 && mode === "privileged") {
    return { state: { ...state, switchSession: { mode: "user", iface: null } }, output: "", code: 0, canonical: "disable" };
  }
  if (!prefix(tokens[0], "show", 2)) return invalid(0);
  if (tokens.length === 1) return { state, output: "% Incomplete command.\n", code: 1 };
  if (prefix(tokens[1], "interfaces", 3) || tokens[1] === "int") {
    if (tokens.length === 2) return { state, output: "% Incomplete command.\n", code: 1 };
    if (tokens.length === 3 && prefix(tokens[2], "status", 2)) return { state, output: interfacesStatus(), code: 0, canonical: "show interfaces status" };
    return invalid(2);
  }
  if (prefix(tokens[1], "mac", 3)) {
    if (tokens.length === 2) return { state, output: "% Incomplete command.\n", code: 1 };
    if (tokens.length === 3 && prefix(tokens[2], "address-table", 1)) return { state, output: macTable(), code: 0, canonical: "show mac address-table" };
    return invalid(2);
  }
  return invalid(1);
}

const short = (port: string) => port.replace("FastEthernet", "Fa");
const ciscoMac = (mac: string) => {
  const hex = mac.replace(/-/g, "").toLowerCase();
  return `${hex.slice(0, 4)}.${hex.slice(4, 8)}.${hex.slice(8, 12)}`;
};

function connectedPorts() {
  const rows = [
    ...LAYERS_USERS.map((user) => ({ port: user.port, mac: user.mac, linkUp: user.linkUp })),
    ...INFRA.map((item) => ({ port: item.port, mac: item.mac, linkUp: true })),
  ];
  return rows;
}

function interfacesStatus() {
  const rows = SWITCH_PORTS.map((port) => {
    const entry = connectedPorts().find((item) => item.port === port);
    const label = short(port).padEnd(10) + "".padEnd(19);
    if (!entry || !entry.linkUp) return `${label}notconnect   1          ${"auto".padEnd(8)}${"auto".padEnd(6)}10/100BaseTX`;
    return `${label}connected    1          ${"a-full".padEnd(8)}${"a-100".padEnd(6)}10/100BaseTX`;
  });
  return `Port      Name               Status       Vlan       Duplex  Speed Type\n${rows.join("\n")}\n`;
}

function macTable() {
  const rows = connectedPorts().filter((item) => item.linkUp);
  const header = "          Mac Address Table\n-------------------------------------------\n\nVlan    Mac Address       Type        Ports\n----    -----------       --------    -----\n";
  const body = rows.map((row) => `   1    ${ciscoMac(row.mac)}    DYNAMIC     ${short(row.port)}`).join("\n");
  return `${header}${body}\nTotal Mac Addresses for this criterion: ${rows.length}\n`;
}
