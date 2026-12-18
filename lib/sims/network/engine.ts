import {
  BASE_COUNTERS,
  GATEWAY_IP,
  HOSTS,
  MASK,
  PORTS,
  SUBNET_PREFIX,
  ciscoMac,
  defaultPorts,
  hostOnPort,
  shortPort,
} from "./lab";
import { addressingPrompt, emptyAddresses, runAddressing } from "./addressing";
import { createDns, dnsPrompt, runDns } from "./dns";
import { createDhcp, dhcpPrompt, runDhcp } from "./dhcp";
import { devicePrompt, emptyDevice, runDevice } from "./device";
import { layersPrompt, runLayers } from "./layers";
import { emptyNat, natPrompt, runNat } from "./nat";
import { emptyMgmt, mgmtPrompt, runMgmt } from "./mgmt";
import { emptySwitch, runSwitchLab, switchPrompt } from "./switchcfg";
import { NETWORK_STATE_VERSION } from "./types";
import type { CliMode, DeviceId, DuplexSetting, LabId, MachineState, PortConfig, SpeedSetting } from "./types";

export const SWITCH_NAME = "SW1";
export const PC_NAME = "PC-A";
const PC_HOST = HOSTS.find((host) => host.id === "pc-a")!;

export function createMachine(lab: LabId = "slow-flat"): MachineState {
  if (lab === "switch") {
    return {
      version: NETWORK_STATE_VERSION,
      lab,
      switchSession: { mode: "user", iface: null },
      ports: {},
      arpCache: [],
      log: [],
      history: { sw2: [], "admin-pc": [] },
      findings: {},
      layersArp: [],
      addresses: {},
      sw: emptySwitch(),
      ticket: { collapsed: false },
    };
  }
  if (lab === "device") {
    return {
      version: NETWORK_STATE_VERSION,
      lab,
      switchSession: { mode: "user", iface: null },
      ports: {},
      arpCache: [],
      log: [],
      history: { r1: [] },
      findings: {},
      layersArp: [],
      addresses: {},
      device: emptyDevice(),
      ticket: { collapsed: false },
    };
  }
if (lab === "dns") {
    return {
      version: NETWORK_STATE_VERSION,
      lab,
      switchSession: { mode: "user", iface: null },
      ports: {},
      arpCache: [],
      log: [],
      history: { "pc-a": [], dns1: [] },
      findings: {},
      layersArp: [],
      addresses: {},
      dns: createDns(),
      ticket: { collapsed: false },
    };
  }
  if (lab === "dhcp") {
    return {
      version: NETWORK_STATE_VERSION,
      lab,
      switchSession: { mode: "user", iface: null },
      ports: {},
      arpCache: [],
      log: [],
      history: { "pc-f3": [], dhcp1: [], r1: [] },
      findings: {},
      layersArp: [],
      addresses: {},
      dhcp: createDhcp(),
      ticket: { collapsed: false },
    };
  }
  if (lab === "nat" || lab === "mgmt") {
    return {
      version: NETWORK_STATE_VERSION,
      lab,
      switchSession: { mode: "user", iface: null },
      ports: {},
      arpCache: [],
      log: [],
      history: lab === "nat" ? { gw1: [], "pc-a": [], "pc-b": [], "remote-pc": [] } : { rtr1: [], syslog1: [] },
      findings: {},
      layersArp: [],
      addresses: {},
      ...(lab === "nat" ? { nat: emptyNat() } : { mgmt: emptyMgmt() }),
      ticket: { collapsed: false },
    };
  }
  if (lab === "layers" || lab === "addressing") {
    return {
      version: NETWORK_STATE_VERSION,
      lab,
      switchSession: { mode: "user", iface: null },
      ports: {},
      arpCache: [],
      log: [],
      history: lab === "layers" ? { "pc-lena": [], "pc-omar": [], "pc-priya": [], sw1: [] } : { "pc-a": [], "pc-b": [] },
      findings: {},
      layersArp: [],
      addresses: lab === "addressing" ? emptyAddresses() : {},
      ticket: { collapsed: false },
    };
  }
  return {
    version: NETWORK_STATE_VERSION,
    lab,
    findings: {},
    layersArp: [],
    addresses: {},
    switchSession: { mode: "user", iface: null },
    ports: defaultPorts(),
    arpCache: ["gw1", "file-srv", "cam-nvr"],
    log: [],
    history: { "pc-a": [], sw1: [] },
    ticket: { collapsed: false },
  };
}

export type CommandResult = { state: MachineState; output: string; code: number };

/** What the learner sees before typing: the prompt of one device. */
export function prompt(state: MachineState, device: DeviceId) {
  if (state.lab === "layers") return layersPrompt(state, device);
  if (state.lab === "addressing") return addressingPrompt(device);
  if (state.lab === "dns") return dnsPrompt(device);
  if (state.lab === "dhcp") return dhcpPrompt(device, state);
  if (state.lab === "nat") return natPrompt(state, device);
  if (state.lab === "mgmt") return mgmtPrompt(state, device);
  if (state.lab === "device") return devicePrompt(state);
  if (state.lab === "switch") return switchPrompt(state, device);
  if (device === "pc-a") return "C:\\Users\\ana>";
  const { mode, iface } = state.switchSession;
  switch (mode) {
    case "user":
      return `${SWITCH_NAME}>`;
    case "privileged":
      return `${SWITCH_NAME}#`;
    case "config":
      return `${SWITCH_NAME}(config)#`;
    default:
      return iface ? `${SWITCH_NAME}(config-if)#` : `${SWITCH_NAME}(config)#`;
  }
}

export function runCommand(state: MachineState, device: DeviceId, rawLine: string): CommandResult {
  const line = rawLine.trim();
  const before = state.history[device] ?? [];
  const history = { ...state.history, [device]: line ? [...before, rawLine] : before };
  let next: MachineState = { ...state, history };
  if (!line) return { state: next, output: "", code: 0 };

  const result =
    next.lab === "layers" ? runLayers(next, device, line) : next.lab === "addressing" ? runAddressing(next, device, line) : next.lab === "dns" ? runDns(next, device, line) : next.lab === "dhcp" ? runDhcp(next, device, line) : next.lab === "nat" ? runNat(next, device, line) : next.lab === "mgmt" ? runMgmt(next, device, line) : next.lab === "device" ? runDevice(next, device, line) : next.lab === "switch" ? runSwitchLab(next, device, line) : device === "pc-a" ? runHost(next, line) : runSwitch(next, line, prompt(next, "sw1"));
  next = result.state;
  if (result.canonical) next = { ...next, log: [...next.log, { device, line: result.canonical, code: result.code }] };
  return { state: next, output: result.output, code: result.code };
}

type Inner = { state: MachineState; output: string; code: number; canonical?: string };

// ---------------------------------------------------------------- link negotiation

export type LinkState = {
  duplex: "full" | "half";
  speed: 10 | 100;
  autoDuplex: boolean;
  autoSpeed: boolean;
  /** True when the two ends of the cable disagree about duplex. */
  mismatch: boolean;
};

/**
 * Every PC and server in the lab leaves its network card on autonegotiate (as the lesson's common
 * mistake describes). A switch port set to a fixed `duplex full` stops negotiating, so the card
 * falls back to half duplex. A port set to `duplex half` is matched by the card, which detects
 * half duplex too.
 */
export function linkState(config: PortConfig): LinkState {
  const speed: 10 | 100 = config.speed === "10" ? 10 : 100;
  const autoSpeed = config.speed === "auto";
  if (config.duplex === "full") return { duplex: "full", speed, autoDuplex: false, autoSpeed, mismatch: true };
  if (config.duplex === "half") return { duplex: "half", speed, autoDuplex: false, autoSpeed, mismatch: false };
  return { duplex: "full", speed, autoDuplex: true, autoSpeed, mismatch: false };
}

// ---------------------------------------------------------------- Windows host

function runHost(state: MachineState, line: string): Inner {
  const tokens = line.split(/\s+/);
  const word = tokens[0].toLowerCase();
  const args = tokens.slice(1);
  const ok = (output: string, canonical: string): Inner => ({ state, output, code: 0, canonical });

  switch (word) {
    case "hostname":
      return ok("PC-A\n", "hostname");
    case "cls":
      return ok("\u001bc", "cls");
    case "ipconfig": {
      const flag = (args[0] ?? "").toLowerCase();
      if (args.length === 0) return ok(ipconfigBasic(), "ipconfig");
      if (flag === "/all" && args.length === 1) return ok(ipconfigAll(), "ipconfig /all");
      return { state, output: `\nError: unrecognized or incomplete command line.\n\nUSAGE:\n    ipconfig [/allcompartments] [/? | /all |\n                                 /renew [adapter] | /release [adapter] |\n                                 /renew6 [adapter] | /release6 [adapter] |\n                                 /flushdns | /displaydns | /registerdns |\n                                 /showclassid adapter |\n                                 /setclassid adapter [classid] |\n                                 /showclassid6 adapter |\n                                 /setclassid6 adapter [classid] ]\n`, code: 1 };
    }
    case "getmac":
      return ok(`\nPhysical Address    Transport Name\n=================== ==========================================================\n${PC_HOST.mac}   \\Device\\Tcpip_{2C6B7D0A-4E1F-4B0B-9A52-6F1D2B7A14C3}\n`, "getmac");
    case "arp":
      return runArp(state, args);
    case "ping":
      return runPing(state, args);
    default:
      return { state, output: `'${tokens[0]}' is not recognized as an internal or external command,\noperable program or batch file.\n`, code: 1 };
  }
}

function ipconfigBasic() {
  return `
Windows IP Configuration


Ethernet adapter Ethernet:

   Connection-specific DNS Suffix  . : corp.local
   IPv4 Address. . . . . . . . . . . : ${PC_HOST.ip}
   Subnet Mask . . . . . . . . . . . : ${MASK}
   Default Gateway . . . . . . . . . : ${GATEWAY_IP}
`;
}

function ipconfigAll() {
  return `
Windows IP Configuration

   Host Name . . . . . . . . . . . . : PC-A
   Primary Dns Suffix  . . . . . . . : corp.local
   Node Type . . . . . . . . . . . . : Hybrid
   IP Routing Enabled. . . . . . . . : No
   WINS Proxy Enabled. . . . . . . . : No

Ethernet adapter Ethernet:

   Connection-specific DNS Suffix  . : corp.local
   Description . . . . . . . . . . . : Intel(R) Ethernet Connection
   Physical Address. . . . . . . . . : ${PC_HOST.mac}
   DHCP Enabled. . . . . . . . . . . : No
   Autoconfiguration Enabled . . . . : Yes
   IPv4 Address. . . . . . . . . . . : ${PC_HOST.ip}(Preferred)
   Subnet Mask . . . . . . . . . . . : ${MASK}
   Default Gateway . . . . . . . . . : ${GATEWAY_IP}
   NetBIOS over Tcpip. . . . . . . . : Enabled
`;
}

function ipSortKey(ip: string) {
  return ip.split(".").reduce((sum, part) => sum * 256 + Number(part), 0);
}

function runArp(state: MachineState, args: string[]): Inner {
  const flag = (args[0] ?? "").toLowerCase();
  if (args.length === 1 && (flag === "-a" || flag === "-g")) {
    const dynamic = state.arpCache
      .map((id) => HOSTS.find((host) => host.id === id))
      .filter((host): host is NonNullable<typeof host> => Boolean(host))
      .map((host) => ({ ip: host.ip, mac: host.mac.toLowerCase(), type: "dynamic" }));
    const fixed = [
      { ip: `${SUBNET_PREFIX}255`, mac: "ff-ff-ff-ff-ff-ff", type: "static" },
      { ip: "224.0.0.22", mac: "01-00-5e-00-00-16", type: "static" },
      { ip: "224.0.0.251", mac: "01-00-5e-00-00-fb", type: "static" },
      { ip: "239.255.255.250", mac: "01-00-5e-7f-ff-fa", type: "static" },
    ];
    const rows = [...dynamic, ...fixed].sort((a, b) => ipSortKey(a.ip) - ipSortKey(b.ip));
    const body = rows.map((row) => `  ${row.ip.padEnd(22)}${row.mac.padEnd(22)}${row.type}`).join("\n");
    return { state, output: `\nInterface: ${PC_HOST.ip} --- 0x4\n  Internet Address      Physical Address      Type\n${body}\n`, code: 0, canonical: "arp -a" };
  }
  if (args.length === 0) {
    return { state, output: "\nDisplays and modifies the IP-to-Physical address translation tables used by\naddress resolution protocol (ARP).\n\nARP -s inet_addr eth_addr [if_addr]\nARP -d inet_addr [if_addr]\nARP -a [inet_addr] [-N if_addr] [-v]\n", code: 0 };
  }
  return { state, output: "The ARP command in this simulation supports: arp -a\n", code: 1 };
}

function runPing(state: MachineState, args: string[]): Inner {
  const target = args.filter((arg, index) => !arg.startsWith("-") && !(index > 0 && /^-[nl]$/i.test(args[index - 1])))[0];
  if (!target) {
    return { state, output: "\nUsage: ping [-t] [-a] [-n count] [-l size] [-f] [-i TTL] [-v TOS]\n            [-r count] [-s count] [[-j host-list] | [-k host-list]]\n            [-w timeout] [-R] [-S srcaddr] [-c compartment] [-p]\n            [-4] [-6] target_name\n", code: 1 };
  }
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(target) || target.split(".").some((part) => Number(part) > 255)) {
    return { state, output: `Ping request could not find host ${target}. Please check the name and try again.\n`, code: 1 };
  }
  const header = `\nPinging ${target} with 32 bytes of data:\n`;
  const stats = (sent: number, received: number) => {
    const lost = sent - received;
    return `\nPing statistics for ${target}:\n    Packets: Sent = ${sent}, Received = ${received}, Lost = ${lost} (${Math.round((lost / sent) * 100)}% loss),\n`;
  };
  const times = "Approximate round trip times in milli-seconds:\n    Minimum = 0ms, Maximum = 0ms, Average = 0ms\n";
  const canonical = `ping ${target}`;

  if (target === PC_HOST.ip || target === "127.0.0.1") {
    const lines = Array.from({ length: 4 }, () => `Reply from ${target}: bytes=32 time<1ms TTL=128`).join("\n");
    return { state, output: `${header}${lines}\n${stats(4, 4)}${times}`, code: 0, canonical };
  }
  const host = HOSTS.find((item) => item.ip === target);
  if (host) {
    const ttl = host.id === "gw1" || host.id === "cam-nvr" ? 64 : 128;
    const lines = Array.from({ length: 4 }, () => `Reply from ${target}: bytes=32 time<1ms TTL=${ttl}`).join("\n");
    const arpCache = state.arpCache.includes(host.id) ? state.arpCache : [...state.arpCache, host.id];
    return { state: { ...state, arpCache }, output: `${header}${lines}\n${stats(4, 4)}${times}`, code: 0, canonical };
  }
  if (target.startsWith(SUBNET_PREFIX)) {
    // Nobody answers the ARP request, so Windows reports its own address as the source of the failure.
    const lines = Array.from({ length: 4 }, () => `Reply from ${PC_HOST.ip}: Destination host unreachable.`).join("\n");
    return { state, output: `${header}${lines}\n${stats(4, 4)}`, code: 1, canonical };
  }
  const lines = Array.from({ length: 4 }, () => "Request timed out.").join("\n");
  return { state, output: `${header}${lines}\n${stats(4, 0)}`, code: 1, canonical };
}

// ---------------------------------------------------------------- switch CLI

type Pattern = { words: string[]; modes: CliMode[]; run: (state: MachineState, args: string[]) => Omit<Inner, "canonical"> };

const SHOW_MODES: CliMode[] = ["user", "privileged"];

const PLACEHOLDERS: Record<string, (token: string) => string | null> = {
  "<if>": (token) => {
    const match = /^(?:fa|fastethernet|f)(\d+\/\d+)$/i.exec(token);
    if (!match) return null;
    const name = `FastEthernet${match[1]}`;
    return PORTS.includes(name) ? name.toLowerCase() : null;
  },
  "<mac>": (token) => (/^[0-9a-f]{4}\.[0-9a-f]{4}\.[0-9a-f]{4}$/i.test(token) ? token.toLowerCase() : null),
};

function portName(normalised: string) {
  return PORTS.find((port) => port.toLowerCase() === normalised)!;
}

const PATTERNS: Pattern[] = [
  { words: ["enable"], modes: ["user"], run: (state) => ({ state: setMode(state, "privileged"), output: "", code: 0 }) },
  { words: ["disable"], modes: ["privileged"], run: (state) => ({ state: setMode(state, "user"), output: "", code: 0 }) },
  { words: ["exit"], modes: ["user", "privileged"], run: (state) => ({ state, output: "", code: 0 }) },
  {
    words: ["configure", "terminal"],
    modes: ["privileged"],
    run: (state) => ({ state: setMode(state, "config"), output: "Enter configuration commands, one per line.  End with CNTL/Z.\n", code: 0 }),
  },
  { words: ["interface", "<if>"], modes: ["config", "config-if"], run: (state, args) => ({ state: { ...state, switchSession: { mode: "config-if", iface: portName(args[0]) } }, output: "", code: 0 }) },
  { words: ["exit"], modes: ["config"], run: (state) => ({ state: setMode(state, "privileged"), output: "", code: 0 }) },
  { words: ["exit"], modes: ["config-if"], run: (state) => ({ state: setMode(state, "config"), output: "", code: 0 }) },
  { words: ["end"], modes: ["config", "config-if"], run: (state) => ({ state: setMode(state, "privileged"), output: "", code: 0 }) },
  ...(["auto", "full", "half"] as DuplexSetting[]).map((value): Pattern => ({ words: ["duplex", value], modes: ["config-if"], run: (state) => setPort(state, { duplex: value }) })),
  ...(["auto", "10", "100"] as SpeedSetting[]).map((value): Pattern => ({ words: ["speed", value], modes: ["config-if"], run: (state) => setPort(state, { speed: value }) })),
  { words: ["show", "mac", "address-table"], modes: SHOW_MODES, run: (state) => ({ state, output: macTable(null, null), code: 0 }) },
  { words: ["show", "mac", "address-table", "address", "<mac>"], modes: SHOW_MODES, run: (state, args) => ({ state, output: macTable(args[0], null), code: 0 }) },
  { words: ["show", "mac", "address-table", "interface", "<if>"], modes: SHOW_MODES, run: (state, args) => ({ state, output: macTable(null, portName(args[0])), code: 0 }) },
  { words: ["show", "interfaces", "status"], modes: SHOW_MODES, run: (state) => ({ state, output: interfacesStatus(state), code: 0 }) },
  { words: ["show", "interfaces", "<if>"], modes: SHOW_MODES, run: (state, args) => ({ state, output: interfaceDetail(state, portName(args[0])), code: 0 }) },
  { words: ["show", "running-config"], modes: ["privileged"], run: (state) => ({ state, output: runningConfig(state), code: 0 }) },
];

function setMode(state: MachineState, mode: CliMode): MachineState {
  return { ...state, switchSession: { mode, iface: mode === "config-if" ? state.switchSession.iface : null } };
}

function setPort(state: MachineState, change: Partial<PortConfig>): Omit<Inner, "canonical"> {
  const iface = state.switchSession.iface;
  if (!iface) return { state, output: "% Invalid input detected at '^' marker.\n", code: 1 };
  return { state: { ...state, ports: { ...state.ports, [iface]: { ...state.ports[iface], ...change } } }, output: "", code: 0 };
}

function runSwitch(state: MachineState, line: string, currentPrompt: string): Inner {
  const mode = state.switchSession.mode;
  const tokens = line.split(/\s+/);
  const lower = tokens.map((token) => token.toLowerCase());
  const candidates = PATTERNS.filter((pattern) => pattern.modes.includes(mode));

  // Walk the line one word at a time, keeping the patterns that still fit, so errors can point at the word that broke it.
  let alive = candidates;
  const starts: number[] = [];
  let cursor = line.indexOf(tokens[0]);
  for (const token of tokens) {
    starts.push(cursor);
    cursor = line.indexOf(token, cursor) + token.length;
    while (line[cursor] === " " || line[cursor] === "\t") cursor += 1;
  }
  const chosenWords: string[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const token = lower[index];
    const fits = (pattern: Pattern) => matchWord(pattern.words[index], token, tokens[index]) !== null;
    const fitting = alive.filter((pattern) => pattern.words.length > index && fits(pattern));
    if (fitting.length === 0) {
      const caret = " ".repeat(currentPrompt.length + (starts[index] ?? 0)) + "^";
      return { state, output: `${caret}\n% Invalid input detected at '^' marker.\n`, code: 1 };
    }
    const exact = fitting.filter((pattern) => pattern.words[index] === token || PLACEHOLDERS[pattern.words[index]]);
    const pool = exact.length > 0 ? exact : fitting;
    const keywords = new Set(pool.map((pattern) => pattern.words[index]));
    if (keywords.size > 1 && exact.length === 0) {
      return { state, output: `% Ambiguous command:  "${tokens.slice(0, index + 1).join(" ")}"\n`, code: 1 };
    }
    chosenWords.push(matchWord(pool[0].words[index], token, tokens[index])!);
    alive = pool;
  }
  const full = alive.filter((pattern) => pattern.words.length === tokens.length);
  if (full.length === 0) return { state, output: "% Incomplete command.\n", code: 1 };
  const pattern = full[0];
  const args = tokens.map((_, index) => chosenWords[index]).filter((_, index) => PLACEHOLDERS[pattern.words[index]]);
  const result = pattern.run(state, args);
  return { ...result, canonical: chosenWords.join(" ") };
}

/** The canonical form of one typed word against one pattern word, or null when it does not fit. */
function matchWord(patternWord: string | undefined, lowerToken: string, rawToken: string): string | null {
  if (patternWord === undefined) return null;
  const placeholder = PLACEHOLDERS[patternWord];
  if (placeholder) return placeholder(rawToken);
  if (patternWord === lowerToken) return patternWord;
  if (/^\d+$/.test(lowerToken)) return null;
  return patternWord.startsWith(lowerToken) ? patternWord : null;
}

// ---------------------------------------------------------------- switch output

function macTable(address: string | null, port: string | null) {
  const rows = HOSTS.map((host) => ({ mac: ciscoMac(host.mac), port: shortPort(host.port), full: host.port })).filter(
    (row) => (address ? row.mac === address : true) && (port ? row.full === port : true),
  );
  const header = "          Mac Address Table\n-------------------------------------------\n\nVlan    Mac Address       Type        Ports\n----    -----------       --------    -----\n";
  const body = rows.map((row) => `   1    ${row.mac}    DYNAMIC     ${row.port}`).join("\n");
  return `${header}${body}${body ? "\n" : ""}Total Mac Addresses for this criterion: ${rows.length}\n`;
}

function statusDuplex(config: PortConfig) {
  const link = linkState(config);
  return link.autoDuplex ? `a-${link.duplex}` : link.duplex;
}

function statusSpeed(config: PortConfig) {
  const link = linkState(config);
  return link.autoSpeed ? `a-${link.speed}` : String(link.speed);
}

function interfacesStatus(state: MachineState) {
  const rows = PORTS.map((port) => {
    const connected = Boolean(hostOnPort(port));
    const config = state.ports[port];
    const short = shortPort(port).padEnd(10);
    const name = "".padEnd(19);
    if (!connected) return `${short}${name}notconnect   1          ${"auto".padEnd(8)}${"auto".padEnd(6)}10/100BaseTX`;
    return `${short}${name}connected    1          ${statusDuplex(config).padEnd(8)}${statusSpeed(config).padEnd(6)}10/100BaseTX`;
  });
  return `Port      Name               Status       Vlan       Duplex  Speed Type\n${rows.join("\n")}\n`;
}

function interfaceDetail(state: MachineState, port: string) {
  const host = hostOnPort(port);
  const counters = BASE_COUNTERS[port];
  const config = state.ports[port];
  const link = linkState(config);
  const index = PORTS.indexOf(port) + 1;
  const mac = `0011.2233.44${String(index).padStart(2, "0")}`;
  const up = Boolean(host);
  const state1 = up ? "up, line protocol is up (connected)" : "down, line protocol is down (notconnect)";
  const duplexText = up ? `${link.duplex === "full" ? "Full" : "Half"}-duplex, ${link.speed}Mb/s` : "Auto-duplex, Auto-speed";
  const bw = link.speed === 10 ? "10000" : "100000";
  const group = (value: number) => String(value);
  return `${port} is ${state1}
  Hardware is Fast Ethernet, address is ${mac} (bia ${mac})
  MTU 1500 bytes, BW ${bw} Kbit/sec, DLY 100 usec,
     reliability 255/255, txload 1/255, rxload 1/255
  Encapsulation ARPA, loopback not set
  Keepalive set (10 sec)
  ${duplexText}, media type is 10/100BaseTX
  input flow-control is off, output flow-control is unsupported
  ARP type: ARPA, ARP Timeout 04:00:00
  Last input never, output 00:00:01, output hang never
  Input queue: 0/75/0/0 (size/max/drops/flushes); Total output drops: 0
  Queueing strategy: fifo
     ${group(counters.packetsIn)} packets input, ${group(counters.bytesIn)} bytes, 0 no buffer
     Received ${group(counters.broadcasts)} broadcasts (0 multicasts)
     ${counters.runts} runts, 0 giants, 0 throttles
     ${counters.crc} input errors, ${counters.crc} CRC, 0 frame, 0 overrun, 0 ignored
     0 watchdog, 0 multicast, 0 pad
     ${group(counters.packetsOut)} packets output, ${group(counters.bytesOut)} bytes, 0 underruns
     0 output errors, 0 collisions, 1 interface resets
     0 babbles, 0 late collision, 0 deferred
`;
}

function runningConfig(state: MachineState) {
  const blocks = PORTS.map((port) => {
    const config = state.ports[port];
    const lines = [`interface ${port}`];
    if (config.speed !== "auto") lines.push(` speed ${config.speed}`);
    if (config.duplex !== "auto") lines.push(` duplex ${config.duplex}`);
    return `${lines.join("\n")}\n!`;
  });
  return `Building configuration...\n\nCurrent configuration : 1124 bytes\n!\nversion 15.0\n!\nhostname ${SWITCH_NAME}\n!\n${blocks.join("\n")}\nend\n`;
}
