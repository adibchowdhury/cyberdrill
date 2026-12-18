import { broadcastOf, formatIp, networkOf, parseIp, prefixOf } from "./addressing";
import { canonicalOf, flagValue, listValue, notRecognised, psError, table, words } from "./pshell";
import type { DeviceId, MachineState } from "./types";

/**
 * The "new floor, no addresses" lab for module 10. Floor 3's PC (PC-F3) sits in VLAN 30 behind the
 * router R1. The only DHCP server, DHCP1, is on the server network 10.20.10.0/24, so Discover only
 * reaches it if R1 relays it. Everything the lessons name can be wrong at the start: DHCP1 is not
 * authorized, has no scope, and R1 has no helper address. The learner fixes each one and proves it
 * from the client.
 */

export type DhcpOptions = { router: string[]; dns: string[]; domain: string };
export type DhcpScope = {
  id: string;
  name: string;
  start: string;
  end: string;
  mask: string;
  leaseSeconds: number;
  exclusions: { start: string; end: string }[];
  reservations: { ip: string; mac: string; name: string }[];
  options: DhcpOptions;
};
export type ServerLease = { ip: string; scopeId: string; mac: string };
export type ClientLease = { ip: string; mask: string; gateway: string; dns: string[]; domain: string; server: string; leaseSeconds: number; conflict: boolean };
export type RouterMode = "user" | "privileged" | "config" | "config-subif";

export type DhcpState = {
  /** DHCP1 is authorized in Active Directory. */
  authorized: boolean;
  scopes: DhcpScope[];
  /** Server-level options, used when a scope sets none of its own. */
  serverOptions: DhcpOptions;
  leases: ServerLease[];
  /** `ip helper-address` entries on each R1 interface. */
  helpers: Record<string, string[]>;
  session: { mode: RouterMode; iface: string | null };
  /** What PC-F3 currently holds from DHCP, or null when it has no lease (it then has an APIPA address). */
  client: ClientLease | null;
};

export const SERVER_IP = "10.20.10.10";
export const FLOOR_NETWORK = "10.20.30.0";
export const FLOOR_GATEWAY = "10.20.30.1";
export const WANTED_DNS = ["10.20.10.5", "10.20.10.6"];
export const WANTED_DOMAIN = "corp.example.com";
export const PRINTER_IP = "10.20.30.50";
export const PRINTER_MAC = "aa-bb-cc-dd-ee-ff";
export const CLIENT_MAC = "00-15-5d-0a-1e-03";
export const FLOOR_IFACE = "GigabitEthernet0/0.30";
export const SERVER_IFACE = "GigabitEthernet0/0.10";
const INTERFACES: Record<string, { vlan: number; ip: string }> = {
  [SERVER_IFACE]: { vlan: 10, ip: "10.20.10.1" },
  [FLOOR_IFACE]: { vlan: 30, ip: FLOOR_GATEWAY },
};
/** Devices configured by hand on Floor 3: switches and router (.1 to .10) and fixed devices (.200 to .210). */
const STATIC_RANGES: [number, number][] = [
  [parseIp("10.20.30.1")!, parseIp("10.20.30.10")!],
  [parseIp("10.20.30.200")!, parseIp("10.20.30.210")!],
];

const NOW = Date.UTC(2026, 11, 17, 7, 30, 0);
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function createDhcp(): DhcpState {
  return {
    authorized: false,
    scopes: [],
    serverOptions: { router: [], dns: [], domain: "" },
    leases: [],
    helpers: { [SERVER_IFACE]: [], [FLOOR_IFACE]: [] },
    session: { mode: "user", iface: null },
    client: null,
  };
}

export function dhcpPrompt(device: DeviceId, state: MachineState) {
  if (device === "dhcp1") return "PS C:\\Users\\Administrator>";
  if (device === "pc-f3") return "PS C:\\Users\\sam>";
  const { mode, iface } = state.dhcp?.session ?? { mode: "user", iface: null };
  switch (mode) {
    case "user":
      return "R1>";
    case "privileged":
      return "R1#";
    case "config":
      return "R1(config)#";
    default:
      return iface ? "R1(config-subif)#" : "R1(config)#";
  }
}

// ---------------------------------------------------------------- what the learner's work amounts to

const floorScope = (state: MachineState) => state.dhcp?.scopes.find((scope) => scope.id === FLOOR_NETWORK) ?? null;

function inRange(ip: number, start: string, end: string) {
  const low = parseIp(start);
  const high = parseIp(end);
  return low !== null && high !== null && ip >= low && ip <= high;
}

export function serverAuthorized(state: MachineState) {
  return state.dhcp?.authorized === true;
}

/** A /24 scope for Floor 3 that starts after the hand-configured router and switch addresses. */
export function scopeCreated(state: MachineState) {
  const scope = floorScope(state);
  if (!scope) return false;
  const start = parseIp(scope.start);
  const end = parseIp(scope.end);
  return prefixOf(scope.mask) === 24 && start !== null && end !== null && start >= parseIp("10.20.30.11")! && end <= parseIp("10.20.30.254")!;
}

/** Every fixed address from .200 to .210 is excluded (or lies outside the scope's range). */
export function fixedDevicesExcluded(state: MachineState) {
  const scope = floorScope(state);
  if (!scope) return false;
  for (let ip = parseIp("10.20.30.200")!; ip <= parseIp("10.20.30.210")!; ip += 1) {
    if (inRange(ip, scope.start, scope.end) && !scope.exclusions.some((range) => inRange(ip, range.start, range.end))) return false;
  }
  return true;
}

export function printerReserved(state: MachineState) {
  return floorScope(state)?.reservations.some((item) => item.ip === PRINTER_IP && item.mac === PRINTER_MAC) ?? false;
}

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((item, index) => item === b[index]);

/** The options a Floor 3 client gets: scope options where set, otherwise the server's. */
export function effectiveOptions(state: MachineState): DhcpOptions | null {
  const scope = floorScope(state);
  if (!scope || !state.dhcp) return null;
  const server = state.dhcp.serverOptions;
  return {
    router: scope.options.router.length ? scope.options.router : server.router,
    dns: scope.options.dns.length ? scope.options.dns : server.dns,
    domain: scope.options.domain || server.domain,
  };
}

export function optionsRight(state: MachineState) {
  const options = effectiveOptions(state);
  return options !== null && sameList(options.router, [FLOOR_GATEWAY]) && sameList(options.dns, WANTED_DNS) && options.domain.toLowerCase() === WANTED_DOMAIN;
}

/** R1 relays Floor 3's broadcasts to DHCP1 from the interface that faces the clients. */
export function relayOnFloor(state: MachineState) {
  return state.dhcp?.helpers[FLOOR_IFACE]?.includes(SERVER_IP) ?? false;
}

/** PC-F3 holds a working lease: an address in the scope, no conflict, and the right gateway, DNS and domain. */
export function clientLeaseRight(state: MachineState) {
  const lease = state.dhcp?.client;
  const scope = floorScope(state);
  if (!lease || !scope || lease.conflict) return false;
  const ip = parseIp(lease.ip);
  return ip !== null && inRange(ip, scope.start, scope.end) && lease.server === SERVER_IP && lease.gateway === FLOOR_GATEWAY && sameList(lease.dns, WANTED_DNS) && lease.domain.toLowerCase() === WANTED_DOMAIN;
}

// ---------------------------------------------------------------- the DHCP exchange

const isStatic = (ip: number) => STATIC_RANGES.some(([low, high]) => ip >= low && ip <= high);

function excluded(scope: DhcpScope, ip: number) {
  return scope.exclusions.some((range) => inRange(ip, range.start, range.end));
}

/** The client's broadcast, as far as it gets: through R1's relay, to DHCP1, to a scope, to a free address. */
function discover(state: MachineState): { state: MachineState; lease: ClientLease | null } {
  const dhcp = state.dhcp!;
  const helpers = dhcp.helpers[FLOOR_IFACE] ?? [];
  if (!helpers.includes(SERVER_IP) || !dhcp.authorized) return { state, lease: null };
  const giaddr = parseIp(FLOOR_GATEWAY)!;
  const scope = dhcp.scopes.find((item) => {
    const prefix = prefixOf(item.mask);
    return prefix !== null && networkOf(giaddr, prefix) === parseIp(item.id);
  });
  if (!scope) return { state, lease: null };

  const reservation = scope.reservations.find((item) => item.mac === CLIENT_MAC);
  const existing = dhcp.leases.find((item) => item.mac === CLIENT_MAC && item.scopeId === scope.id);
  let address: number | null = reservation ? parseIp(reservation.ip) : existing ? parseIp(existing.ip) : null;
  if (address === null) {
    const taken = new Set(dhcp.leases.map((item) => parseIp(item.ip)));
    const reserved = new Set(scope.reservations.map((item) => parseIp(item.ip)));
    for (let ip = parseIp(scope.start)!; ip <= parseIp(scope.end)!; ip += 1) {
      if (!excluded(scope, ip) && !taken.has(ip) && !reserved.has(ip)) {
        address = ip;
        break;
      }
    }
  }
  if (address === null) return { state, lease: null };
  const options = { router: scope.options.router.length ? scope.options.router : dhcp.serverOptions.router, dns: scope.options.dns.length ? scope.options.dns : dhcp.serverOptions.dns, domain: scope.options.domain || dhcp.serverOptions.domain };
  const lease: ClientLease = {
    ip: formatIp(address),
    mask: scope.mask,
    gateway: options.router[0] ?? "",
    dns: options.dns,
    domain: options.domain,
    server: SERVER_IP,
    leaseSeconds: scope.leaseSeconds,
    // The address belongs to a hand-configured device: two machines now claim it.
    conflict: isStatic(address) && !reservation,
  };
  const leases = [...dhcp.leases.filter((item) => item.mac !== CLIENT_MAC), { ip: lease.ip, scopeId: scope.id, mac: CLIENT_MAC }];
  return { state: { ...state, dhcp: { ...dhcp, leases, client: lease } }, lease };
}

// ---------------------------------------------------------------- dispatch

type Inner = { state: MachineState; output: string; code: number; canonical?: string };

export function runDhcp(state: MachineState, device: DeviceId, line: string): Inner {
  const base: MachineState = state.dhcp ? state : { ...state, dhcp: createDhcp() };
  if (device === "r1") return runRouter(base, line);
  return device === "dhcp1" ? runServer(base, line) : runClient(base, line);
}

// ---------------------------------------------------------------- date text

function longDate(ms: number) {
  const date = new Date(ms);
  const hours = date.getUTCHours();
  return `${DAYS[date.getUTCDay()]}, ${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()} ${hours % 12 || 12}:${String(date.getUTCMinutes()).padStart(2, "0")}:${String(date.getUTCSeconds()).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`;
}

function shortDate(ms: number) {
  const date = new Date(ms);
  const hours = date.getUTCHours();
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}/${date.getUTCFullYear()} ${hours % 12 || 12}:${String(date.getUTCMinutes()).padStart(2, "0")}:${String(date.getUTCSeconds()).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`;
}

function duration(seconds: number) {
  const days = Math.floor(seconds / 86400);
  const rest = seconds % 86400;
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${days}.${pad(Math.floor(rest / 3600))}:${pad(Math.floor((rest % 3600) / 60))}:${pad(rest % 60)}`;
}

function parseDuration(text: string) {
  const match = /^(?:(\d+)\.)?(\d{1,2}):(\d{2}):(\d{2})$/.exec(text);
  if (!match) return null;
  const seconds = Number(match[1] ?? 0) * 86400 + Number(match[2]) * 3600 + Number(match[3]) * 60 + Number(match[4]);
  return seconds > 0 ? seconds : null;
}

// ---------------------------------------------------------------- PC-F3

function autoconfigured() {
  const bytes = CLIENT_MAC.split("-");
  return `169.254.${parseInt(bytes[4], 16)}.${parseInt(bytes[5], 16)}`;
}

function ipconfig(state: MachineState, all: boolean) {
  const lease = state.dhcp!.client;
  const lines: string[] = ["", "Windows IP Configuration", ""];
  if (all) {
    lines.push("   Host Name . . . . . . . . . . . . : PC-F3", "   Primary Dns Suffix  . . . . . . . : ", "   Node Type . . . . . . . . . . . . : Hybrid", "   IP Routing Enabled. . . . . . . . : No", "   WINS Proxy Enabled. . . . . . . . : No", "");
  }
  lines.push("Ethernet adapter Ethernet:", "", `   Connection-specific DNS Suffix  . : ${lease?.domain ?? ""}`);
  if (all) {
    lines.push("   Description . . . . . . . . . . . : Intel(R) Ethernet Connection", `   Physical Address. . . . . . . . . : ${CLIENT_MAC.toUpperCase()}`, "   DHCP Enabled. . . . . . . . . . . : Yes", "   Autoconfiguration Enabled . . . . : Yes");
  }
  if (lease) {
    lines.push(`   IPv4 Address. . . . . . . . . . . : ${lease.ip}${all ? (lease.conflict ? "(Duplicate)" : "(Preferred)") : ""}`, `   Subnet Mask . . . . . . . . . . . : ${lease.mask}`);
    if (all) lines.push(`   Lease Obtained. . . . . . . . . . : ${longDate(NOW)}`, `   Lease Expires . . . . . . . . . . : ${longDate(NOW + lease.leaseSeconds * 1000)}`);
    lines.push(`   Default Gateway . . . . . . . . . : ${lease.gateway}`);
    if (all) {
      lines.push(`   DHCP Server . . . . . . . . . . . : ${lease.server}`);
      lines.push(...lease.dns.map((server, index) => (index === 0 ? `   DNS Servers . . . . . . . . . . . : ${server}` : `                                       ${server}`)));
    }
  } else {
    lines.push(`   Autoconfiguration IPv4 Address. . : ${autoconfigured()}${all ? "(Preferred)" : ""}`, "   Subnet Mask . . . . . . . . . . . : 255.255.0.0", "   Default Gateway . . . . . . . . . : ");
  }
  return `${lines.join("\n")}\n`;
}

function runClient(state: MachineState, line: string): Inner {
  const tokens = words(line);
  const word = tokens[0].toLowerCase();
  const args = tokens.slice(1);
  const canonical = canonicalOf(line);
  const ok = (output: string, next: MachineState = state): Inner => ({ state: next, output, code: 0, canonical });
  const dhcp = state.dhcp!;

  switch (word) {
    case "hostname":
      return ok("PC-F3\n");
    case "cls":
    case "clear-host":
      return ok("\u001bc");
    case "ipconfig": {
      const flag = (args[0] ?? "").toLowerCase();
      if (args.length === 0) return ok(ipconfig(state, false));
      if (flag === "/all" && args.length === 1) return ok(ipconfig(state, true));
      if (flag === "/release" && args.length === 1) {
        if (!dhcp.client) return { state, output: "\nWindows IP Configuration\n\nNo operation can be performed on Ethernet while it has its media disconnected or no address is leased.\n", code: 1, canonical };
        const leases = dhcp.leases.filter((item) => item.mac !== CLIENT_MAC);
        const next = { ...state, dhcp: { ...dhcp, client: null, leases } };
        return ok(ipconfig(next, false), next);
      }
      if (flag === "/renew" && args.length === 1) {
        const result = discover(state);
        if (!result.lease) return { state, output: "\nWindows IP Configuration\n\nAn error occurred while renewing interface Ethernet : unable to contact your DHCP server. Request has timed out.\n", code: 1, canonical };
        return ok(ipconfig(result.state, false), result.state);
      }
      return { state, output: "\nError: unrecognized or incomplete command line.\n\nUSAGE:\n    ipconfig [/allcompartments] [/? | /all | /renew [adapter] | /release [adapter] ]\n", code: 1, canonical };
    }
    case "ping":
      return ping(state, args, canonical);
    default:
      return { state, output: notRecognised(tokens, line), code: 1 };
  }
}

/** Hosts behind R1 that answer a ping, and whether they sit on the client's own network. */
const KNOWN_HOSTS: Record<string, { ttl: number; local: boolean }> = {
  [FLOOR_GATEWAY]: { ttl: 255, local: true },
  "10.20.10.1": { ttl: 255, local: false },
  [SERVER_IP]: { ttl: 127, local: false },
  "10.20.10.5": { ttl: 127, local: false },
  "10.20.10.6": { ttl: 127, local: false },
};

function ping(state: MachineState, args: string[], canonical: string): Inner {
  const target = args.filter((arg, index) => !arg.startsWith("-") && !(index > 0 && /^-[nl]$/i.test(args[index - 1])))[0];
  if (!target) return { state, output: "\nUsage: ping [-t] [-a] [-n count] [-l size] [-i TTL] target_name\n", code: 1 };
  if (parseIp(target) === null || target.split(".").length !== 4) return { state, output: `Ping request could not find host ${target}. Please check the name and try again.\n`, code: 1, canonical };
  const lease = state.dhcp!.client;
  const header = `\nPinging ${target} with 32 bytes of data:\n`;
  const stats = (received: number) => `\nPing statistics for ${target}:\n    Packets: Sent = 4, Received = ${received}, Lost = ${4 - received} (${(4 - received) * 25}% loss),\n`;
  const four = (text: string) => Array.from({ length: 4 }, () => text).join("\n");
  const failed = (text: string): Inner => ({ state, output: `${header}${four(text)}\n${stats(0)}`, code: 1, canonical });
  const reply = (ttl: number): Inner => ({ state, output: `${header}${four(`Reply from ${target}: bytes=32 time<1ms TTL=${ttl}`)}\n${stats(4)}Approximate round trip times in milli-seconds:\n    Minimum = 0ms, Maximum = 0ms, Average = 0ms\n`, code: 0, canonical });

  if (target === "127.0.0.1") return reply(128);
  if (!lease) {
    // An APIPA address only reaches the local link; there is no router, so nothing else can be reached.
    return failed("PING: transmit failed. General failure.");
  }
  // A duplicate address is not in use: Windows marks it "(Duplicate)" and sends nothing.
  if (lease.conflict) return failed("PING: transmit failed. General failure.");
  if (target === lease.ip) return reply(128);
  const known = KNOWN_HOSTS[target];
  const mine = parseIp(lease.ip)!;
  const prefix = prefixOf(lease.mask) ?? 24;
  const onLink = networkOf(parseIp(target)!, prefix) === networkOf(mine, prefix);
  if (onLink) return known ? reply(known.ttl) : failed(`Reply from ${lease.ip}: Destination host unreachable.`);
  if (!lease.gateway) return failed("PING: transmit failed. General failure.");
  return known ? reply(known.ttl) : failed("Request timed out.");
}

// ---------------------------------------------------------------- DHCP1 (Windows Server with the DHCP role)

function ipOrNull(text: string | null) {
  return text !== null && /^\d{1,3}(\.\d{1,3}){3}$/.test(text) ? parseIp(text) : null;
}

function normaliseMac(text: string) {
  const compact = text.toLowerCase().replace(/[-:]/g, "");
  return /^[0-9a-f]{12}$/.test(compact) ? compact.match(/../g)!.join("-") : null;
}

function bindError(line: string, command: string, parameter: string, value: string) {
  return psError(line, command, `Cannot bind parameter '${parameter}'. Cannot convert value "${value}" to the type required by '${parameter}'.`, `InvalidArgument: (:) [${command}], ParameterBindingException`, `ParameterBindingFailed,${command}`);
}

function missing(line: string, command: string, names: string[]) {
  return psError(line, command, `Cannot process command because of one or more missing mandatory parameters: ${names.join(", ")}.`, `InvalidArgument: (:) [${command}], ParentContainsErrorRecordException`, `MissingMandatoryParameter,${command}`);
}

function serverFailure(line: string, command: string, message: string, code: string) {
  return psError(line, command, message, `InvalidOperation: (:) [${command}], CimException`, `WIN32 ${code},${command}`);
}

function runServer(state: MachineState, line: string): Inner {
  const dhcp = state.dhcp!;
  const tokens = words(line);
  const word = tokens[0].toLowerCase();
  const canonical = canonicalOf(line);
  const ok = (output: string, next: MachineState = state): Inner => ({ state: next, output, code: 0, canonical });
  const fail = (output: string): Inner => ({ state, output, code: 1, canonical });
  const withScopes = (scopes: DhcpScope[]): MachineState => ({ ...state, dhcp: { ...dhcp, scopes } });
  const scopeFor = (id: string | null) => (id === null ? null : (dhcp.scopes.find((scope) => scope.id === id) ?? null));
  const noScope = (command: string, id: string) => fail(serverFailure(line, command, `Failed to get scope ${id} on server DHCP1: the specified scope does not exist.`, "20126"));

  switch (word) {
    case "hostname":
      return ok("DHCP1\n");
    case "cls":
    case "clear-host":
      return ok("\u001bc");
    case "get-dhcpserverindc":
      return ok(dhcp.authorized ? table(["IPAddress", "DnsName"], [[SERVER_IP, "dhcp1.corp.example.com"]]) : "");
    case "add-dhcpserverindc":
      if (dhcp.authorized) return fail(serverFailure(line, "Add-DhcpServerInDC", "Failed to add DHCP server dhcp1.corp.example.com to the directory: the server is already authorized.", "5010"));
      return ok("", { ...state, dhcp: { ...dhcp, authorized: true } });
    case "get-dhcpserverv4scope": {
      const rows = dhcp.scopes.map((scope) => [scope.id, scope.mask, scope.name, "Active", scope.start, scope.end, duration(scope.leaseSeconds)]);
      return ok(rows.length ? table(["ScopeId", "SubnetMask", "Name", "State", "StartRange", "EndRange", "LeaseDuration"], rows) : "");
    }
    case "add-dhcpserverv4scope": {
      const name = flagValue(tokens, "Name");
      const start = flagValue(tokens, "StartRange");
      const end = flagValue(tokens, "EndRange");
      const maskText = flagValue(tokens, "SubnetMask");
      const absent = [name ? null : "Name", start ? null : "StartRange", end ? null : "EndRange", maskText ? null : "SubnetMask"].filter((item): item is string => item !== null);
      if (absent.length) return fail(missing(line, "Add-DhcpServerv4Scope", absent));
      const startIp = ipOrNull(start);
      const endIp = ipOrNull(end);
      const prefix = maskText ? prefixOf(maskText) : null;
      if (startIp === null) return fail(bindError(line, "Add-DhcpServerv4Scope", "StartRange", start!));
      if (endIp === null) return fail(bindError(line, "Add-DhcpServerv4Scope", "EndRange", end!));
      if (prefix === null || prefixOf(maskText!) === null || ipOrNull(maskText) === null) return fail(bindError(line, "Add-DhcpServerv4Scope", "SubnetMask", maskText!));
      const lease = flagValue(tokens, "LeaseDuration");
      const seconds = lease === null ? 8 * 86400 : parseDuration(lease);
      if (seconds === null) return fail(bindError(line, "Add-DhcpServerv4Scope", "LeaseDuration", lease!));
      if (startIp > endIp || networkOf(startIp, prefix) !== networkOf(endIp, prefix)) return fail(serverFailure(line, "Add-DhcpServerv4Scope", "The specified IP address range is not valid: the start and end addresses must be in the same subnet and the start must not be after the end.", "20014"));
      const id = formatIp(networkOf(startIp, prefix));
      if (startIp === networkOf(startIp, prefix) || endIp === broadcastOf(endIp, prefix)) return fail(serverFailure(line, "Add-DhcpServerv4Scope", "The specified IP address range is not valid: it includes the network or broadcast address of the subnet.", "20014"));
      if (dhcp.scopes.some((scope) => scope.id === id)) return fail(serverFailure(line, "Add-DhcpServerv4Scope", `Failed to add scope ${id} on server DHCP1: the specified scope already exists.`, "20052"));
      const scope: DhcpScope = { id, name: name!, start: start!, end: end!, mask: maskText!, leaseSeconds: seconds, exclusions: [], reservations: [], options: { router: [], dns: [], domain: "" } };
      return ok("", withScopes([...dhcp.scopes, scope]));
    }
    case "add-dhcpserverv4exclusionrange": {
      const id = flagValue(tokens, "ScopeId");
      const start = flagValue(tokens, "StartRange");
      const end = flagValue(tokens, "EndRange");
      const absent = [id ? null : "ScopeId", start ? null : "StartRange", end ? null : "EndRange"].filter((item): item is string => item !== null);
      if (absent.length) return fail(missing(line, "Add-DhcpServerv4ExclusionRange", absent));
      const scope = scopeFor(id);
      if (!scope) return noScope("Add-DhcpServerv4ExclusionRange", id!);
      const low = ipOrNull(start);
      const high = ipOrNull(end);
      if (low === null) return fail(bindError(line, "Add-DhcpServerv4ExclusionRange", "StartRange", start!));
      if (high === null) return fail(bindError(line, "Add-DhcpServerv4ExclusionRange", "EndRange", end!));
      if (low > high || !inRange(low, scope.start, scope.end) || !inRange(high, scope.start, scope.end)) return fail(serverFailure(line, "Add-DhcpServerv4ExclusionRange", `The specified exclusion range ${start} - ${end} is not valid: it must lie inside the scope's range ${scope.start} - ${scope.end}.`, "20011"));
      return ok("", withScopes(dhcp.scopes.map((item) => (item.id === scope.id ? { ...item, exclusions: [...item.exclusions, { start: start!, end: end! }] } : item))));
    }
    case "add-dhcpserverv4reservation": {
      const id = flagValue(tokens, "ScopeId");
      const address = flagValue(tokens, "IPAddress");
      const client = flagValue(tokens, "ClientId");
      const absent = [id ? null : "ScopeId", address ? null : "IPAddress", client ? null : "ClientId"].filter((item): item is string => item !== null);
      if (absent.length) return fail(missing(line, "Add-DhcpServerv4Reservation", absent));
      const scope = scopeFor(id);
      if (!scope) return noScope("Add-DhcpServerv4Reservation", id!);
      const ip = ipOrNull(address);
      if (ip === null) return fail(bindError(line, "Add-DhcpServerv4Reservation", "IPAddress", address!));
      const mac = normaliseMac(client!);
      if (!mac) return fail(bindError(line, "Add-DhcpServerv4Reservation", "ClientId", client!));
      if (!inRange(ip, scope.start, scope.end)) return fail(serverFailure(line, "Add-DhcpServerv4Reservation", `The specified IP address ${address} is not in the range of scope ${scope.id}.`, "20015"));
      if (scope.reservations.some((item) => item.ip === address || item.mac === mac)) return fail(serverFailure(line, "Add-DhcpServerv4Reservation", "The specified IP address or hardware address is already reserved in this scope.", "20022"));
      const reservation = { ip: address!, mac, name: flagValue(tokens, "Name") ?? "" };
      return ok("", withScopes(dhcp.scopes.map((item) => (item.id === scope.id ? { ...item, reservations: [...item.reservations, reservation] } : item))));
    }
    case "set-dhcpserverv4optionvalue": {
      const id = flagValue(tokens, "ScopeId");
      const router = listValue(tokens, "Router");
      const dns = listValue(tokens, "DnsServer");
      const domain = flagValue(tokens, "DnsDomain");
      if (!router && !dns && !domain) return fail(missing(line, "Set-DhcpServerv4OptionValue", ["OptionId"]));
      for (const [parameter, list] of [["Router", router], ["DnsServer", dns]] as const) {
        const bad = list?.find((item) => ipOrNull(item) === null);
        if (bad) return fail(bindError(line, "Set-DhcpServerv4OptionValue", parameter, bad));
      }
      const change = (options: DhcpOptions): DhcpOptions => ({ router: router ?? options.router, dns: dns ?? options.dns, domain: domain ?? options.domain });
      if (id === null) return ok("", { ...state, dhcp: { ...dhcp, serverOptions: change(dhcp.serverOptions) } });
      const scope = scopeFor(id);
      if (!scope) return noScope("Set-DhcpServerv4OptionValue", id);
      return ok("", withScopes(dhcp.scopes.map((item) => (item.id === scope.id ? { ...item, options: change(item.options) } : item))));
    }
    case "get-dhcpserverv4scopestatistics": {
      const id = flagValue(tokens, "ScopeId");
      if (!id) return fail(missing(line, "Get-DhcpServerv4ScopeStatistics", ["ScopeId"]));
      const scope = scopeFor(id);
      if (!scope) return noScope("Get-DhcpServerv4ScopeStatistics", id);
      const first = parseIp(scope.start)!;
      const last = parseIp(scope.end)!;
      let free = 0;
      const inUse = dhcp.leases.filter((item) => item.scopeId === scope.id);
      for (let ip = first; ip <= last; ip += 1) {
        const leased = inUse.some((item) => parseIp(item.ip) === ip);
        const reserved = scope.reservations.some((item) => parseIp(item.ip) === ip);
        if (!excluded(scope, ip) && !leased && !reserved) free += 1;
      }
      return ok(table(["ScopeId", "Free", "InUse", "Reserved", "Pending"], [[scope.id, String(free), String(inUse.length), String(scope.reservations.length), "0"]]));
    }
    case "get-dhcpserverv4lease": {
      const id = flagValue(tokens, "ScopeId");
      if (!id) return fail(missing(line, "Get-DhcpServerv4Lease", ["ScopeId"]));
      const scope = scopeFor(id);
      if (!scope) return noScope("Get-DhcpServerv4Lease", id);
      const rows = dhcp.leases
        .filter((item) => item.scopeId === scope.id)
        .map((item) => [item.ip, item.scopeId, item.mac, "PC-F3", scope.reservations.some((r) => r.ip === item.ip) ? "ActiveReservation" : "Active", shortDate(NOW + scope.leaseSeconds * 1000)]);
      return ok(rows.length ? table(["IPAddress", "ScopeId", "ClientId", "HostName", "AddressState", "LeaseExpiryTime"], rows) : "");
    }
    default:
      return fail(notRecognised(tokens, line));
  }
}

// ---------------------------------------------------------------- R1 (Cisco IOS router)

type Pattern = { words: string[]; modes: RouterMode[]; run: (state: MachineState, args: string[]) => { state: MachineState; output: string; code: number } };

const PLACEHOLDERS: Record<string, (token: string) => string | null> = {
  "<if>": (token) => {
    const match = /^(?:gi|gig|gigabitethernet|g)(\d+\/\d+\.\d+)$/i.exec(token);
    const name = match ? `GigabitEthernet${match[1]}` : null;
    return name && INTERFACES[name] ? name : null;
  },
  "<ip>": (token) => (ipOrNull(token) !== null ? token : null),
};

function setRouter(state: MachineState, mode: RouterMode, iface?: string | null): MachineState {
  const session = { mode, iface: iface === undefined ? (mode === "config-subif" ? state.dhcp!.session.iface : null) : iface };
  return { ...state, dhcp: { ...state.dhcp!, session } };
}

function interfaceConfig(state: MachineState, name: string) {
  const info = INTERFACES[name];
  const helpers = state.dhcp!.helpers[name] ?? [];
  const body = `!\ninterface ${name}\n encapsulation dot1Q ${info.vlan}\n ip address ${info.ip} 255.255.255.0\n${helpers.map((item) => ` ip helper-address ${item}\n`).join("")}end\n`;
  return `Building configuration...\n\nCurrent configuration : ${body.length} bytes\n${body}`;
}

const ROUTER_PATTERNS: Pattern[] = [
  { words: ["enable"], modes: ["user"], run: (state) => ({ state: setRouter(state, "privileged"), output: "", code: 0 }) },
  { words: ["disable"], modes: ["privileged"], run: (state) => ({ state: setRouter(state, "user"), output: "", code: 0 }) },
  { words: ["exit"], modes: ["user", "privileged"], run: (state) => ({ state, output: "", code: 0 }) },
  { words: ["configure", "terminal"], modes: ["privileged"], run: (state) => ({ state: setRouter(state, "config"), output: "Enter configuration commands, one per line.  End with CNTL/Z.\n", code: 0 }) },
  { words: ["interface", "<if>"], modes: ["config", "config-subif"], run: (state, args) => ({ state: setRouter(state, "config-subif", args[0]), output: "", code: 0 }) },
  { words: ["exit"], modes: ["config"], run: (state) => ({ state: setRouter(state, "privileged"), output: "", code: 0 }) },
  { words: ["exit"], modes: ["config-subif"], run: (state) => ({ state: setRouter(state, "config"), output: "", code: 0 }) },
  { words: ["end"], modes: ["config", "config-subif"], run: (state) => ({ state: setRouter(state, "privileged"), output: "", code: 0 }) },
  {
    words: ["ip", "helper-address", "<ip>"],
    modes: ["config-subif"],
    run: (state, args) => {
      const iface = state.dhcp!.session.iface!;
      const current = state.dhcp!.helpers[iface] ?? [];
      const helpers = current.includes(args[0]) ? current : [...current, args[0]];
      return { state: { ...state, dhcp: { ...state.dhcp!, helpers: { ...state.dhcp!.helpers, [iface]: helpers } } }, output: "", code: 0 };
    },
  },
  {
    words: ["no", "ip", "helper-address", "<ip>"],
    modes: ["config-subif"],
    run: (state, args) => {
      const iface = state.dhcp!.session.iface!;
      const helpers = (state.dhcp!.helpers[iface] ?? []).filter((item) => item !== args[0]);
      return { state: { ...state, dhcp: { ...state.dhcp!, helpers: { ...state.dhcp!.helpers, [iface]: helpers } } }, output: "", code: 0 };
    },
  },
  { words: ["show", "running-config", "interface", "<if>"], modes: ["privileged"], run: (state, args) => ({ state, output: interfaceConfig(state, args[0]), code: 0 }) },
];

function matchWord(patternWord: string | undefined, lowerToken: string, rawToken: string): string | null {
  if (patternWord === undefined) return null;
  const placeholder = PLACEHOLDERS[patternWord];
  if (placeholder) return placeholder(rawToken);
  if (patternWord === lowerToken) return patternWord;
  if (/^\d+$/.test(lowerToken)) return null;
  return patternWord.startsWith(lowerToken) ? patternWord : null;
}

function runRouter(state: MachineState, line: string): Inner {
  const mode = state.dhcp!.session.mode;
  const currentPrompt = dhcpPrompt("r1", state);
  const tokens = line.trim().split(/\s+/);
  const lower = tokens.map((token) => token.toLowerCase());
  let alive = ROUTER_PATTERNS.filter((pattern) => pattern.modes.includes(mode));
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
      return { state, output: `${" ".repeat(currentPrompt.length + (starts[index] ?? 0))}^\n% Invalid input detected at '^' marker.\n`, code: 1 };
    }
    const exact = fitting.filter((pattern) => pattern.words[index] === lower[index] || PLACEHOLDERS[pattern.words[index]]);
    const pool = exact.length > 0 ? exact : fitting;
    if (new Set(pool.map((pattern) => pattern.words[index])).size > 1 && exact.length === 0) {
      return { state, output: `% Ambiguous command:  "${tokens.slice(0, index + 1).join(" ")}"\n`, code: 1 };
    }
    chosen.push(matchWord(pool[0].words[index], lower[index], tokens[index])!);
    alive = pool;
  }
  const full = alive.filter((pattern) => pattern.words.length === tokens.length);
  if (full.length === 0) return { state, output: "% Incomplete command.\n", code: 1 };
  const pattern = full[0];
  const args = chosen.filter((_, index) => PLACEHOLDERS[pattern.words[index]]);
  const result = pattern.run(state, args);
  return { ...result, canonical: chosen.join(" ").toLowerCase() };
}
