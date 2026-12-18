import { formatIp, parseIp } from "./addressing";
import type { DeviceId, MachineState } from "./types";

/**
 * The "deploy a new access switch" lab for module 15. SW is a factory-default Cisco IOS-style Catalyst
 * access switch (24 Gigabit ports and 4 SFP uplink ports) reached on its console. It has no name, no
 * secrets, no management address and no SSH. Every command changes the running configuration at once, and
 * only `copy running-config startup-config` (or `write memory`) changes the startup configuration, as the
 * lessons teach. ADMIN-PC, a Windows workstation on the management network, tests the result with ping and
 * SSH. Pings and SSH follow the configuration: a management interface that is still shut down, a missing
 * key, or a VTY line that does not allow SSH makes them fail the way the real ones would.
 */

export const SWITCH_NAME = "SW2-FL2-01";
export const MGMT_IP = "192.168.1.2";
export const MGMT_MASK = "255.255.255.0";
export const GATEWAY_IP = "192.168.1.1";
export const ADMIN_IP = "192.168.1.50";
export const SERVER_IP = "10.20.10.10";
export const USER_VLAN = 10;
export const PORT_TOTAL = 28;
const MODEL = "WS-C2960X-24TS-L";
const SERIAL = "FOC2451X0AB";
const IMAGE = "c2960x-universalk9-mz.152-7.E3.bin";
/** Ports with a cable and a device on them when the ticket is opened. */
const CABLED = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 24];
/** Port that the switch shut down for link flapping before the ticket was opened. */
const FLAPPED = "GigabitEthernet0/9";
/** Port with old error counters from a patch cable that has since been replaced. */
const NOISY = "GigabitEthernet0/5";
const START = Date.UTC(2026, 11, 17, 16, 52, 0);

export const portName = (number: number) => `GigabitEthernet0/${number}`;
const shortName = (name: string) => name.replace("GigabitEthernet", "Gi");
const portNumber = (name: string) => Number(name.split("/")[1]);
const ALL_PORTS = Array.from({ length: PORT_TOTAL }, (_, index) => portName(index + 1));

export type PortCfg = { description: string; mode: "dynamic" | "access"; vlan: number; shutdown: boolean; speed: "auto" | "10" | "100" | "1000"; duplex: "auto" | "full" | "half" };
export type VtyCfg = { login: "none" | "password" | "local"; transport: "all" | "ssh" | "telnet" };
export type Svi = { ip: string | null; mask: string | null; shutdown: boolean };
export type SwCfg = {
  hostname: string;
  enableSecret: boolean;
  enablePassword: boolean;
  passwordEncryption: boolean;
  domainLookup: boolean;
  banner: string | null;
  domain: string | null;
  gateway: string | null;
  /** Modulus size of the RSA key pair, or 0 when there is none. */
  keyBits: number;
  sshV2: boolean;
  users: { name: string; secret: boolean }[];
  /** The sixteen VTY lines, 0 to 15. */
  vty: VtyCfg[];
  /** Switch virtual interfaces by VLAN id. */
  svis: Record<string, Svi>;
  ports: Record<string, PortCfg>;
};

export type Counter = { input: number; crc: number; runts: number };

export type SwitchState = {
  running: SwCfg;
  startup: SwCfg;
  /** VLANs that exist on the switch (kept in vlan.dat on a real one, not in the configuration). */
  vlans: number[];
  /** Ports the switch shut down automatically. */
  errdisabled: string[];
  counters: Record<string, Counter>;
  /** Targets this switch has already resolved with ARP, so the first ping to each loses a packet. */
  arped: string[];
  /** Seconds since the switch booted. Every command moves it on. */
  sec: number;
  /** Seconds added to the clock by `clock set`, or null while the clock still shows the factory time. */
  clockOffset: number | null;
  log: string[];
  /** Evidence the engine recorded while the right configuration was in place (see the project tasks). */
  checks: string[];
};

function defaultCfg(): SwCfg {
  const ports: Record<string, PortCfg> = {};
  for (const name of ALL_PORTS) ports[name] = { description: "", mode: "dynamic", vlan: 1, shutdown: false, speed: "auto", duplex: "auto" };
  return {
    hostname: "Switch",
    enableSecret: false,
    enablePassword: false,
    passwordEncryption: false,
    domainLookup: true,
    banner: null,
    domain: null,
    gateway: null,
    keyBits: 0,
    sshV2: false,
    users: [],
    vty: Array.from({ length: 16 }, () => ({ login: "password" as const, transport: "all" as const })),
    svis: { "1": { ip: null, mask: null, shutdown: true } },
    ports,
  };
}

export const cloneCfg = (cfg: SwCfg): SwCfg => JSON.parse(JSON.stringify(cfg)) as SwCfg;
const sameCfg = (a: SwCfg, b: SwCfg) => JSON.stringify(a) === JSON.stringify(b);

export function emptySwitch(): SwitchState {
  const counters: Record<string, Counter> = {};
  for (const number of CABLED) counters[portName(number)] = { input: 41200 + number * 3170, crc: 0, runts: 0 };
  counters[NOISY] = { input: 188340, crc: 214, runts: 12 };
  return {
    running: defaultCfg(),
    startup: defaultCfg(),
    vlans: [1],
    errdisabled: [FLAPPED],
    counters,
    arped: [],
    sec: 0,
    clockOffset: null,
    log: [
      "00:00:41: %SYS-5-RESTART: System restarted",
      "00:02:10: %LINK-3-UPDOWN: Interface GigabitEthernet0/9, changed state to up",
      "00:02:12: %LINK-3-UPDOWN: Interface GigabitEthernet0/9, changed state to down",
      "00:02:14: %LINK-3-UPDOWN: Interface GigabitEthernet0/9, changed state to up",
      "00:02:16: %LINK-3-UPDOWN: Interface GigabitEthernet0/9, changed state to down",
      "00:02:21: %PM-4-ERR_DISABLE: link-flap error detected on Gi0/9, putting Gi0/9 in err-disable state",
    ],
    checks: [],
  };
}

function swOf(state: MachineState): SwitchState {
  return state.sw ?? emptySwitch();
}

const withSw = (state: MachineState, sw: SwitchState): MachineState => ({ ...state, sw });

function mark(sw: SwitchState, check: string): SwitchState {
  return sw.checks.includes(check) ? sw : { ...sw, checks: [...sw.checks, check] };
}

const two = (value: number) => String(value).padStart(2, "0");
const uptime = (sec: number) => `${two(Math.floor(sec / 3600))}:${two(Math.floor((sec % 3600) / 60))}:${two(sec % 60)}`;

/** Adds a log message to the switch's buffer, stamped with its uptime. */
function logged(sw: SwitchState, message: string): SwitchState {
  return { ...sw, log: [...sw.log, `${uptime(sw.sec + 41)}: ${message}`].slice(-60) };
}

// ---------------------------------------------------------------- link and interface state

const hasCable = (port: string) => CABLED.includes(portNumber(port));
type Link = "connected" | "notconnect" | "disabled" | "err-disabled";

function linkOf(sw: SwitchState, port: string): Link {
  if (sw.running.ports[port].shutdown) return "disabled";
  if (sw.errdisabled.includes(port)) return "err-disabled";
  return hasCable(port) ? "connected" : "notconnect";
}

/** An SVI is up and up when it has been enabled and at least one connected port is in its VLAN. */
function sviUp(sw: SwitchState, vlan: string) {
  const svi = sw.running.svis[vlan];
  if (!svi || svi.shutdown || !svi.ip) return false;
  return ALL_PORTS.some((port) => linkOf(sw, port) === "connected" && sw.running.ports[port].vlan === Number(vlan));
}

const inSubnet = (address: string, ip: string, mask: string) => {
  const a = parseIp(address);
  const b = parseIp(ip);
  const m = parseIp(mask);
  if (a === null || b === null || m === null) return false;
  const size = 2 ** 32 - m;
  return Math.floor(a / size) === Math.floor(b / size);
};

/** The SVI that shares a subnet with `address`, if it is up. */
function sviFor(sw: SwitchState, address: string): string | null {
  for (const [vlan, svi] of Object.entries(sw.running.svis)) {
    if (svi.ip && svi.mask && sviUp(sw, vlan) && inSubnet(address, svi.ip, svi.mask)) return vlan;
  }
  return null;
}

/** Who answers on the network: ADMIN-PC and CORE-1 on the management subnet, and a server beyond CORE-1. */
function answers(sw: SwitchState, address: string): boolean {
  if (address === MGMT_IP) return sviFor(sw, MGMT_IP) !== null;
  if (address === GATEWAY_IP || address === ADMIN_IP) return sviFor(sw, address) !== null;
  if (address === SERVER_IP) return sviFor(sw, GATEWAY_IP) !== null && sw.running.gateway === GATEWAY_IP;
  return false;
}

export function switchPrompt(state: MachineState, device: DeviceId) {
  if (device === "admin-pc") return "PS C:\\Users\\dana>";
  const name = swOf(state).running.hostname;
  const { mode, iface } = state.switchSession;
  switch (mode) {
    case "user":
      return `${name}>`;
    case "privileged":
      return `${name}#`;
    case "config":
      return `${name}(config)#`;
    default:
      if (iface?.startsWith("line:")) return `${name}(config-line)#`;
      if (iface?.startsWith("range:")) return `${name}(config-if-range)#`;
      return `${name}(config-if)#`;
  }
}

// ---------------------------------------------------------------- rendering configurations

const HASH = (label: string) => `5 $1$${label}$Kq3Zs8vYh1mLd0pT7xRb2/`;

function vtyLines(cfg: SwCfg): string[] {
  const lines: string[] = [];
  for (const [first, last] of [[0, 4], [5, 15]]) {
    let start = first;
    while (start <= last) {
      let end = start;
      const same = (a: VtyCfg, b: VtyCfg) => a.login === b.login && a.transport === b.transport;
      while (end + 1 <= last && same(cfg.vty[end + 1], cfg.vty[start])) end += 1;
      const line = cfg.vty[start];
      lines.push(`line vty ${start} ${end}`);
      if (line.login === "local") lines.push(" login local");
      else if (line.login === "password") lines.push(" login");
      lines.push(...(line.transport === "all" ? [] : [` transport input ${line.transport}`]));
      start = end + 1;
    }
  }
  return lines;
}

function portBlock(cfg: SwCfg, name: string): string[] {
  const port = cfg.ports[name];
  const lines = [`interface ${name}`];
  if (port.description) lines.push(` description ${port.description}`);
  if (port.vlan !== 1) lines.push(` switchport access vlan ${port.vlan}`);
  if (port.mode === "access") lines.push(" switchport mode access");
  if (port.speed !== "auto") lines.push(` speed ${port.speed}`);
  if (port.duplex !== "auto") lines.push(` duplex ${port.duplex}`);
  if (port.shutdown) lines.push(" shutdown");
  lines.push("!");
  return lines;
}

export function renderConfig(cfg: SwCfg): string {
  const lines = ["!", "version 15.2", "no service pad", "service timestamps debug uptime", "service timestamps log uptime", cfg.passwordEncryption ? "service password-encryption" : "no service password-encryption", "!", `hostname ${cfg.hostname}`, "!"];
  if (cfg.enableSecret) lines.push(`enable secret ${HASH("enbl")}`);
  if (cfg.enablePassword) lines.push(`enable password ${cfg.passwordEncryption ? "7 0822455D0A16" : "Weak-Password-1"}`);
  if (cfg.enableSecret || cfg.enablePassword) lines.push("!");
  if (!cfg.domainLookup) lines.push("no ip domain-lookup");
  if (cfg.domain) lines.push(`ip domain-name ${cfg.domain}`);
  if (!cfg.domainLookup || cfg.domain) lines.push("!");
  for (const user of cfg.users) lines.push(user.secret ? `username ${user.name} secret ${HASH(user.name.slice(0, 4))}` : `username ${user.name} password 7 02050D480809`);
  if (cfg.users.length) lines.push("!");
  if (cfg.sshV2) lines.push("ip ssh version 2", "!");
  for (const name of ALL_PORTS) lines.push(...portBlock(cfg, name));
  for (const [vlan, svi] of Object.entries(cfg.svis)) {
    lines.push(`interface Vlan${vlan}`, svi.ip ? ` ip address ${svi.ip} ${svi.mask}` : " no ip address");
    if (svi.shutdown) lines.push(" shutdown");
    lines.push("!");
  }
  if (cfg.gateway) lines.push(`ip default-gateway ${cfg.gateway}`);
  if (cfg.banner) lines.push(`banner motd ^C${cfg.banner}^C`);
  lines.push("!", "line con 0", ...vtyLines(cfg), "!", "end");
  return lines.join("\n");
}

function showConfig(cfg: SwCfg) {
  const body = renderConfig(cfg);
  return `Building configuration...\n\nCurrent configuration : ${body.length} bytes\n${body}\n`;
}

// ---------------------------------------------------------------- the show commands

function clockText(sw: SwitchState) {
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const date = new Date(sw.clockOffset === null ? START + sw.sec * 1000 : sw.clockOffset + sw.sec * 1000);
  const text = `${two(date.getUTCHours())}:${two(date.getUTCMinutes())}:${two(date.getUTCSeconds())}.000 UTC ${days[date.getUTCDay()]} ${months[date.getUTCMonth()]} ${date.getUTCDate()} ${date.getUTCFullYear()}`;
  return sw.clockOffset === null ? `*${text}\n` : `${text}\n`;
}

function showVersion(sw: SwitchState) {
  return `Cisco IOS Software, C2960X Software (C2960X-UNIVERSALK9-M), Version 15.2(7)E3, RELEASE SOFTWARE (fc3)
Technical Support: http://www.cisco.com/techsupport
Copyright (c) 1986-2020 by Cisco Systems, Inc.

ROM: Bootstrap program is C2960X boot loader
BOOTLDR: C2960X Boot Loader (C2960X-HBOOT-M) Version 15.2(3r)E3, RELEASE SOFTWARE (fc1)

${sw.running.hostname} uptime is ${Math.floor((sw.sec + 41) / 60)} minutes
System returned to ROM by power-on
System image file is "flash:/${IMAGE}"

cisco ${MODEL} (APM86XXX) processor (revision A0) with 524288K bytes of memory.
Processor board ID ${SERIAL}
Last reset from power-on
1 Virtual Ethernet interface
28 Gigabit Ethernet interfaces
2 Ten Gigabit Ethernet interfaces
The password-recovery mechanism is enabled.

512K bytes of flash-simulated non-volatile configuration memory.
Base ethernet MAC Address       : 00:11:22:33:44:00
Motherboard assembly number     : 73-16100-04
Model number                    : ${MODEL}
System serial number            : ${SERIAL}

Configuration register is 0xF
`;
}

function ipStatus(sw: SwitchState, name: string): { status: string; protocol: string } {
  const link = linkOf(sw, name);
  if (link === "disabled") return { status: "administratively down", protocol: "down" };
  return link === "connected" ? { status: "up", protocol: "up" } : { status: "down", protocol: "down" };
}

function showIpInterfaceBrief(sw: SwitchState) {
  const row = (name: string, ip: string, method: string, status: string, protocol: string) => `${name.padEnd(23)}${ip.padEnd(16)}YES ${method.padEnd(7)}${status.padEnd(22)}${protocol}`;
  const rows = [row("Interface", "IP-Address", "Method", "Status", "Protocol").replace("YES ", "OK? ")];
  for (const [vlan, svi] of Object.entries(sw.running.svis)) {
    const up = sviUp(sw, vlan);
    rows.push(row(`Vlan${vlan}`, svi.ip ?? "unassigned", svi.ip ? "manual" : "unset", svi.shutdown ? "administratively down" : up ? "up" : "down", up ? "up" : "down"));
  }
  for (const name of ALL_PORTS) {
    const { status, protocol } = ipStatus(sw, name);
    rows.push(row(name, "unassigned", "unset", status, protocol));
  }
  return `${rows.join("\n")}\n`;
}

function statusRow(sw: SwitchState, name: string) {
  const port = sw.running.ports[name];
  const link = linkOf(sw, name);
  const sfp = portNumber(name) > 24;
  const up = link === "connected";
  const duplex = port.duplex !== "auto" ? port.duplex : up ? "a-full" : "auto";
  const speed = port.speed !== "auto" ? port.speed : up ? "a-1000" : "auto";
  const vlan = String(port.vlan);
  return `${shortName(name).padEnd(10)}${port.description.slice(0, 18).padEnd(19)}${link.padEnd(13)}${vlan.padEnd(11)}${duplex.padEnd(8)}${speed.padEnd(7)}${sfp ? "Not Present" : "10/100/1000BaseTX"}`;
}

function showInterfacesStatus(sw: SwitchState) {
  return `Port      Name               Status       Vlan       Duplex  Speed Type\n${ALL_PORTS.map((name) => statusRow(sw, name)).join("\n")}\n`;
}

function showInterfaceDetail(sw: SwitchState, name: string) {
  const port = sw.running.ports[name];
  const link = linkOf(sw, name);
  const counter = sw.counters[name] ?? { input: 0, crc: 0, runts: 0 };
  const head = link === "disabled" ? "administratively down, line protocol is down (disabled)" : link === "connected" ? "up, line protocol is up (connected)" : link === "err-disabled" ? "down, line protocol is down (err-disabled)" : "down, line protocol is down (notconnect)";
  const duplex = link === "connected" ? `Full-duplex, ${port.speed === "auto" ? "1000" : port.speed}Mb/s` : "Auto-duplex, Auto-speed";
  const mac = `0011.2233.44${two(portNumber(name))}`;
  const output = Math.round(counter.input * 0.93);
  return `${name} is ${head}
  Hardware is Gigabit Ethernet, address is ${mac} (bia ${mac})
${port.description ? `  Description: ${port.description}\n` : ""}  MTU 1500 bytes, BW 1000000 Kbit/sec, DLY 10 usec,
     reliability 255/255, txload 1/255, rxload 1/255
  Encapsulation ARPA, loopback not set
  Keepalive set (10 sec)
  ${duplex}, media type is 10/100/1000BaseTX
  input flow-control is off, output flow-control is unsupported
  ARP type: ARPA, ARP Timeout 04:00:00
  Last input 00:00:01, output 00:00:00, output hang never
  Last clearing of "show interface" counters ${sw.checks.includes("counters:cleared") ? "00:01:00" : "never"}
  Input queue: 0/75/0/0 (size/max/drops/flushes); Total output drops: 0
  Queueing strategy: fifo
  Output queue: 0/40 (size/max)
     ${counter.input} packets input, ${counter.input * 612} bytes, 0 no buffer
     Received ${Math.round(counter.input * 0.01)} broadcasts (0 multicasts)
     ${counter.runts} runts, 0 giants, 0 throttles
     ${counter.crc + counter.runts} input errors, ${counter.crc} CRC, 0 frame, 0 overrun, 0 ignored
     0 watchdog, 0 multicast, 0 pad
     0 input packets with dribble condition detected
     ${output} packets output, ${output * 540} bytes, 0 underruns
     0 output errors, 0 collisions, 1 interface resets
     0 unknown protocol drops
     0 babbles, 0 late collision, 0 deferred
     0 lost carrier, 0 no carrier, 0 pause output
     0 output buffer failures, 0 output buffers swapped out
`;
}

function showCountersErrors(sw: SwitchState) {
  const head = "Port        Align-Err     FCS-Err    Xmit-Err     Rcv-Err  UnderSize  OutDiscards";
  const rows = ALL_PORTS.map((name) => {
    const counter = sw.counters[name] ?? { input: 0, crc: 0, runts: 0 };
    return `${shortName(name).padEnd(12)}${"0".padStart(8)}${String(counter.crc).padStart(12)}${"0".padStart(12)}${String(counter.crc).padStart(12)}${String(counter.runts).padStart(11)}${"0".padStart(13)}`;
  });
  return `${head}\n${rows.join("\n")}\n`;
}

function showLogging(sw: SwitchState) {
  return `Syslog logging: enabled (0 messages dropped, 3 messages rate-limited, 0 flushes, 0 overruns, xml disabled, filtering disabled)

No Active Message Discriminator.

No Inactive Message Discriminator.

    Console logging: level debugging, ${sw.log.length} messages logged, xml disabled,
                     filtering disabled
    Monitor logging: level debugging, 0 messages logged, xml disabled,
                     filtering disabled
    Buffer logging:  level debugging, ${sw.log.length} messages logged, xml disabled,
                    filtering disabled
    Exception Logging: size (4096 bytes)
    Count and timestamp logging messages: disabled
    File logging: disabled
    Persistent logging: disabled

No active filter modules.

    Trap logging: level informational, ${sw.log.length} message lines logged
        Logging Source-Interface:       VRF Name:

Log Buffer (4096 bytes):

${sw.log.join("\n")}
`;
}

function showIpSsh(cfg: SwCfg) {
  const tail = "Authentication timeout: 120 secs; Authentication retries: 3\n";
  if (cfg.keyBits === 0) return `SSH Disabled - version 1.99\n%Please create RSA keys (of at least 768 bits size) to enable SSH v2.\n${tail}`;
  return `SSH Enabled - version ${cfg.sshV2 ? "2.0" : "1.99"}\n${tail}`;
}

// ---------------------------------------------------------------- the command line

type Inner = { state: MachineState; output: string; code: number; canonical?: string };
type Mode = MachineState["switchSession"]["mode"];
type Ctx = "port" | "svi" | "line";
type Out = Omit<Inner, "canonical">;
type Run = (state: MachineState, args: string[]) => Out;
type Pattern = { words: string[]; modes: Mode[]; ctx?: Ctx; run: Run };

const SHOW_MODES: Mode[] = ["user", "privileged"];
const INVALID = "% Invalid input detected at '^' marker.\n";

const canonicalPort = (token: string): string | null => {
  const match = /^(?:gigabitethernet|gi|g)(\d)\/(\d{1,2})$/i.exec(token);
  if (!match || match[1] !== "0") return null;
  const number = Number(match[2]);
  return number >= 1 && number <= PORT_TOTAL ? portName(number) : null;
};

const PLACEHOLDERS: Record<string, (token: string) => string | null> = {
  "<name>": (token) => (/^[A-Za-z][A-Za-z0-9._-]{0,62}$/.test(token) ? token : null),
  "<word>": (token) => (/^\S{1,64}$/.test(token) ? token : null),
  "<domain>": (token) => (/^[A-Za-z0-9][A-Za-z0-9.-]*\.[A-Za-z]{2,}$/.test(token) ? token : null),
  "<ip>": (token) => (parseIp(token) !== null ? formatIp(parseIp(token)!) : null),
  "<mask>": (token) => {
    const value = parseIp(token);
    if (value === null) return null;
    const inverse = 2 ** 32 - 1 - value;
    return (inverse & (inverse + 1)) === 0 || inverse === 0 ? formatIp(value) : null;
  },
  "<int>": (token) => (/^\d{1,4}$/.test(token) ? String(Number(token)) : null),
  "<if>": canonicalPort,
};

function matchWord(patternWord: string | undefined, lowerToken: string, rawToken: string): string | null {
  if (patternWord === undefined) return null;
  const placeholder = PLACEHOLDERS[patternWord];
  if (placeholder) return placeholder(rawToken);
  if (patternWord === lowerToken) return patternWord;
  if (/^\d+$/.test(lowerToken)) return null;
  return patternWord.startsWith(lowerToken) ? patternWord : null;
}

const setMode = (state: MachineState, mode: Mode, iface: string | null = null): MachineState => ({ ...state, switchSession: { mode, iface } });

/** The ports a port-level command applies to. */
function targets(state: MachineState): string[] {
  const iface = state.switchSession.iface ?? "";
  if (iface.startsWith("range:")) return iface.slice(6).split(",");
  return iface.startsWith("GigabitEthernet") ? [iface] : [];
}

function ctxOf(state: MachineState): Ctx | null {
  const { mode, iface } = state.switchSession;
  if (mode !== "config-if" || !iface) return null;
  if (iface.startsWith("line:")) return "line";
  if (iface.startsWith("vlan:")) return "svi";
  return "port";
}

function editCfg(state: MachineState, change: (cfg: SwCfg) => SwCfg): Out {
  const sw = swOf(state);
  return { state: withSw(state, { ...sw, running: change(cloneCfg(sw.running)) }), output: "", code: 0 };
}

function editPorts(state: MachineState, change: (port: PortCfg) => PortCfg): Out {
  const names = targets(state);
  return editCfg(state, (cfg) => {
    for (const name of names) cfg.ports[name] = change(cfg.ports[name]);
    return cfg;
  });
}

function leaveConfig(state: MachineState): Out {
  const sw = logged(swOf(state), "%SYS-5-CONFIG_I: Configured from console by console");
  return { state: setMode(withSw(state, sw), "privileged"), output: `${uptime(swOf(state).sec + 41)}: %SYS-5-CONFIG_I: Configured from console by console\n`, code: 0 };
}

function setShutdown(state: MachineState, down: boolean): Out {
  const names = targets(state);
  let sw = swOf(state);
  const lines: string[] = [];
  const cfg = cloneCfg(sw.running);
  for (const name of names) {
    const port = cfg.ports[name];
    if (down) {
      if (sw.errdisabled.includes(name)) {
        // shutdown takes an err-disabled port out of that state; the port stays down until no shutdown.
        sw = { ...sw, errdisabled: sw.errdisabled.filter((item) => item !== name) };
        if (name === FLAPPED) sw = mark(sw, sw.checks.includes("show:logging") ? "recovered:informed" : "recovered:blind");
      }
      if (!port.shutdown) lines.push(`%LINK-5-CHANGED: Interface ${name}, changed state to administratively down`);
      port.shutdown = true;
    } else {
      if (port.shutdown && hasCable(name)) lines.push(`%LINK-3-UPDOWN: Interface ${name}, changed state to up`, `%LINEPROTO-5-UPDOWN: Line protocol on Interface ${name}, changed state to up`);
      port.shutdown = false;
    }
  }
  for (const line of lines) sw = logged(sw, line);
  return { state: withSw(state, { ...sw, running: cfg }), output: lines.length ? `${lines.map((line) => `${uptime(sw.sec + 41)}: ${line}`).join("\n")}\n` : "", code: 0 };
}

function setVlan(state: MachineState, vlan: number): Out {
  if (vlan < 1 || vlan > 4094) return { state, output: INVALID, code: 1 };
  const sw = swOf(state);
  const created = !sw.vlans.includes(vlan);
  const result = editPorts({ ...state, sw: created ? { ...sw, vlans: [...sw.vlans, vlan].sort((a, b) => a - b) } : sw }, (port) => ({ ...port, vlan }));
  return { ...result, output: created ? `% Access VLAN does not exist. Creating vlan ${vlan}\n` : "" };
}

function keyGenerate(state: MachineState, bits: number): Out {
  const cfg = swOf(state).running;
  if (cfg.hostname === "Switch") return { state, output: "% Please define a hostname other than Switch. (Do 'hostname hostname' in config mode)\n", code: 1 };
  if (!cfg.domain) return { state, output: "% Please define a domain-name first.\n(Do 'ip domain-name domain' in config mode)\n", code: 1 };
  if (bits < 360 || bits > 4096) return { state, output: "% Invalid modulus size. Choose a size between 360 and 4096.\n", code: 1 };
  const result = editCfg(state, (current) => ({ ...current, keyBits: bits }));
  const message = "%SSH-5-ENABLED: SSH 1.99 has been enabled";
  const sw = logged(swOf(result.state), message);
  return { state: withSw(result.state, sw), output: `The name for the keys will be: ${cfg.hostname}.${cfg.domain}\n% The key modulus size is ${bits} bits\n% Generating ${bits} bit RSA keys, keys will be non-exportable...\n[OK] (elapsed time was 1 seconds)\n${uptime(sw.sec + 41)}: ${message}\n`, code: 0 };
}

function sshVersion2(state: MachineState): Out {
  const cfg = swOf(state).running;
  if (cfg.keyBits < 768) return { state, output: "Please create RSA keys (of at least 768 bits size) to enable SSH v2.\n", code: 1 };
  return editCfg(state, (current) => ({ ...current, sshV2: true }));
}

function setVty(state: MachineState, change: Partial<VtyCfg>): Out {
  const [first, last] = (state.switchSession.iface ?? "line:0-0").slice(5).split("-").map(Number);
  return editCfg(state, (cfg) => {
    for (let index = first; index <= last; index += 1) cfg.vty[index] = { ...cfg.vty[index], ...change };
    return cfg;
  });
}

function save(state: MachineState, long: boolean): Out {
  const sw = swOf(state);
  const output = long ? "Destination filename [startup-config]? \nBuilding configuration...\n[OK]\n" : "Building configuration...\n[OK]\n";
  return { state: withSw(state, { ...sw, startup: cloneCfg(sw.running) }), output, code: 0 };
}

function showWith(state: MachineState, check: string, output: string): Out {
  return { state: withSw(state, mark(swOf(state), check)), output, code: 0 };
}

function interfaceStatus(state: MachineState): Out {
  const sw = swOf(state);
  // Reading the port overview after the access ports and descriptions are configured is the verification.
  const ready = swChecks.ports(state) && swChecks.described(state);
  return { state: ready ? withSw(state, mark(sw, "status:verified")) : state, output: showInterfacesStatus(sw), code: 0 };
}

function showInterface(state: MachineState, name: string): Out {
  let sw = swOf(state);
  const counter = sw.counters[name];
  if (name === NOISY && counter) {
    if (counter.crc > 0) sw = mark(sw, "counters:read");
    else if (sw.checks.includes("counters:cleared")) sw = mark(sw, "counters:confirmed");
  }
  return { state: withSw(state, sw), output: showInterfaceDetail(sw, name), code: 0 };
}

function clearCounters(state: MachineState, name: string | null): Out {
  let sw = swOf(state);
  const counters = { ...sw.counters };
  for (const key of name ? [name] : Object.keys(counters)) if (counters[key]) counters[key] = { ...counters[key], crc: 0, runts: 0, input: 0 };
  sw = { ...sw, counters };
  if (sw.checks.includes("counters:read")) sw = mark(sw, "counters:cleared");
  const message = `%CLEAR-5-COUNTERS: Clear counter on ${name ? `interface ${name}` : "all interfaces"} by console`;
  sw = logged(sw, message);
  return { state: withSw(state, sw), output: `Clear "show interface" counters on ${name ? `this interface [${name}]` : "all interfaces"} [confirm]\n${uptime(sw.sec + 41)}: ${message}\n`, code: 0 };
}

function pingFromSwitch(state: MachineState, target: string): Out {
  let sw = swOf(state);
  const head = `Type escape sequence to abort.\nSending 5, 100-byte ICMP Echos to ${target}, timeout is 2 seconds:\n`;
  if (!answers(sw, target)) return { state, output: `${head}.....\nSuccess rate is 0 percent (0/5)\n`, code: 1 };
  const first = !sw.arped.includes(target);
  if (first) sw = { ...sw, arped: [...sw.arped, target] };
  if (target === GATEWAY_IP) sw = mark(sw, "ping:gateway");
  const output = first ? `${head}.!!!!\nSuccess rate is 80 percent (4/5), round-trip min/avg/max = 1/2/8 ms\n` : `${head}!!!!!\nSuccess rate is 100 percent (5/5), round-trip min/avg/max = 1/1/2 ms\n`;
  return { state: withSw(state, sw), output, code: 0 };
}

const PATTERNS: Pattern[] = [
  { words: ["enable"], modes: ["user"], run: (state) => ({ state: setMode(state, "privileged"), output: "", code: 0 }) },
  { words: ["disable"], modes: ["privileged"], run: (state) => ({ state: setMode(state, "user"), output: "", code: 0 }) },
  { words: ["exit"], modes: ["user", "privileged"], run: (state) => ({ state, output: "", code: 0 }) },
  { words: ["configure", "terminal"], modes: ["privileged"], run: (state) => ({ state: setMode(state, "config"), output: "Enter configuration commands, one per line.  End with CNTL/Z.\n", code: 0 }) },
  { words: ["exit"], modes: ["config"], run: (state) => leaveConfig(state) },
  { words: ["exit"], modes: ["config-if"], run: (state) => ({ state: setMode(state, "config"), output: "", code: 0 }) },
  { words: ["end"], modes: ["config", "config-if"], run: (state) => leaveConfig(state) },
  // global configuration
  { words: ["hostname", "<name>"], modes: ["config"], run: (state, args) => editCfg(state, (cfg) => ({ ...cfg, hostname: args[0] })) },
  { words: ["enable", "secret", "<word>"], modes: ["config"], run: (state) => editCfg(state, (cfg) => ({ ...cfg, enableSecret: true })) },
  { words: ["no", "enable", "secret"], modes: ["config"], run: (state) => editCfg(state, (cfg) => ({ ...cfg, enableSecret: false })) },
  { words: ["enable", "password", "<word>"], modes: ["config"], run: (state) => editCfg(state, (cfg) => ({ ...cfg, enablePassword: true })) },
  { words: ["no", "enable", "password"], modes: ["config"], run: (state) => editCfg(state, (cfg) => ({ ...cfg, enablePassword: false })) },
  { words: ["service", "password-encryption"], modes: ["config"], run: (state) => editCfg(state, (cfg) => ({ ...cfg, passwordEncryption: true })) },
  { words: ["no", "service", "password-encryption"], modes: ["config"], run: (state) => editCfg(state, (cfg) => ({ ...cfg, passwordEncryption: false })) },
  { words: ["no", "ip", "domain-lookup"], modes: ["config"], run: (state) => editCfg(state, (cfg) => ({ ...cfg, domainLookup: false })) },
  { words: ["ip", "domain-lookup"], modes: ["config"], run: (state) => editCfg(state, (cfg) => ({ ...cfg, domainLookup: true })) },
  { words: ["ip", "domain-name", "<domain>"], modes: ["config"], run: (state, args) => editCfg(state, (cfg) => ({ ...cfg, domain: args[0] })) },
  { words: ["ip", "default-gateway", "<ip>"], modes: ["config"], run: (state, args) => editCfg(state, (cfg) => ({ ...cfg, gateway: args[0] })) },
  { words: ["no", "ip", "default-gateway"], modes: ["config"], run: (state) => editCfg(state, (cfg) => ({ ...cfg, gateway: null })) },
  { words: ["crypto", "key", "generate", "rsa", "modulus", "<int>"], modes: ["config"], run: (state, args) => keyGenerate(state, Number(args[0])) },
  { words: ["crypto", "key", "generate", "rsa"], modes: ["config"], run: (state) => {
      const made = keyGenerate(state, 512);
      return made.code === 0 ? { ...made, output: `How many bits in the modulus [512]: \n${made.output}` } : made;
    } },
  { words: ["crypto", "key", "zeroize", "rsa"], modes: ["config"], run: (state) => editCfg(state, (cfg) => ({ ...cfg, keyBits: 0, sshV2: false })) },
  { words: ["ip", "ssh", "version", "2"], modes: ["config"], run: (state) => sshVersion2(state) },
  { words: ["username", "<name>", "secret", "<word>"], modes: ["config"], run: (state, args) => editCfg(state, (cfg) => ({ ...cfg, users: [...cfg.users.filter((user) => user.name !== args[0]), { name: args[0], secret: true }] })) },
  { words: ["username", "<name>", "privilege", "<int>", "secret", "<word>"], modes: ["config"], run: (state, args) => editCfg(state, (cfg) => ({ ...cfg, users: [...cfg.users.filter((user) => user.name !== args[0]), { name: args[0], secret: true }] })) },
  { words: ["username", "<name>", "password", "<word>"], modes: ["config"], run: (state, args) => editCfg(state, (cfg) => ({ ...cfg, users: [...cfg.users.filter((user) => user.name !== args[0]), { name: args[0], secret: false }] })) },
  { words: ["line", "vty", "<int>", "<int>"], modes: ["config", "config-if"], run: (state, args) => {
      const first = Number(args[0]);
      const last = Number(args[1]);
      if (first > 15 || last > 15 || first > last) return { state, output: INVALID, code: 1 };
      return { state: setMode(state, "config-if", `line:${first}-${last}`), output: "", code: 0 };
    } },
  // line configuration
  { words: ["login", "local"], modes: ["config-if"], ctx: "line", run: (state) => setVty(state, { login: "local" }) },
  { words: ["login"], modes: ["config-if"], ctx: "line", run: (state) => setVty(state, { login: "password" }) },
  { words: ["no", "login"], modes: ["config-if"], ctx: "line", run: (state) => setVty(state, { login: "none" }) },
  { words: ["transport", "input", "ssh"], modes: ["config-if"], ctx: "line", run: (state) => setVty(state, { transport: "ssh" }) },
  { words: ["transport", "input", "telnet"], modes: ["config-if"], ctx: "line", run: (state) => setVty(state, { transport: "telnet" }) },
  { words: ["transport", "input", "all"], modes: ["config-if"], ctx: "line", run: (state) => setVty(state, { transport: "all" }) },
  // SVI configuration
  { words: ["ip", "address", "<ip>", "<mask>"], modes: ["config-if"], ctx: "svi", run: (state, args) => {
      const vlan = (state.switchSession.iface ?? "vlan:1").slice(5);
      return editCfg(state, (cfg) => ({ ...cfg, svis: { ...cfg.svis, [vlan]: { ...cfg.svis[vlan], ip: args[0], mask: args[1] } } }));
    } },
  { words: ["shutdown"], modes: ["config-if"], ctx: "svi", run: (state) => svi(state, true) },
  { words: ["no", "shutdown"], modes: ["config-if"], ctx: "svi", run: (state) => svi(state, false) },
  // port configuration
  { words: ["switchport", "mode", "access"], modes: ["config-if"], ctx: "port", run: (state) => editPorts(state, (port) => ({ ...port, mode: "access" })) },
  { words: ["switchport", "access", "vlan", "<int>"], modes: ["config-if"], ctx: "port", run: (state, args) => setVlan(state, Number(args[0])) },
  { words: ["no", "description"], modes: ["config-if"], ctx: "port", run: (state) => editPorts(state, (port) => ({ ...port, description: "" })) },
  { words: ["shutdown"], modes: ["config-if"], ctx: "port", run: (state) => setShutdown(state, true) },
  { words: ["no", "shutdown"], modes: ["config-if"], ctx: "port", run: (state) => setShutdown(state, false) },
  ...(["auto", "10", "100", "1000"] as const).map((value): Pattern => ({ words: ["speed", value], modes: ["config-if"], ctx: "port", run: (state) => editPorts(state, (port) => ({ ...port, speed: value })) })),
  ...(["auto", "full", "half"] as const).map((value): Pattern => ({ words: ["duplex", value], modes: ["config-if"], ctx: "port", run: (state) => editPorts(state, (port) => ({ ...port, duplex: value })) })),
  // show and test commands
  { words: ["show", "version"], modes: SHOW_MODES, run: (state) => showWith(state, "show:version", showVersion(swOf(state))) },
  { words: ["show", "clock"], modes: SHOW_MODES, run: (state) => ({ state, output: clockText(swOf(state)), code: 0 }) },
  { words: ["show", "ip", "interface", "brief"], modes: SHOW_MODES, run: (state) => ({ state, output: showIpInterfaceBrief(swOf(state)), code: 0 }) },
  { words: ["show", "interfaces", "status"], modes: SHOW_MODES, run: (state) => interfaceStatus(state) },
  { words: ["show", "interfaces", "counters", "errors"], modes: SHOW_MODES, run: (state) => ({ state, output: showCountersErrors(swOf(state)), code: 0 }) },
  { words: ["show", "interfaces", "<if>"], modes: SHOW_MODES, run: (state, args) => showInterface(state, args[0]) },
  { words: ["show", "logging"], modes: SHOW_MODES, run: (state) => showWith(state, "show:logging", showLogging(swOf(state))) },
  { words: ["show", "ip", "ssh"], modes: SHOW_MODES, run: (state) => showWith(state, swChecks.ssh(state) ? "show:ssh-on" : "show:ssh-off", showIpSsh(swOf(state).running)) },
  { words: ["show", "running-config"], modes: ["privileged"], run: (state) => ({ state, output: showConfig(swOf(state).running), code: 0 }) },
  { words: ["show", "running-config", "interface", "<if>"], modes: ["privileged"], run: (state, args) => ({ state, output: `Building configuration...\n\nCurrent configuration : 120 bytes\n!\n${portBlock(swOf(state).running, args[0]).join("\n")}\n`, code: 0 }) },
  { words: ["show", "startup-config"], modes: ["privileged"], run: (state) => ({ state, output: showConfig(swOf(state).startup), code: 0 }) },
  { words: ["copy", "running-config", "startup-config"], modes: ["privileged"], run: (state) => save(state, true) },
  { words: ["write", "memory"], modes: ["privileged"], run: (state) => save(state, false) },
  { words: ["clear", "counters"], modes: ["privileged"], run: (state) => clearCounters(state, null) },
  { words: ["clear", "counters", "<if>"], modes: ["privileged"], run: (state, args) => clearCounters(state, args[0]) },
  { words: ["ping", "<ip>"], modes: SHOW_MODES, run: (state, args) => pingFromSwitch(state, args[0]) },
];

function svi(state: MachineState, down: boolean): Out {
  const vlan = (state.switchSession.iface ?? "vlan:1").slice(5);
  const before = sviUp(swOf(state), vlan);
  const result = editCfg(state, (cfg) => ({ ...cfg, svis: { ...cfg.svis, [vlan]: { ...cfg.svis[vlan], shutdown: down } } }));
  const after = sviUp(swOf(result.state), vlan);
  if (before === after) return result;
  const lines = [`%LINK-3-UPDOWN: Interface Vlan${vlan}, changed state to ${after ? "up" : "down"}`, `%LINEPROTO-5-UPDOWN: Line protocol on Interface Vlan${vlan}, changed state to ${after ? "up" : "down"}`];
  let sw = swOf(result.state);
  for (const line of lines) sw = logged(sw, line);
  return { state: withSw(result.state, sw), output: `${lines.map((line) => `${uptime(sw.sec + 41)}: ${line}`).join("\n")}\n`, code: 0 };
}

/** Commands with free text or an unusual shape are handled before the word-by-word matcher. */
function special(state: MachineState, line: string): Inner | null {
  const mode = state.switchSession.mode;
  const banner = /^banner\s+motd\s+(\S)(.*)\1\s*$/i.exec(line);
  if (banner && mode === "config") {
    const text = banner[2].trim();
    if (!text) return { state, output: "% Please provide a banner message.\n", code: 1, canonical: "banner motd" };
    return { ...editCfg(state, (cfg) => ({ ...cfg, banner: text })), canonical: "banner motd" };
  }
  const description = /^description\s+(.+)$/i.exec(line);
  if (description && ctxOf(state) === "port") {
    return { ...editPorts(state, (port) => ({ ...port, description: description[1].trim().slice(0, 240) })), canonical: "description" };
  }
  const clock = /^clock\s+set\s+(\d{1,2}):(\d{2}):(\d{2})\s+(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/i.exec(line);
  if (clock && mode === "privileged") {
    const months = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
    const month = months.findIndex((name) => name.startsWith(clock[5].toLowerCase()) && clock[5].length >= 3);
    if (month < 0) return { state, output: INVALID, code: 1, canonical: "clock set" };
    const sw = swOf(state);
    const at = Date.UTC(Number(clock[6]), month, Number(clock[4]), Number(clock[1]), Number(clock[2]), Number(clock[3]));
    return { state: withSw(state, { ...sw, clockOffset: at - sw.sec * 1000 }), output: "", code: 0, canonical: "clock set" };
  }
  const range = /^interface\s+range\s+(.+)$/i.exec(line);
  if (range && (mode === "config" || mode === "config-if")) return { ...interfaceRange(state, range[1]), canonical: "interface range" };
  const vlan = /^interface\s+vlan\s*(\d{1,4})$/i.exec(line);
  if (vlan && (mode === "config" || mode === "config-if")) {
    const id = String(Number(vlan[1]));
    if (Number(id) < 1 || Number(id) > 4094) return { state, output: INVALID, code: 1, canonical: "interface vlan" };
    const cfgState = swOf(state).running.svis[id] ? state : editCfg(state, (cfg) => ({ ...cfg, svis: { ...cfg.svis, [id]: { ip: null, mask: null, shutdown: true } } })).state;
    return { state: setMode(cfgState, "config-if", `vlan:${id}`), output: "", code: 0, canonical: `interface vlan ${id}` };
  }
  const single = /^interface\s+(?:(gigabitethernet|gi|g)\s*)(\d\/\d{1,2})$/i.exec(line);
  if (single && (mode === "config" || mode === "config-if")) {
    const name = canonicalPort(`gi${single[2]}`);
    if (!name) return { state, output: INVALID, code: 1, canonical: "interface" };
    return { state: setMode(state, "config-if", name), output: "", code: 0, canonical: "interface gigabitethernet" };
  }
  return null;
}

/** `interface range gigabitethernet 0/1 - 20 , gigabitethernet 0/24` and similar. */
function interfaceRange(state: MachineState, spec: string): Out {
  const names: string[] = [];
  for (const part of spec.split(",")) {
    const match = /^\s*(?:gigabitethernet|gi|g)\s*(\d)\/(\d{1,2})(?:\s*-\s*(\d{1,2}))?\s*$/i.exec(part);
    if (!match || match[1] !== "0") return { state, output: `${" ".repeat(0)}% Invalid input detected at '^' marker.\n`, code: 1 };
    const first = Number(match[2]);
    const last = match[3] === undefined ? first : Number(match[3]);
    if (first < 1 || last > PORT_TOTAL || first > last) return { state, output: "% Command rejected: bad interface range.\n", code: 1 };
    for (let number = first; number <= last; number += 1) if (!names.includes(portName(number))) names.push(portName(number));
  }
  return { state: setMode(state, "config-if", `range:${names.join(",")}`), output: "", code: 0 };
}

export function runSwitchLab(state: MachineState, device: DeviceId, rawLine: string): Inner {
  const result = device === "admin-pc" ? runAdmin(state, rawLine) : runSwitchCli(state, rawLine);
  // Every command moves the switch's clock on, so uptime and log time stamps advance.
  const sw = swOf(result.state);
  return { ...result, state: withSw(result.state, { ...sw, sec: sw.sec + 7 }) };
}

function runSwitchCli(state: MachineState, rawLine: string): Inner {
  const currentPrompt = switchPrompt(state, "sw2");
  const spaced = rawLine.replace(/\s+/g, " ").trim();
  const handled = special(state, spaced);
  if (handled) return handled;
  // `gigabitethernet 0/1` and `gigabitethernet0/1` are the same port.
  const line = spaced.replace(/\b(gigabitethernet|gi|g)\s+(\d\/\d+)/gi, "$1$2");
  const mode = state.switchSession.mode;
  const ctx = ctxOf(state);
  const pipe = /^(.*?)\s*\|\s*(\S+)\s*(.*)$/.exec(line);
  const command = pipe ? pipe[1] : line;
  const tokens = command.split(/\s+/);
  const lower = tokens.map((token) => token.toLowerCase());

  let alive = PATTERNS.filter((pattern) => pattern.modes.includes(mode) && (mode !== "config-if" || !pattern.ctx || pattern.ctx === ctx || (pattern.words[0] === "line" && !pattern.ctx)));
  const starts: number[] = [];
  let cursor = command.indexOf(tokens[0]);
  for (const token of tokens) {
    starts.push(cursor);
    cursor = command.indexOf(token, cursor) + token.length;
    while (command[cursor] === " ") cursor += 1;
  }
  const chosen: string[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const fitting = alive.filter((pattern) => pattern.words.length > index && matchWord(pattern.words[index], lower[index], tokens[index]) !== null);
    if (fitting.length === 0) {
      const caret = " ".repeat(currentPrompt.length + (starts[index] ?? 0)) + "^";
      return { state, output: `${caret}\n${INVALID}`, code: 1 };
    }
    const exact = fitting.filter((pattern) => pattern.words[index] === lower[index] || PLACEHOLDERS[pattern.words[index]]);
    const pool = exact.length > 0 ? exact : fitting;
    const keywords = new Set(pool.map((pattern) => pattern.words[index]));
    if (keywords.size > 1 && exact.length === 0) return { state, output: `% Ambiguous command:  "${tokens.slice(0, index + 1).join(" ")}"\n`, code: 1 };
    chosen.push(matchWord(pool[0].words[index], lower[index], tokens[index])!);
    alive = pool;
  }
  const full = alive.filter((pattern) => pattern.words.length === tokens.length);
  if (full.length === 0) return { state, output: "% Incomplete command.\n", code: 1 };
  const pattern = full[0];
  const args = chosen.filter((_, index) => PLACEHOLDERS[pattern.words[index]]);
  const result = pattern.run(state, args);
  const canonical = chosen.join(" ");
  if (!pipe) return { ...result, canonical };
  if (chosen[0] !== "show") return { state, output: `${" ".repeat(currentPrompt.length + command.length + 1)}^\n${INVALID}`, code: 1 };
  const operation = ["include", "begin", "section"].find((word) => word.startsWith(pipe[2].toLowerCase()));
  if (!operation) return { state, output: INVALID, code: 1 };
  if (!pipe[3]) return { state, output: "% Incomplete command.\n", code: 1 };
  const kept = pipeOutput(result.output, operation, pipe[3]);
  return { ...result, output: kept.length ? `${kept.join("\n")}\n` : "", canonical: `${canonical} | ${operation} ${pipe[3]}` };
}

/** Applies `| include`, `| begin` or `| section` to a show command's output. */
function pipeOutput(output: string, operation: string, text: string) {
  const lines = output.replace(/\n$/, "").split("\n");
  if (operation === "include") return lines.filter((line) => line.includes(text));
  if (operation === "begin") {
    const start = lines.findIndex((line) => line.includes(text));
    return start < 0 ? [] : lines.slice(start);
  }
  const kept: string[] = [];
  let inside = false;
  for (const line of lines) {
    if (line.includes(text) && !line.startsWith(" ")) inside = true;
    else if (!line.startsWith(" ")) inside = false;
    if (inside) kept.push(line);
  }
  return kept;
}

// ---------------------------------------------------------------- ADMIN-PC

function runAdmin(state: MachineState, line: string): Inner {
  const tokens = line.trim().split(/\s+/);
  const word = tokens[0].toLowerCase();
  const args = tokens.slice(1);
  const sw = swOf(state);
  const cfg = sw.running;

  if (word === "hostname") return { state, output: "ADMIN-PC\n", code: 0, canonical: "hostname" };
  if (word === "cls" || word === "clear") return { state, output: "\u001bc", code: 0, canonical: "cls" };
  if (word === "ipconfig") {
    return { state, output: `\nWindows IP Configuration\n\n\nEthernet adapter Ethernet:\n\n   Connection-specific DNS Suffix  . : lab.example\n   IPv4 Address. . . . . . . . . . . : ${ADMIN_IP}\n   Subnet Mask . . . . . . . . . . . : 255.255.255.0\n   Default Gateway . . . . . . . . . : ${GATEWAY_IP}\n`, code: 0, canonical: "ipconfig" };
  }
  if (word === "ping") {
    const target = args[0];
    if (!target || parseIp(target) === null) return { state, output: `Ping request could not find host ${target ?? ""}. Please check the name and try again.\n`, code: 1 };
    const ok = target === ADMIN_IP || target === "127.0.0.1" || (target === MGMT_IP && answers(sw, MGMT_IP)) || target === GATEWAY_IP;
    const header = `\nPinging ${target} with 32 bytes of data:\n`;
    const lines = Array.from({ length: 4 }, () => (ok ? `Reply from ${target}: bytes=32 time<1ms TTL=${target === GATEWAY_IP ? 255 : 128}` : "Request timed out.")).join("\n");
    const stats = `\nPing statistics for ${target}:\n    Packets: Sent = 4, Received = ${ok ? 4 : 0}, Lost = ${ok ? 0 : 4} (${ok ? 0 : 100}% loss),\n`;
    const canonical = `ping ${target}`;
    if (ok && target === MGMT_IP) return { state: withSw(state, mark(sw, "admin:ping")), output: `${header}${lines}\n${stats}`, code: 0, canonical };
    return { state, output: `${header}${lines}\n${stats}`, code: ok ? 0 : 1, canonical };
  }
  if (word === "ssh" || word === "telnet") {
    const text = args.join(" ");
    const match = word === "ssh" ? /^(?:(\S+)@)?(\d+\.\d+\.\d+\.\d+)$/.exec(text) : /^(\d+\.\d+\.\d+\.\d+)$/.exec(text);
    if (!match) return { state, output: word === "ssh" ? "usage: ssh user@address (in this simulation, for example ssh netadmin@192.168.1.2)\n" : "usage: telnet address (in this simulation, for example telnet 192.168.1.2)\n", code: 1 };
    const user = word === "ssh" ? match[1] : undefined;
    const address = word === "ssh" ? match[2] : match[1];
    const canonical = `${word} ${address}`;
    if (address !== MGMT_IP || !answers(sw, MGMT_IP)) {
      return { state, output: word === "ssh" ? `ssh: connect to host ${address} port 22: Connection timed out\n` : `Connecting To ${address}...Could not open connection to the host, on port 23: Connect failed\n`, code: 255, canonical };
    }
    const line0 = cfg.vty[0];
    const allowed = word === "ssh" ? line0.transport === "ssh" || line0.transport === "all" : line0.transport === "telnet" || line0.transport === "all";
    if (word === "ssh" && (!allowed || cfg.keyBits === 0)) return { state, output: `ssh: connect to host ${address} port 22: Connection refused\n`, code: 255, canonical };
    if (word === "telnet" && !allowed) return { state, output: `Connecting To ${address}...Could not open connection to the host, on port 23: Connect failed\n`, code: 1, canonical };
    const banner = cfg.banner ? `${cfg.banner}\n` : "";
    if (line0.login !== "local") {
      return { state, output: `${banner}\nPassword required, but none set\n\n[Connection to ${address} closed by foreign host]\n`, code: 1, canonical };
    }
    if (word === "ssh" && (!user || !cfg.users.some((item) => item.name === user))) {
      return { state, output: `${user ?? "user"}@${address}: Permission denied (password).\n`, code: 255, canonical };
    }
    if (word === "telnet") return { state: withSw(state, mark(sw, "telnet:open")), output: `${banner}\nUser Access Verification\n\nUsername: (simulation: connected in clear text; everything typed here, including passwords, can be read on the network)\n[Connection to ${address} closed by foreign host]\n`, code: 0, canonical };
    const next = mark(sw, "ssh:ok");
    return { state: withSw(state, next), output: `(simulation: the password was accepted for ${user})\n${banner}${cfg.hostname}>\nConnection to ${address} closed.\n`, code: 0, canonical };
  }
  return { state, output: `'${tokens[0]}' is not recognized as an internal or external command,\noperable program or batch file.\n`, code: 1 };
}

// ---------------------------------------------------------------- what the project checks

export const swChecks = {
  seen: (state: MachineState, check: string) => swOf(state).checks.includes(check),
  identity: (state: MachineState) => {
    const cfg = swOf(state).running;
    return cfg.hostname === SWITCH_NAME && cfg.enableSecret && !cfg.domainLookup && Boolean(cfg.banner);
  },
  mgmt: (state: MachineState) => {
    const cfg = swOf(state).running;
    const svi = cfg.svis["1"];
    return Boolean(svi) && svi.ip === MGMT_IP && svi.mask === MGMT_MASK && !svi.shutdown && cfg.gateway === GATEWAY_IP;
  },
  ssh: (state: MachineState) => {
    const cfg = swOf(state).running;
    return Boolean(cfg.domain) && cfg.keyBits >= 2048 && cfg.sshV2 && cfg.users.some((user) => user.secret) && cfg.vty.every((line) => line.login === "local" && line.transport === "ssh");
  },
  ports: (state: MachineState) => {
    const cfg = swOf(state).running;
    for (let number = 1; number <= 20; number += 1) {
      const port = cfg.ports[portName(number)];
      if (port.mode !== "access" || port.vlan !== USER_VLAN || port.shutdown) return false;
    }
    return true;
  },
  described: (state: MachineState) => {
    const cfg = swOf(state).running;
    const uplink = cfg.ports[portName(24)];
    const unused = [21, 22, 23].every((number) => cfg.ports[portName(number)].shutdown && cfg.ports[portName(number)].description.length > 0);
    return /uplink/i.test(uplink.description) && /core-?1/i.test(uplink.description) && !uplink.shutdown && unused;
  },
  recovered: (state: MachineState) => swChecks.seen(state, "recovered:informed") && linkOf(swOf(state), FLAPPED) === "connected",
  blindRecovery: (state: MachineState) => swChecks.seen(state, "recovered:blind"),
  /** The running configuration is complete; used before saving counts. */
  complete: (state: MachineState) => swChecks.identity(state) && swChecks.mgmt(state) && swChecks.ssh(state) && swChecks.ports(state) && swChecks.described(state),
  saved: (state: MachineState) => {
    const sw = swOf(state);
    return sameCfg(sw.startup, sw.running) && swChecks.complete(state);
  },
  differs: (state: MachineState) => !sameCfg(swOf(state).running, swOf(state).startup),
};
