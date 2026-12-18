import { formatIp, parseIp } from "./addressing";
import type { DeviceId, MachineState } from "./types";

/**
 * The "publish an internal server" lab for module 11. GW1 is a Cisco IOS-style router between the office
 * (192.168.10.0/24) and the provider (203.0.113.0/24, a documentation range). The provider routes only
 * one public address to the office, 203.0.113.2, on GW1's outside interface. Nothing is marked
 * `ip nat inside` or `ip nat outside` yet and there are no NAT rules. Traffic follows what the learner
 * configures: translations are created, reused and expire only through commands, as the lessons teach.
 */

export const INSIDE_IF = "GigabitEthernet0/0";
export const OUTSIDE_IF = "GigabitEthernet0/1";
export const INSIDE_IP = "192.168.10.1";
export const OUTSIDE_IP = "203.0.113.2";
export const ISP_IP = "203.0.113.1";
export const WEB_IP = "192.168.10.20";
export const INTERNET_HOST = "198.51.100.10";
export const REMOTE_IP = "198.51.100.50";

/** What WEB1 listens on: HTTPS for customers and remote desktop for the administrator. */
const WEB_PORTS = [443, 3389];
/** What the simulated internet host listens on. */
const INTERNET_PORTS = [80, 443];

export type IfRole = "none" | "inside" | "outside";
export type AclEntry = { action: "permit" | "deny"; source: string; wildcard: string };
export type NatRule =
  | { kind: "pat"; acl: number; iface: string; overload: boolean }
  | { kind: "static"; inside: string; outside: string }
  | { kind: "port"; proto: "tcp" | "udp"; inside: string; insidePort: number; outside: string; outsidePort: number };

/** One entry in the dynamic part of the translation table. Addresses carry their port, as `ip:port`. */
export type NatEntry = { pro: "icmp" | "tcp"; insideGlobal: string; insideLocal: string; outsideLocal: string; outsideGlobal: string };

export type NatState = {
  roles: Record<string, IfRole>;
  /** Standard access lists by number, in the order the lines were entered. */
  acls: Record<string, AclEntry[]>;
  rules: NatRule[];
  dynamic: NatEntry[];
  hits: number;
  misses: number;
  nextPort: number;
  /** Evidence the engine recorded while the right configuration was in place (see the project tasks). */
  checks: string[];
};

export function emptyNat(): NatState {
  return { roles: { [INSIDE_IF]: "none", [OUTSIDE_IF]: "none" }, acls: {}, rules: [], dynamic: [], hits: 0, misses: 0, nextPort: 1, checks: [] };
}

export const NAT_HOSTS = [
  { id: "pc-a", name: "PC-A", ip: "192.168.10.50", user: "ana", gateway: INSIDE_IP, mask: "255.255.255.0", mac: "00-15-5D-0A-14-2C" },
  { id: "pc-b", name: "PC-B", ip: "192.168.10.51", user: "ben", gateway: INSIDE_IP, mask: "255.255.255.0", mac: "00-15-5D-0A-14-2D" },
  { id: "remote-pc", name: "REMOTE-PC", ip: REMOTE_IP, user: "guest", gateway: "198.51.100.1", mask: "255.255.255.0", mac: "00-15-5D-33-90-01" },
] as const;

type HostId = (typeof NAT_HOSTS)[number]["id"];

function natOf(state: MachineState): NatState {
  return state.nat ?? emptyNat();
}

export function natPrompt(state: MachineState, device: DeviceId) {
  if (device === "gw1") {
    switch (state.switchSession.mode) {
      case "user":
        return "GW1>";
      case "privileged":
        return "GW1#";
      case "config":
        return "GW1(config)#";
      default:
        return "GW1(config-if)#";
    }
  }
  const host = NAT_HOSTS.find((item) => item.id === device)!;
  return `PS C:\\Users\\${host.user}>`;
}

// ---------------------------------------------------------------- what the configuration means

/** NAT does nothing until one interface faces in and one faces out. */
function natEnabled(nat: NatState) {
  return nat.roles[INSIDE_IF] === "inside" && nat.roles[OUTSIDE_IF] === "outside";
}

/** Whether a standard access list permits an address: first matching line wins, and the end is an implicit deny. */
export function aclPermits(nat: NatState, number: number, address: string) {
  const ip = parseIp(address);
  if (ip === null) return false;
  for (const entry of nat.acls[String(number)] ?? []) {
    const matches = entry.source === "any" || (() => {
      const source = parseIp(entry.source);
      const wildcard = parseIp(entry.wildcard);
      return source !== null && wildcard !== null && (((ip ^ source) & ~wildcard) >>> 0) === 0;
    })();
    if (matches) return entry.action === "permit";
  }
  return false;
}

/** The PAT rule or whole-host static mapping that translates an inside host's own traffic, if any. */
function ruleFor(nat: NatState, address: string) {
  const whole = nat.rules.find((rule) => rule.kind === "static" && rule.inside === address);
  if (whole) return whole;
  return nat.rules.find((rule) => rule.kind === "pat" && aclPermits(nat, rule.acl, address));
}

/** The one public address the provider routes to the office. */
const routed = (address: string) => address === OUTSIDE_IP;

export function httpsPublished(nat: NatState) {
  return (
    natEnabled(nat) &&
    nat.rules.some((rule) => rule.kind === "port" && rule.proto === "tcp" && rule.inside === WEB_IP && rule.insidePort === 443 && rule.outside === OUTSIDE_IP && rule.outsidePort === 443)
  );
}

// ---------------------------------------------------------------- traffic

type Probe = { state: MachineState; reached: boolean; ttl: number; time: string; unreachable?: boolean };

const fail = (state: MachineState, unreachable = false): Probe => ({ state, reached: false, ttl: 0, time: "", unreachable });
const ok = (state: MachineState, ttl: number, time: string): Probe => ({ state, reached: true, ttl, time });

function withNat(state: MachineState, nat: NatState): MachineState {
  return { ...state, nat };
}

function mark(nat: NatState, check: string): NatState {
  return nat.checks.includes(check) ? nat : { ...nat, checks: [...nat.checks, check] };
}

/** Translate one inside host's traffic on its way out. */
function outbound(nat: NatState, hostIp: string, pro: "icmp" | "tcp", destination: string, port: number): { nat: NatState; delivered: boolean } {
  if (!natEnabled(nat)) return { nat, delivered: false };
  const rule = ruleFor(nat, hostIp);
  if (!rule) return { nat: { ...nat, misses: nat.misses + (pro === "icmp" ? 4 : 1) }, delivered: false };
  const global = rule.kind === "static" ? rule.outside : rule.kind === "pat" ? (rule.iface === OUTSIDE_IF ? OUTSIDE_IP : INSIDE_IP) : "";
  // Without `overload`, one inside host at a time may use the single public address.
  if (rule.kind === "pat" && !rule.overload && nat.dynamic.some((entry) => entry.insideGlobal.startsWith(`${global}:`) && !entry.insideLocal.startsWith(`${hostIp}:`))) {
    return { nat: { ...nat, misses: nat.misses + (pro === "icmp" ? 4 : 1) }, delivered: false };
  }
  const existing = pro === "icmp" ? nat.dynamic.find((entry) => entry.pro === "icmp" && entry.insideLocal.startsWith(`${hostIp}:`) && entry.outsideLocal.startsWith(`${destination}:`)) : undefined;
  if (existing) return { nat: { ...nat, hits: nat.hits + 8 }, delivered: routed(global) };
  const id = nat.nextPort;
  const port1 = pro === "icmp" ? id : 49152 + id;
  const entry: NatEntry = {
    pro,
    insideGlobal: `${global}:${port1}`,
    insideLocal: `${hostIp}:${port1}`,
    outsideLocal: `${destination}:${pro === "icmp" ? id : port}`,
    outsideGlobal: `${destination}:${pro === "icmp" ? id : port}`,
  };
  // The first packet of a flow misses the table and creates the entry; the rest, and every reply, hit it.
  const packets = pro === "icmp" ? 7 : 2;
  return { nat: { ...nat, dynamic: [...nat.dynamic, entry], nextPort: id + 1, hits: nat.hits + packets, misses: nat.misses + 1 }, delivered: routed(global) };
}

const PUBLIC_REPLIES = new Set([ISP_IP, INTERNET_HOST, REMOTE_IP]);

function probe(state: MachineState, from: HostId, destination: string, pro: "icmp" | "tcp", port: number): Probe {
  const host = NAT_HOSTS.find((item) => item.id === from)!;
  const nat = natOf(state);
  if (destination === host.ip) return pro === "icmp" ? ok(state, 128, "<1ms") : fail(state);

  if (from === "remote-pc") {
    if (destination === OUTSIDE_IP) {
      if (pro === "icmp") return ok(state, 254, "17ms");
      return inbound(state, nat, port);
    }
    if (destination === ISP_IP) return pro === "icmp" ? ok(state, 254, "9ms") : fail(state);
    if (destination === INTERNET_HOST) return pro === "icmp" ? ok(state, 117, "12ms") : INTERNET_PORTS.includes(port) ? ok(state, 117, "12ms") : fail(state);
    // Private addresses are not routed on the internet, and nothing else answers.
    return fail(state);
  }

  // An inside PC.
  if (destination.startsWith("192.168.10.")) {
    if (destination === INSIDE_IP) return pro === "icmp" ? ok(state, 255, "<1ms") : fail(state);
    if (destination === WEB_IP) return pro === "icmp" || WEB_PORTS.includes(port) ? ok(state, 128, "<1ms") : fail(state);
    if (NAT_HOSTS.some((item) => item.ip === destination)) return pro === "icmp" ? ok(state, 128, "<1ms") : fail(state);
    return fail(state, true);
  }
  // Pinging the router's own outside address needs no translation: the router answers it. A connection to a
  // port on it from inside goes nowhere (nothing on the router listens, and an inside client cannot loop back
  // to a published server through the public address).
  if (destination === OUTSIDE_IP) return pro === "icmp" ? ok(state, 255, "<1ms") : fail(state);
  const { nat: after, delivered } = outbound(nat, host.ip, pro, destination, port);
  let next = withNat(state, after);
  if (!delivered) return fail(next);
  const answers = PUBLIC_REPLIES.has(destination) && (pro === "icmp" || (destination === INTERNET_HOST && INTERNET_PORTS.includes(port)));
  if (!answers) return fail(next);
  next = withNat(next, mark(natOf(next), `inside:${from}`));
  return ok(next, destination === ISP_IP ? 254 : 116, "18ms");
}

/** A connection from the internet to a port on the office's one public address. */
function inbound(state: MachineState, nat: NatState, port: number): Probe {
  if (!natEnabled(nat)) return fail(state);
  const whole = nat.rules.find((rule) => rule.kind === "static" && rule.outside === OUTSIDE_IP);
  const forward = nat.rules.find((rule) => rule.kind === "port" && rule.proto === "tcp" && rule.outside === OUTSIDE_IP && rule.outsidePort === port);
  const target = forward && forward.kind === "port" ? { ip: forward.inside, port: forward.insidePort } : whole && whole.kind === "static" ? { ip: whole.inside, port } : null;
  // No rule matches an unsolicited packet from outside: it is dropped.
  if (!target) return fail(withNat(state, { ...nat, misses: nat.misses + 1 }));
  if (target.ip !== WEB_IP || !WEB_PORTS.includes(target.port)) return fail(withNat(state, { ...nat, hits: nat.hits + 1 }));
  const id = nat.nextPort;
  const entry: NatEntry = {
    pro: "tcp",
    insideGlobal: `${OUTSIDE_IP}:${port}`,
    insideLocal: `${target.ip}:${target.port}`,
    outsideLocal: `${REMOTE_IP}:${49152 + id}`,
    outsideGlobal: `${REMOTE_IP}:${49152 + id}`,
  };
  let next: NatState = { ...nat, dynamic: [...nat.dynamic, entry], nextPort: id + 1, hits: nat.hits + 2, misses: nat.misses + 1 };
  if (port === 443) next = mark(next, "outside:https");
  return ok(withNat(state, next), 63, "19ms");
}

// ---------------------------------------------------------------- Windows hosts

type Inner = { state: MachineState; output: string; code: number; canonical?: string };

const TOO_FEW = "\nUsage: ping [-t] [-a] [-n count] [-l size] [-f] [-i TTL] [-v TOS]\n            [-r count] [-s count] [[-j host-list] | [-k host-list]]\n            [-w timeout] [-R] [-S srcaddr] [-c compartment] [-p]\n            [-4] [-6] target_name\n";

function powershellMissing(word: string) {
  return `${word} : The term '${word}' is not recognized as the name of a cmdlet, function, script file, or operable program. Check the spelling of the name, or if a path was included, verify that the path is correct and try again.\nAt line:1 char:1\n+ ${word}\n+ ${"~".repeat(word.length)}\n    + CategoryInfo          : ObjectNotFound: (${word}:String) [], CommandNotFoundException\n    + FullyQualifiedErrorId : CommandNotFoundException\n`;
}

export function runNatHost(state: MachineState, device: DeviceId, line: string): Inner {
  const host = NAT_HOSTS.find((item) => item.id === device)!;
  const tokens = line.split(/\s+/);
  const word = tokens[0].toLowerCase();
  const args = tokens.slice(1);
  const done = (output: string, canonical: string, code = 0): Inner => ({ state, output, code, canonical });

  switch (word) {
    case "hostname":
      return done(`${host.name}\n`, "hostname");
    case "cls":
    case "clear":
      return done("\u001bc", "cls");
    case "ipconfig": {
      const flag = (args[0] ?? "").toLowerCase();
      if (args.length === 0 || (flag === "/all" && args.length === 1)) return done(ipconfig(host, flag === "/all"), flag === "/all" ? "ipconfig /all" : "ipconfig");
      return done("\nError: unrecognized or incomplete command line.\n\nUSAGE:\n    ipconfig [/allcompartments] [/? | /all |\n                                 /renew [adapter] | /release [adapter] ]\n", "ipconfig", 1);
    }
    case "ping":
      return ping(state, host, args);
    case "test-netconnection":
    case "tnc":
      return testNetConnection(state, host, args);
    default:
      return { state, output: powershellMissing(tokens[0]), code: 1 };
  }
}

function ipconfig(host: (typeof NAT_HOSTS)[number], all: boolean) {
  const extra = all ? [`   Description . . . . . . . . . . . : Intel(R) Ethernet Connection`, `   Physical Address. . . . . . . . . : ${host.mac}`, "   DHCP Enabled. . . . . . . . . . . : No"] : [];
  return `\nWindows IP Configuration\n\n${all ? `   Host Name . . . . . . . . . . . . : ${host.name}\n\n` : ""}Ethernet adapter Ethernet:\n\n   Connection-specific DNS Suffix  . : \n${extra.length ? `${extra.join("\n")}\n` : ""}   IPv4 Address. . . . . . . . . . . : ${host.ip}\n   Subnet Mask . . . . . . . . . . . : ${host.mask}\n   Default Gateway . . . . . . . . . : ${host.gateway}\n`;
}

function validAddress(text: string) {
  return parseIp(text) !== null;
}

function ping(state: MachineState, host: (typeof NAT_HOSTS)[number], args: string[]): Inner {
  const target = args.filter((arg, index) => !arg.startsWith("-") && !(index > 0 && /^-[nl]$/i.test(args[index - 1])))[0];
  if (!target) return { state, output: TOO_FEW, code: 1 };
  if (!validAddress(target)) return { state, output: `Ping request could not find host ${target}. Please check the name and try again.\n`, code: 1 };
  const canonical = `ping ${target}`;
  const result = probe(state, host.id, formatIp(parseIp(target)!), "icmp", 0);
  const header = `\nPinging ${target} with 32 bytes of data:\n`;
  const rows = (text: string) => Array.from({ length: 4 }, () => text).join("\n");
  if (result.reached) {
    const times = result.time === "<1ms" ? "0ms" : result.time;
    const text = `Reply from ${target}: bytes=32 time${result.time === "<1ms" ? "<1ms" : `=${result.time}`} TTL=${result.ttl}`;
    return { state: result.state, output: `${header}${rows(text)}\n\nPing statistics for ${target}:\n    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),\nApproximate round trip times in milli-seconds:\n    Minimum = ${times}, Maximum = ${times}, Average = ${times}\n`, code: 0, canonical };
  }
  const text = result.unreachable ? `Reply from ${host.ip}: Destination host unreachable.` : "Request timed out.";
  const received = result.unreachable ? 4 : 0;
  const lost = 4 - received;
  return { state: result.state, output: `${header}${rows(text)}\n\nPing statistics for ${target}:\n    Packets: Sent = 4, Received = ${received}, Lost = ${lost} (${lost * 25}% loss),\n`, code: 1, canonical };
}

function testNetConnection(state: MachineState, host: (typeof NAT_HOSTS)[number], args: string[]): Inner {
  const lower = args.map((arg) => arg.toLowerCase());
  const portAt = lower.findIndex((arg) => arg === "-port" || arg === "-commontcpport");
  const target = args.find((arg, index) => !arg.startsWith("-") && !(portAt >= 0 && index === portAt + 1));
  if (!target) return { state, output: "\nTest-NetConnection : A parameter is missing: the computer name to test.\n", code: 1 };
  if (!validAddress(target)) return { state, output: `WARNING: Name resolution of ${target} failed\n`, code: 1 };
  const address = formatIp(parseIp(target)!);
  const pingProbe = probe(state, host.id, address, "icmp", 0);
  const ping1 = pingProbe.reached;
  const head = `ComputerName           : ${target}\nRemoteAddress          : ${address}\n`;
  const tail = `InterfaceAlias         : Ethernet\nSourceAddress          : ${host.ip}\nPingSucceeded          : ${ping1 ? "True" : "False"}\n${ping1 ? `PingReplyDetails (RTT) : ${pingProbe.time === "<1ms" ? "0" : pingProbe.time.replace("ms", "")} ms\n` : ""}`;
  const warnPing = ping1 ? "" : `WARNING: Ping to ${target} failed with status: TimedOut\n`;

  if (portAt < 0) {
    return { state: pingProbe.state, output: `${warnPing}\n${head}${tail}`, code: ping1 ? 0 : 1, canonical: `test-netconnection ${address}` };
  }
  const port = Number(lower[portAt + 1]);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return { state, output: "Test-NetConnection : Cannot validate argument on parameter 'Port'. The port must be a number from 1 to 65535.\n", code: 1 };
  }
  let result = probe(pingProbe.state, host.id, address, "tcp", port);
  // The test that proves the published server is closed except for HTTPS only counts while HTTPS really is published.
  if (!result.reached && host.id === "remote-pc" && address === OUTSIDE_IP && port === 3389 && httpsPublished(natOf(result.state))) {
    result = { ...result, state: withNat(result.state, mark(natOf(result.state), "outside:rdp-closed")) };
  }
  const canonical = `test-netconnection ${address} -port ${port}`;
  const body = `${head}RemotePort             : ${port}\n${tail}TcpTestSucceeded       : ${result.reached ? "True" : "False"}\n`;
  return { state: result.state, output: `${warnPing}${result.reached ? "" : `WARNING: TCP connect to (${address} : ${port}) failed\n`}\n${body}`, code: result.reached ? 0 : 1, canonical };
}

// ---------------------------------------------------------------- GW1 command line

type Mode = MachineState["switchSession"]["mode"];
type Run = (state: MachineState, args: string[]) => Omit<Inner, "canonical">;
type Pattern = { words: string[]; modes: Mode[]; run: Run };

const SHOW_MODES: Mode[] = ["user", "privileged"];
const INTERFACES = [INSIDE_IF, OUTSIDE_IF];

const PLACEHOLDERS: Record<string, (token: string) => string | null> = {
  "<if>": (token) => {
    const match = /^([a-z]+)(0\/[01])$/i.exec(token);
    if (!match || match[1].length < 1 || !"gigabitethernet".startsWith(match[1].toLowerCase())) return null;
    const name = `GigabitEthernet${match[2]}`;
    return INTERFACES.includes(name) ? name : null;
  },
  "<ip>": (token) => (parseIp(token) !== null && /^\d+\.\d+\.\d+\.\d+$/.test(token) ? formatIp(parseIp(token)!) : null),
  "<acl>": (token) => (/^\d+$/.test(token) && Number(token) >= 1 && Number(token) <= 99 ? String(Number(token)) : null),
  "<port>": (token) => (/^\d+$/.test(token) && Number(token) >= 1 && Number(token) <= 65535 ? String(Number(token)) : null),
};

function natSet(state: MachineState, change: (nat: NatState) => NatState): Omit<Inner, "canonical"> {
  return { state: withNat(state, change(natOf(state))), output: "", code: 0 };
}

function setMode(state: MachineState, mode: Mode): MachineState {
  return { ...state, switchSession: { mode, iface: mode === "config-if" ? state.switchSession.iface : null } };
}

function setRole(state: MachineState, role: IfRole): Omit<Inner, "canonical"> {
  const iface = state.switchSession.iface;
  if (!iface) return { state, output: "% Invalid input detected at '^' marker.\n", code: 1 };
  return natSet(state, (nat) => ({ ...nat, roles: { ...nat.roles, [iface]: role } }));
}

function clearRole(state: MachineState, role: IfRole): Omit<Inner, "canonical"> {
  const iface = state.switchSession.iface;
  if (!iface) return { state, output: "% Invalid input detected at '^' marker.\n", code: 1 };
  return natSet(state, (nat) => ({ ...nat, roles: { ...nat.roles, [iface]: nat.roles[iface] === role ? "none" : nat.roles[iface] } }));
}

function addAcl(state: MachineState, number: string, entry: AclEntry): Omit<Inner, "canonical"> {
  return natSet(state, (nat) => ({ ...nat, acls: { ...nat.acls, [number]: [...(nat.acls[number] ?? []), entry] } }));
}

function addRule(state: MachineState, rule: NatRule): Omit<Inner, "canonical"> {
  const key = ruleText(rule);
  return natSet(state, (nat) => {
    // A rule that is already there stays once; the router does not stack duplicates.
    if (nat.rules.some((item) => ruleText(item) === key)) return nat;
    return { ...nat, rules: [...nat.rules, rule] };
  });
}

function removeRule(state: MachineState, rule: NatRule): Omit<Inner, "canonical"> {
  const key = ruleText(rule);
  return natSet(state, (nat) => ({ ...nat, rules: nat.rules.filter((item) => ruleText(item) !== key) }));
}

function ruleText(rule: NatRule) {
  if (rule.kind === "pat") return `ip nat inside source list ${rule.acl} interface ${rule.iface}${rule.overload ? " overload" : ""}`;
  if (rule.kind === "static") return `ip nat inside source static ${rule.inside} ${rule.outside}`;
  return `ip nat inside source static ${rule.proto} ${rule.inside} ${rule.insidePort} ${rule.outside} ${rule.outsidePort}`;
}

const PAT = (args: string[], overload: boolean): NatRule => ({ kind: "pat", acl: Number(args[0]), iface: args[1], overload });
const PORT = (proto: "tcp" | "udp", args: string[]): NatRule => ({ kind: "port", proto, inside: args[0], insidePort: Number(args[1]), outside: args[2], outsidePort: Number(args[3]) });
const WHOLE = (args: string[]): NatRule => ({ kind: "static", inside: args[0], outside: args[1] });

/** The `ip nat inside source ...` shapes, each as an addition and as its `no` form. */
const NAT_SHAPES: { words: string[]; rule: (args: string[]) => NatRule }[] = [
  { words: ["list", "<acl>", "interface", "<if>", "overload"], rule: (args) => PAT(args, true) },
  { words: ["list", "<acl>", "interface", "<if>"], rule: (args) => PAT(args, false) },
  { words: ["static", "<ip>", "<ip>"], rule: WHOLE },
  { words: ["static", "tcp", "<ip>", "<port>", "<ip>", "<port>"], rule: (args) => PORT("tcp", args) },
  { words: ["static", "udp", "<ip>", "<port>", "<ip>", "<port>"], rule: (args) => PORT("udp", args) },
];

const NAT_PREFIX = ["ip", "nat", "inside", "source"];

const PATTERNS: Pattern[] = [
  { words: ["enable"], modes: ["user"], run: (state) => ({ state: setMode(state, "privileged"), output: "", code: 0 }) },
  { words: ["disable"], modes: ["privileged"], run: (state) => ({ state: setMode(state, "user"), output: "", code: 0 }) },
  { words: ["exit"], modes: ["user", "privileged"], run: (state) => ({ state, output: "", code: 0 }) },
  { words: ["configure", "terminal"], modes: ["privileged"], run: (state) => ({ state: setMode(state, "config"), output: "Enter configuration commands, one per line.  End with CNTL/Z.\n", code: 0 }) },
  { words: ["interface", "<if>"], modes: ["config", "config-if"], run: (state, args) => ({ state: { ...state, switchSession: { mode: "config-if", iface: args[0] } }, output: "", code: 0 }) },
  { words: ["exit"], modes: ["config"], run: (state) => ({ state: setMode(state, "privileged"), output: "", code: 0 }) },
  { words: ["exit"], modes: ["config-if"], run: (state) => ({ state: setMode(state, "config"), output: "", code: 0 }) },
  { words: ["end"], modes: ["config", "config-if"], run: (state) => ({ state: setMode(state, "privileged"), output: "", code: 0 }) },
  { words: ["ip", "nat", "inside"], modes: ["config-if"], run: (state) => setRole(state, "inside") },
  { words: ["ip", "nat", "outside"], modes: ["config-if"], run: (state) => setRole(state, "outside") },
  { words: ["no", "ip", "nat", "inside"], modes: ["config-if"], run: (state) => clearRole(state, "inside") },
  { words: ["no", "ip", "nat", "outside"], modes: ["config-if"], run: (state) => clearRole(state, "outside") },
  { words: ["access-list", "<acl>", "permit", "<ip>", "<ip>"], modes: ["config"], run: (state, args) => addAcl(state, args[0], { action: "permit", source: args[1], wildcard: args[2] }) },
  { words: ["access-list", "<acl>", "permit", "any"], modes: ["config"], run: (state, args) => addAcl(state, args[0], { action: "permit", source: "any", wildcard: "0.0.0.0" }) },
  { words: ["access-list", "<acl>", "deny", "<ip>", "<ip>"], modes: ["config"], run: (state, args) => addAcl(state, args[0], { action: "deny", source: args[1], wildcard: args[2] }) },
  { words: ["access-list", "<acl>", "deny", "any"], modes: ["config"], run: (state, args) => addAcl(state, args[0], { action: "deny", source: "any", wildcard: "0.0.0.0" }) },
  { words: ["no", "access-list", "<acl>"], modes: ["config"], run: (state, args) => natSet(state, (nat) => ({ ...nat, acls: Object.fromEntries(Object.entries(nat.acls).filter(([key]) => key !== args[0])) })) },
  ...NAT_SHAPES.map((shape): Pattern => ({ words: [...NAT_PREFIX, ...shape.words], modes: ["config", "config-if"], run: (state, args) => addRule(state, shape.rule(args)) })),
  ...NAT_SHAPES.map((shape): Pattern => ({ words: ["no", ...NAT_PREFIX, ...shape.words], modes: ["config", "config-if"], run: (state, args) => removeRule(state, shape.rule(args)) })),
  { words: ["show", "ip", "nat", "translations"], modes: SHOW_MODES, run: (state) => showTranslations(state) },
  { words: ["show", "ip", "nat", "statistics"], modes: SHOW_MODES, run: (state) => showStatistics(state) },
  { words: ["show", "ip", "interface", "brief"], modes: SHOW_MODES, run: (state) => ({ state, output: interfaceBrief(natOf(state)), code: 0 }) },
  { words: ["show", "access-lists"], modes: SHOW_MODES, run: (state) => ({ state, output: accessLists(natOf(state)), code: 0 }) },
  { words: ["show", "running-config"], modes: ["privileged"], run: (state) => ({ state, output: runningConfig(natOf(state)), code: 0 }) },
  { words: ["clear", "ip", "nat", "translation", "*"], modes: ["privileged"], run: (state) => natSet(state, (nat) => ({ ...nat, dynamic: [] })) },
  { words: ["ping", "<ip>"], modes: SHOW_MODES, run: (state, args) => routerPing(state, args[0]) },
];

function runRouter(state: MachineState, line: string): Inner {
  const mode = state.switchSession.mode;
  const currentPrompt = natPrompt(state, "gw1");
  const tokens = line.split(/\s+/);
  const lower = tokens.map((token) => token.toLowerCase());
  const candidates = PATTERNS.filter((pattern) => pattern.modes.includes(mode));

  let alive = candidates;
  const starts: number[] = [];
  let cursor = line.indexOf(tokens[0]);
  for (const token of tokens) {
    starts.push(cursor);
    cursor = line.indexOf(token, cursor) + token.length;
    while (line[cursor] === " " || line[cursor] === "\t") cursor += 1;
  }
  const chosen: string[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const fitting = alive.filter((pattern) => pattern.words.length > index && matchWord(pattern.words[index], lower[index], tokens[index]) !== null);
    if (fitting.length === 0) {
      const caret = " ".repeat(currentPrompt.length + (starts[index] ?? 0)) + "^";
      return { state, output: `${caret}\n% Invalid input detected at '^' marker.\n`, code: 1 };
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
  return { ...pattern.run(state, args), canonical: chosen.join(" ") };
}

function matchWord(patternWord: string | undefined, lowerToken: string, rawToken: string): string | null {
  if (patternWord === undefined) return null;
  const placeholder = PLACEHOLDERS[patternWord];
  if (placeholder) return placeholder(rawToken);
  if (patternWord === lowerToken) return patternWord;
  if (/^\d+$/.test(lowerToken) || lowerToken === "*") return null;
  return patternWord.startsWith(lowerToken) ? patternWord : null;
}

export function runNat(state: MachineState, device: DeviceId, line: string): Inner {
  return device === "gw1" ? runRouter(state, line) : runNatHost(state, device, line);
}

// ---------------------------------------------------------------- GW1 output

function routerPing(state: MachineState, target: string): Omit<Inner, "canonical"> {
  const up = target === INSIDE_IP || target === OUTSIDE_IP || target === WEB_IP || NAT_HOSTS.some((host) => host.ip === target) || PUBLIC_REPLIES.has(target);
  const head = `Type escape sequence to abort.\nSending 5, 100-byte ICMP Echos to ${target}, timeout is 2 seconds:\n`;
  if (up) return { state, output: `${head}!!!!!\nSuccess rate is 100 percent (5/5), round-trip min/avg/max = 1/2/4 ms\n`, code: 0 };
  return { state, output: `${head}.....\nSuccess rate is 0 percent (0/5)\n`, code: 1 };
}

function column(text: string, width: number) {
  return text.length >= width ? `${text} ` : text.padEnd(width);
}

function showTranslations(state: MachineState): Omit<Inner, "canonical"> {
  const nat = natOf(state);
  const rows: string[] = [];
  const row = (pro: string, inG: string, inL: string, outL: string, outG: string) => `${pro.padEnd(5)}${column(inG, 19)}${column(inL, 19)}${column(outL, 19)}${outG}`.trimEnd();
  for (const rule of nat.rules) {
    if (rule.kind === "static") rows.push(row("---", rule.outside, rule.inside, "---", "---"));
    if (rule.kind === "port") rows.push(row(rule.proto, `${rule.outside}:${rule.outsidePort}`, `${rule.inside}:${rule.insidePort}`, "---", "---"));
  }
  for (const entry of nat.dynamic) rows.push(row(entry.pro, entry.insideGlobal, entry.insideLocal, entry.outsideLocal, entry.outsideGlobal));
  if (rows.length === 0) return { state, output: "", code: 0 };
  const header = `${"Pro".padEnd(5)}${column("Inside global", 19)}${column("Inside local", 19)}${column("Outside local", 19)}Outside global`;
  let next = state;
  // The table is only worth reading once traffic has crossed it: both the static entries and live ones.
  if (nat.dynamic.length > 0 && nat.rules.length > 0) next = withNat(state, mark(nat, "show:translations"));
  return { state: next, output: `${header}\n${rows.join("\n")}\n`, code: 0 };
}

function showStatistics(state: MachineState): Omit<Inner, "canonical"> {
  const nat = natOf(state);
  const statics = nat.rules.filter((rule) => rule.kind !== "pat").length;
  const dynamic = nat.dynamic.length;
  const total = statics + dynamic;
  const outside = INTERFACES.filter((name) => nat.roles[name] === "outside");
  const inside = INTERFACES.filter((name) => nat.roles[name] === "inside");
  const pats = nat.rules.filter((rule) => rule.kind === "pat");
  const lines = [`Total active translations: ${total} (${statics} static, ${dynamic} dynamic; ${nat.rules.filter((rule) => rule.kind === "port").length + dynamic} extended)`];
  lines.push(`Peak translations: ${Math.max(total, nat.dynamic.length)}, occurred 00:00:${String(Math.min(59, nat.nextPort + 10)).padStart(2, "0")} ago`);
  lines.push("Outside interfaces:", ...outside.map((name) => `  ${name}`), "Inside interfaces:", ...inside.map((name) => `  ${name}`));
  lines.push(`Hits: ${nat.hits}  Misses: ${nat.misses}`);
  lines.push(`CEF Translated packets: ${nat.hits}, CEF Punted packets: 0`, "Expired translations: 0");
  if (pats.length > 0) {
    lines.push("Dynamic mappings:", "-- Inside Source");
    pats.forEach((rule, index) => {
      if (rule.kind === "pat") lines.push(`[Id: ${index + 1}] access-list ${rule.acl} interface ${rule.iface} refcount ${dynamic}`);
    });
  }
  lines.push("Total doors: 0", "Appl doors: 0", "Normal doors: 0", "Queued Packets: 0");
  const next = nat.hits > 0 ? withNat(state, mark(nat, "show:statistics")) : state;
  return { state: next, output: `${lines.join("\n")}\n`, code: 0 };
}

function interfaceBrief(nat: NatState) {
  void nat;
  return `Interface              IP-Address      OK? Method Status                Protocol\n${"GigabitEthernet0/0".padEnd(23)}${INSIDE_IP.padEnd(16)}YES manual up                    up\n${"GigabitEthernet0/1".padEnd(23)}${OUTSIDE_IP.padEnd(16)}YES manual up                    up\n`;
}

function aclLines(nat: NatState) {
  const out: string[] = [];
  for (const [number, entries] of Object.entries(nat.acls)) {
    out.push(`access-list ${number} ${entries.map((entry) => `${entry.action} ${entry.source === "any" ? "any" : `${entry.source} ${entry.wildcard}`}`).join(`\naccess-list ${number} `)}`);
  }
  return out;
}

function accessLists(nat: NatState) {
  const blocks = Object.entries(nat.acls)
    .filter(([, entries]) => entries.length > 0)
    .map(([number, entries]) => `Standard IP access list ${number}\n${entries.map((entry, index) => `    ${(index + 1) * 10} ${entry.action} ${entry.source === "any" ? "any" : `${entry.source}, wildcard bits ${entry.wildcard}`}`).join("\n")}`);
  return blocks.length ? `${blocks.join("\n")}\n` : "";
}

function runningConfig(nat: NatState) {
  const iface = (name: string, ip: string) => `interface ${name}\n ip address ${ip} 255.255.255.0${nat.roles[name] === "inside" ? "\n ip nat inside" : nat.roles[name] === "outside" ? "\n ip nat outside" : ""}\n duplex auto\n speed auto\n!`;
  const rules = nat.rules.map(ruleText);
  const body = [`!\nversion 15.2\n!\nhostname GW1\n!`, iface(INSIDE_IF, INSIDE_IP), iface(OUTSIDE_IF, OUTSIDE_IP), ...(rules.length ? [`${rules.join("\n")}\n!`] : []), `ip route 0.0.0.0 0.0.0.0 ${ISP_IP}\n!`, ...(aclLines(nat).length ? [`${aclLines(nat).join("\n")}\n!`] : []), "end"].join("\n");
  return `Building configuration...\n\nCurrent configuration : ${body.length} bytes\n${body}\n`;
}
