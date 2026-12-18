import { parseIp } from "./addressing";
import type { DeviceId, MachineState } from "./types";

/**
 * The "names will not resolve" lab for module 9. A Windows PC (PC-A) and the office's Windows DNS
 * server (DNS1) share 10.0.10.0/24. Three faults hide the same symptom: DNS1 forwards to a dead
 * address (outside names fail), the internal name files01 has no A record (inside names fail), and
 * PC-A still caches the old "does not exist" answer (so a fixed record still looks broken).
 * Only the commands the module's lessons teach are modelled.
 */

export type ClientCacheEntry = { name: string; status: "ok" | "nxdomain"; ip: string; ttl: number };
export type AddedRecord = { name: string; ip: string };

/** Plain, serializable state of the DNS lab. */
export type DnsState = {
  /** DNS1's forwarders, in order. */
  forwarders: string[];
  /** A records the learner added to the corp.local zone on DNS1. */
  added: AddedRecord[];
  /** PC-A's DNS client cache. */
  clientCache: ClientCacheEntry[];
  /** Names (`name|TYPE`) DNS1 has learned from its forwarders and will answer from cache. */
  serverCache: string[];
};

export const ZONE = "corp.local";
export const DNS_SERVER_IP = "10.0.10.5";
export const FILE_SERVER_IP = "10.0.10.20";
export const PC_IP = "10.0.10.57";
export const BAD_FORWARDER = "10.0.10.250";
/** The public resolvers in this lab that answer from the internet. */
export const REACHABLE_FORWARDERS = ["1.1.1.1", "1.0.0.1", "8.8.8.8", "8.8.4.4", "9.9.9.9"];

type Rtype = "A" | "AAAA" | "MX" | "NS" | "TXT" | "PTR";
type Rec = { name: string; type: Rtype; ttl: number; data: string; pref?: number };

/** The corp.local zone as DNS1 holds it before the learner changes anything. */
const ZONE_RECORDS: Rec[] = [
  { name: "corp.local", type: "A", ttl: 600, data: DNS_SERVER_IP },
  { name: "corp.local", type: "NS", ttl: 3600, data: "dns1.corp.local" },
  { name: "dns1.corp.local", type: "A", ttl: 3600, data: DNS_SERVER_IP },
  { name: "gw1.corp.local", type: "A", ttl: 3600, data: "10.0.10.1" },
  { name: "pc-a.corp.local", type: "A", ttl: 1200, data: PC_IP },
  { name: "printer01.corp.local", type: "A", ttl: 3600, data: "10.0.10.30" },
];

/** What the public internet knows. Addresses are documentation addresses (RFC 5737). */
const PUBLIC_RECORDS: Rec[] = [
  { name: "www.example.com", type: "A", ttl: 3600, data: "203.0.113.10" },
  { name: "example.com", type: "A", ttl: 3600, data: "203.0.113.10" },
  { name: "example.com", type: "MX", ttl: 3600, data: "mail.example.com", pref: 10 },
  { name: "example.com", type: "NS", ttl: 86400, data: "ns1.example.com" },
  { name: "example.com", type: "TXT", ttl: 3600, data: "v=spf1 mx -all" },
  { name: "mail.example.com", type: "A", ttl: 3600, data: "203.0.113.25" },
  { name: "ns1.example.com", type: "A", ttl: 86400, data: "203.0.113.53" },
  { name: "10.113.0.203.in-addr.arpa", type: "PTR", ttl: 3600, data: "www.example.com" },
];

const PUBLIC_RESOLVERS: Record<string, string> = { "8.8.8.8": "dns.google", "8.8.4.4": "dns.google", "1.1.1.1": "one.one.one.one" };

export function createDns(): DnsState {
  return {
    forwarders: [BAD_FORWARDER],
    added: [],
    clientCache: [
      { name: "dns1.corp.local", status: "ok", ip: DNS_SERVER_IP, ttl: 3104 },
      { name: "gw1.corp.local", status: "ok", ip: "10.0.10.1", ttl: 2871 },
      { name: "files01.corp.local", status: "nxdomain", ip: "", ttl: 612 },
    ],
    serverCache: [],
  };
}

export function dnsPrompt(device: DeviceId) {
  return device === "dns1" ? "PS C:\\Users\\Administrator>" : "PS C:\\Users\\ana>";
}

// ---------------------------------------------------------------- what the learner's work amounts to

/** Every forwarder is a resolver that answers, and at least one is listed. */
export function forwardersWork(state: MachineState) {
  const list = state.dns?.forwarders ?? [];
  return list.length > 0 && list.every((ip) => REACHABLE_FORWARDERS.includes(ip));
}

/** files01 has an A record for the file server's address in the corp.local zone. */
export function fileRecordAdded(state: MachineState) {
  return (state.dns?.added ?? []).some((record) => record.name === "files01" && record.ip === FILE_SERVER_IP);
}

/** PC-A holds no "does not exist" answer for files01 any more. */
export function staleAnswerCleared(state: MachineState) {
  return !(state.dns?.clientCache ?? []).some((entry) => entry.name === "files01.corp.local" && entry.status === "nxdomain");
}

// ---------------------------------------------------------------- the DNS itself

type Answer =
  | { kind: "ok"; records: Rec[]; authoritative: boolean }
  | { kind: "nodata" }
  | { kind: "nxdomain" }
  | { kind: "servfail" };

function normalise(name: string) {
  return name.trim().toLowerCase().replace(/\.$/, "");
}

function zoneRecords(dns: DnsState): Rec[] {
  return [...ZONE_RECORDS, ...dns.added.map((item): Rec => ({ name: `${item.name}.${ZONE}`, type: "A", ttl: 3600, data: item.ip }))];
}

function answerFrom(records: Rec[], name: string, type: Rtype, authoritative: boolean): Answer {
  const named = records.filter((record) => record.name === name);
  const match = named.filter((record) => record.type === type);
  if (match.length > 0) return { kind: "ok", records: match, authoritative };
  return named.length > 0 ? { kind: "nodata" } : { kind: "nxdomain" };
}

const inZone = (name: string) => name === ZONE || name.endsWith(`.${ZONE}`);

/** The answer from a public resolver such as 8.8.8.8: the internet, and nothing about corp.local. */
function publicAnswer(name: string, type: Rtype): Answer {
  if (inZone(name)) return { kind: "nxdomain" };
  return answerFrom(PUBLIC_RECORDS, name, type, false);
}

/** The answer one server gives. `server` is the resolver's address. Returns null when nothing answers there. */
export function queryServer(dns: DnsState, server: string, name: string, type: Rtype): { answer: Answer; dns: DnsState } | null {
  if (server === DNS_SERVER_IP) {
    if (inZone(name)) return { answer: answerFrom(zoneRecords(dns), name, type, true), dns };
    // Private reverse lookups have no zone here.
    if (type === "PTR" && /^(\d+\.){1,4}in-addr\.arpa$/.test(name) && (name.endsWith(".10.in-addr.arpa") || name.endsWith(".168.192.in-addr.arpa"))) return { answer: { kind: "nxdomain" }, dns };
    const key = `${name}|${type}`;
    const cached = dns.serverCache.includes(key);
    if (cached) return { answer: publicAnswer(name, type), dns };
    const working = dns.forwarders.some((ip) => REACHABLE_FORWARDERS.includes(ip));
    if (!working) return { answer: { kind: "servfail" }, dns };
    const answer = publicAnswer(name, type);
    return { answer, dns: answer.kind === "ok" ? { ...dns, serverCache: [...dns.serverCache, key] } : dns };
  }
  if (PUBLIC_RESOLVERS[server] !== undefined || REACHABLE_FORWARDERS.includes(server)) return { answer: publicAnswer(name, type), dns };
  return null;
}

function reverseName(ip: string) {
  return `${ip.split(".").reverse().join(".")}.in-addr.arpa`;
}

// ---------------------------------------------------------------- PowerShell helpers

type Inner = { state: MachineState; output: string; code: number; canonical?: string };

/** A PowerShell error block in the format the console prints. */
function psError(line: string, command: string, message: string, category: string, id: string): string {
  return `${command} : ${message}\nAt line:1 char:1\n+ ${line}\n+ ${"~".repeat(Math.max(1, line.length))}\n    + CategoryInfo          : ${category}\n    + FullyQualifiedErrorId : ${id}\n`;
}

/** Splits a line into words, keeping quoted text together and dropping the quotes. */
function words(line: string) {
  const out: string[] = [];
  for (const match of line.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)) out.push(match[1] ?? match[2] ?? match[3]);
  return out;
}

/** The value after `-name` (case-insensitive), or null. */
function flagValue(tokens: string[], name: string) {
  const index = tokens.findIndex((token) => token.toLowerCase() === `-${name.toLowerCase()}`);
  return index >= 0 && index + 1 < tokens.length ? tokens[index + 1] : null;
}

function canonicalOf(line: string) {
  return line.trim().replace(/\s+/g, " ").toLowerCase();
}

function table(headers: string[], rows: string[][]) {
  const widths = headers.map((header, column) => Math.max(header.length, ...rows.map((row) => (row[column] ?? "").length)) + 3);
  const fmt = (cells: string[]) => cells.map((cell, column) => (column === cells.length - 1 ? cell : cell.padEnd(widths[column]))).join("").trimEnd();
  return `\n${fmt(headers)}\n${fmt(headers.map((header) => "-".repeat(header.length)))}\n${rows.map(fmt).join("\n")}\n`;
}

function notRecognised(tokens: string[], line: string): Inner["output"] {
  const word = tokens[0];
  return `${word} : The term '${word}' is not recognized as the name of a cmdlet, function, script file, or operable program. Check the\nspelling of the name, or if a path was included, verify that the path is correct and try again.\nAt line:1 char:1\n+ ${line}\n+ ${"~".repeat(word.length)}\n    + CategoryInfo          : ObjectNotFound: (${word}:String) [], CommandNotFoundException\n    + FullyQualifiedErrorId : CommandNotFoundException\n`;
}

// ---------------------------------------------------------------- dispatch

export function runDns(state: MachineState, device: DeviceId, line: string): Inner {
  const dns = state.dns ?? createDns();
  const base: MachineState = state.dns ? state : { ...state, dns };
  return device === "dns1" ? runServer(base, line) : runClient(base, line);
}

// ---------------------------------------------------------------- DNS1 (Windows Server with the DNS role)

function runServer(state: MachineState, line: string): Inner {
  const dns = state.dns!;
  const tokens = words(line);
  const word = tokens[0].toLowerCase();
  const canonical = canonicalOf(line);
  const ok = (output: string, next: MachineState = state): Inner => ({ state: next, output, code: 0, canonical });
  const fail = (output: string): Inner => ({ state, output, code: 1, canonical });

  switch (word) {
    case "hostname":
      return ok("DNS1\n");
    case "cls":
    case "clear-host":
      return ok("\u001bc");
    case "get-dnsserverzone":
      return ok(
        table(
          ["ZoneName", "ZoneType", "IsAutoCreated", "IsDsIntegrated", "IsReverseLookupZone", "IsSigned"],
          [
            ["_msdcs.corp.local", "Primary", "False", "True", "False", "False"],
            ["corp.local", "Primary", "False", "True", "False", "False"],
            ["TrustAnchors", "Primary", "False", "False", "False", "False"],
          ],
        ),
      );
    case "get-dnsserverresourcerecord": {
      const zone = flagValue(tokens, "ZoneName");
      if (!zone) return fail(`\ncmdlet Get-DnsServerResourceRecord at command pipeline position 1\nSupply values for the following parameters:\nZoneName: \n`);
      if (normalise(zone) !== ZONE) return fail(psError(line, "Get-DnsServerResourceRecord", `Failed to get zone information for zone ${zone} on server DNS1.`, "InvalidArgument: (ZoneName:root/Microsoft/...ServerResourceRecord) [Get-DnsServerResourceRecord], CimException", "WIN32 9601,Get-DnsServerResourceRecord"));
      const rows = zoneRecords(dns).map((record) => [
        record.name === ZONE ? "@" : record.name.replace(`.${ZONE}`, ""),
        record.type,
        record.type === "A" ? "1" : "2",
        "0",
        record.ttl >= 3600 ? "01:00:00" : record.ttl === 1200 ? "00:20:00" : "00:10:00",
        record.type === "NS" ? `${record.data}.` : record.data,
      ]);
      return ok(table(["HostName", "RecordType", "Type", "Timestamp", "TimeToLive", "RecordData"], rows));
    }
    case "add-dnsserverresourcerecorda": {
      const zone = flagValue(tokens, "ZoneName");
      const name = flagValue(tokens, "Name");
      const address = flagValue(tokens, "IPv4Address");
      const missing = [zone ? null : "ZoneName", name ? null : "Name", address ? null : "IPv4Address"].filter(Boolean);
      if (missing.length > 0) return fail(psError(line, "Add-DnsServerResourceRecordA", `Cannot process command because of one or more missing mandatory parameters: ${missing.join(", ")}.`, "InvalidArgument: (:) [Add-DnsServerResourceRecordA], ParentContainsErrorRecordException", "MissingMandatoryParameter,Add-DnsServerResourceRecordA"));
      if (tokens.some((token) => token.toLowerCase() === "-createptr")) return fail("The -CreatePtr switch is not available in this simulation: the lab has no reverse lookup zone.\n");
      if (normalise(zone!) !== ZONE) return fail(psError(line, "Add-DnsServerResourceRecordA", `Failed to get zone information for zone ${zone} on server DNS1.`, "InvalidOperation: (:) [Add-DnsServerResourceRecordA], CimException", "WIN32 9601,Add-DnsServerResourceRecordA"));
      const host = normalise(name!);
      if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(host) || host.endsWith(`.${ZONE}`)) return fail(psError(line, "Add-DnsServerResourceRecordA", `Invalid record name '${name}'. Give the host name only, for example files01.`, "InvalidArgument: (:) [Add-DnsServerResourceRecordA], CimException", "WIN32 9560,Add-DnsServerResourceRecordA"));
      if (parseIp(address!) === null || address!.split(".").length !== 4) return fail(psError(line, "Add-DnsServerResourceRecordA", `Cannot bind parameter 'IPv4Address'. Cannot convert value "${address}" to type "System.Net.IPAddress".`, "InvalidArgument: (:) [Add-DnsServerResourceRecordA], ParameterBindingException", "ParameterBindingFailed,Add-DnsServerResourceRecordA"));
      const exists = zoneRecords(dns).some((record) => record.name === `${host}.${ZONE}` && record.type === "A" && record.data === address);
      if (exists) return fail(psError(line, "Add-DnsServerResourceRecordA", `Failed to create resource record ${host} in zone ${ZONE} on server DNS1. The record already exists.`, "ResourceExists: (:) [Add-DnsServerResourceRecordA], CimException", "WIN32 9711,Add-DnsServerResourceRecordA"));
      return ok("", { ...state, dns: { ...dns, added: [...dns.added, { name: host, ip: address! }] } });
    }
    case "get-dnsserverforwarder": {
      const list = `{${dns.forwarders.join(", ")}}`;
      return ok(`\nUseRootHint        : False\nTimeout(S)         : 3\nEnableReordering   : True\nIPAddress          : ${list}\nReorderedIPAddress : ${list}\n\n`);
    }
    case "set-dnsserverforwarder": {
      const start = tokens.findIndex((token) => token.toLowerCase() === "-ipaddress");
      if (start < 0) return fail(psError(line, "Set-DnsServerForwarder", "Cannot process command because of one or more missing mandatory parameters: IPAddress.", "InvalidArgument: (:) [Set-DnsServerForwarder], ParentContainsErrorRecordException", "MissingMandatoryParameter,Set-DnsServerForwarder"));
      const rest: string[] = [];
      for (const token of tokens.slice(start + 1)) {
        if (token.startsWith("-")) break;
        rest.push(token);
      }
      const list = rest.join(" ").split(/[,\s]+/).filter(Boolean);
      if (list.length === 0) return fail(psError(line, "Set-DnsServerForwarder", "Cannot process command because of one or more missing mandatory parameters: IPAddress.", "InvalidArgument: (:) [Set-DnsServerForwarder], ParentContainsErrorRecordException", "MissingMandatoryParameter,Set-DnsServerForwarder"));
      const bad = list.find((item) => parseIp(item) === null || item.split(".").length !== 4);
      if (bad) return fail(psError(line, "Set-DnsServerForwarder", `Cannot bind parameter 'IPAddress'. Cannot convert value "${bad}" to type "System.Net.IPAddress".`, "InvalidArgument: (:) [Set-DnsServerForwarder], ParameterBindingException", "ParameterBindingFailed,Set-DnsServerForwarder"));
      return ok("", { ...state, dns: { ...dns, forwarders: list } });
    }
    case "clear-dnsservercache":
      return ok(
        `\nConfirm\nAre you sure you want to perform this action?\nPerforming the operation "Clear-DnsServerCache" on target "DNS1".\n[Y] Yes  [A] Yes to All  [N] No  [L] No to All  [S] Suspend  [?] Help (default is "Y"): Y  (the simulation answers Yes for you)\n`,
        { ...state, dns: { ...dns, serverCache: [] } },
      );
    default:
      return fail(notRecognised(tokens, line));
  }
}

// ---------------------------------------------------------------- PC-A (Windows client, PowerShell prompt)

const TYPE_NAMES: Record<string, Rtype> = { a: "A", aaaa: "AAAA", mx: "MX", ns: "NS", txt: "TXT", ptr: "PTR" };

function runClient(state: MachineState, line: string): Inner {
  const tokens = words(line);
  const word = tokens[0].toLowerCase();
  const args = tokens.slice(1);
  const canonical = canonicalOf(line);
  const ok = (output: string, next: MachineState = state): Inner => ({ state: next, output, code: 0, canonical });

  switch (word) {
    case "hostname":
      return ok("PC-A\n");
    case "cls":
    case "clear-host":
      return ok("\u001bc");
    case "ipconfig": {
      const flag = (args[0] ?? "").toLowerCase();
      if (args.length === 0) return ok(ipconfig(false));
      if (flag === "/all" && args.length === 1) return ok(ipconfig(true));
      if (flag === "/flushdns" && args.length === 1) return ok("\nWindows IP Configuration\n\nSuccessfully flushed the DNS Resolver Cache.\n", { ...state, dns: { ...state.dns!, clientCache: [] } });
      return { state, output: "\nError: unrecognized or incomplete command line.\n\nUSAGE:\n    ipconfig [/allcompartments] [/? | /all | /flushdns | /displaydns ]\n", code: 1 };
    }
    case "get-dnsclientserveraddress":
      return ok(table(["InterfaceAlias", "Interface Index", "Address Family", "ServerAddresses"], [["Ethernet", "4", "IPv4", `{${DNS_SERVER_IP}}`]]));
    case "get-dnsclientcache": {
      const rows = state.dns!.clientCache.map((entry) => [entry.name, entry.name, "A", entry.status === "ok" ? "Success" : "NotExist", "Answer", String(entry.ttl), entry.status === "ok" ? "4" : "0", entry.ip]);
      return ok(rows.length ? table(["Entry", "Name", "Type", "Status", "Section", "TimeToLive", "Data Length", "Data"], rows) : "");
    }
    case "clear-dnsclientcache":
      return ok("", { ...state, dns: { ...state.dns!, clientCache: [] } });
    case "ping":
      return ping(state, args, canonical);
    case "nslookup":
      return nslookup(state, args, canonical);
    case "resolve-dnsname":
      return resolveDnsName(state, tokens, line, canonical);
    default:
      return { state, output: notRecognised(tokens, line), code: 1 };
  }
}

function ipconfig(all: boolean) {
  const head = all
    ? "\nWindows IP Configuration\n\n   Host Name . . . . . . . . . . . . : PC-A\n   Primary Dns Suffix  . . . . . . . : corp.local\n   Node Type . . . . . . . . . . . . : Hybrid\n   IP Routing Enabled. . . . . . . . : No\n   WINS Proxy Enabled. . . . . . . . : No\n   DNS Suffix Search List. . . . . . : corp.local\n"
    : "\nWindows IP Configuration\n";
  const detail = all
    ? "   Description . . . . . . . . . . . : Intel(R) Ethernet Connection\n   Physical Address. . . . . . . . . : 00-15-5D-0A-14-2C\n   DHCP Enabled. . . . . . . . . . . : No\n   Autoconfiguration Enabled . . . . : Yes\n"
    : "";
  return `${head}\nEthernet adapter Ethernet:\n\n   Connection-specific DNS Suffix  . : corp.local\n${detail}   IPv4 Address. . . . . . . . . . . : ${PC_IP}${all ? "(Preferred)" : ""}\n   Subnet Mask . . . . . . . . . . . : 255.255.255.0\n   Default Gateway . . . . . . . . . : 10.0.10.1\n${all ? `   DNS Servers . . . . . . . . . . . : ${DNS_SERVER_IP}\n` : ""}`;
}

type Resolved = { kind: "ok"; records: Rec[]; authoritative: boolean } | { kind: "nodata" } | { kind: "nxdomain" } | { kind: "servfail" };

/** What a program using the Windows resolver gets for an A lookup: the client cache first, then DNS1. */
function resolveViaClient(state: MachineState, fqdn: string): { result: Resolved; state: MachineState } {
  const dns = state.dns!;
  const hit = dns.clientCache.find((entry) => entry.name === fqdn);
  if (hit) {
    if (hit.status === "nxdomain") return { result: { kind: "nxdomain" }, state };
    return { result: { kind: "ok", records: [{ name: fqdn, type: "A", ttl: hit.ttl, data: hit.ip }], authoritative: false }, state };
  }
  const asked = queryServer(dns, DNS_SERVER_IP, fqdn, "A")!;
  let cache = dns.clientCache;
  const answer = asked.answer;
  if (answer.kind === "ok") cache = [...cache, { name: fqdn, status: "ok", ip: answer.records[0].data, ttl: answer.records[0].ttl }];
  if (answer.kind === "nxdomain") cache = [...cache, { name: fqdn, status: "nxdomain", ip: "", ttl: 900 }];
  return { result: answer, state: { ...state, dns: { ...asked.dns, clientCache: cache } } };
}

/** A short name gets the primary DNS suffix; anything with a dot is taken as written. */
function qualify(name: string) {
  const lower = normalise(name);
  return lower.includes(".") ? lower : `${lower}.${ZONE}`;
}

function ping(state: MachineState, args: string[], canonical: string): Inner {
  const target = args.filter((arg, index) => !arg.startsWith("-") && !(index > 0 && /^-[nl]$/i.test(args[index - 1])))[0];
  if (!target) return { state, output: "\nUsage: ping [-t] [-a] [-n count] [-l size] [-i TTL] target_name\n", code: 1 };
  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(target) && parseIp(target) !== null;
  let next = state;
  let address = target;
  let label = target;
  if (!isIp) {
    const fqdn = qualify(target);
    const { result, state: after } = resolveViaClient(state, fqdn);
    next = after;
    if (result.kind !== "ok") return { state: next, output: `Ping request could not find host ${target}. Please check the name and try again.\n`, code: 1, canonical };
    address = result.records[0].data;
    label = `${fqdn} [${address}]`;
  }
  const header = `\nPinging ${label} with 32 bytes of data:\n`;
  const stats = (received: number) => `\nPing statistics for ${address}:\n    Packets: Sent = 4, Received = ${received}, Lost = ${4 - received} (${(4 - received) * 25}% loss),\n`;
  const lab = ["10.0.10.1", DNS_SERVER_IP, FILE_SERVER_IP, "10.0.10.30", PC_IP];
  const reply = (ttl: number, time: string) =>
    `${header}${Array.from({ length: 4 }, () => `Reply from ${address}: bytes=32 time${time === "<1ms" ? "<1ms" : `=${time}`} TTL=${ttl}`).join("\n")}\n${stats(4)}Approximate round trip times in milli-seconds:\n    Minimum = ${time === "<1ms" ? "0ms" : time}, Maximum = ${time === "<1ms" ? "0ms" : time}, Average = ${time === "<1ms" ? "0ms" : time}\n`;
  if (address === "127.0.0.1" || address === PC_IP) return { state: next, output: reply(128, "<1ms"), code: 0, canonical };
  if (lab.includes(address)) return { state: next, output: reply(address === "10.0.10.1" ? 64 : 128, "<1ms"), code: 0, canonical };
  if (address.startsWith("10.0.10.")) return { state: next, output: `${header}${Array.from({ length: 4 }, () => `Reply from ${PC_IP}: Destination host unreachable.`).join("\n")}\n${stats(4)}`, code: 1, canonical };
  return { state: next, output: reply(117, "14ms"), code: 0, canonical };
}

function serverLabel(server: string) {
  return server === DNS_SERVER_IP ? "UnKnown" : (PUBLIC_RESOLVERS[server] ?? "UnKnown");
}

function nslookup(state: MachineState, args: string[], canonical: string): Inner {
  const options = args.filter((arg) => arg.startsWith("-"));
  const plain = args.filter((arg) => !arg.startsWith("-"));
  const usage: Inner = { state, output: "Usage: nslookup [-type=TYPE] name [server]\n(Interactive mode is not available in this simulation.)\n", code: 1 };
  if (plain.length < 1 || plain.length > 2) return usage;
  let type: Rtype = "A";
  for (const option of options) {
    const match = /^-(?:type|querytype|q|ty)=(\w+)$/i.exec(option);
    if (!match) return { state, output: `*** Invalid option: ${option}\n`, code: 1, canonical };
    const found = TYPE_NAMES[match[1].toLowerCase()];
    if (!found) return { state, output: `*** Invalid option: ${option}\n`, code: 1, canonical };
    type = found;
  }
  const server = plain[1] ?? DNS_SERVER_IP;
  const asked = plain[0];
  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(asked) && parseIp(asked) !== null;
  let name = isIp ? reverseName(asked) : normalise(asked);
  if (isIp) type = "PTR";
  else if (!name.includes(".") && server === DNS_SERVER_IP) name = `${name}.${ZONE}`;
  const label = serverLabel(server);
  const shown = isIp ? asked : name;
  const header = `${server === DNS_SERVER_IP ? `*** Can't find server name for address ${server}: Non-existent domain\n` : ""}Server:  ${label}\nAddress:  ${server}\n\n`;

  const queried = queryServer(state.dns!, server, name, type);
  if (!queried) {
    return { state, output: `DNS request timed out.\n    timeout was 2 seconds.\n${header}DNS request timed out.\n    timeout was 2 seconds.\n*** Request to ${label} timed-out\n`, code: 1, canonical };
  }
  const next: MachineState = { ...state, dns: queried.dns };
  const answer = queried.answer;
  if (answer.kind === "nxdomain") return { state: next, output: `${header}*** ${label} can't find ${shown}: Non-existent domain\n`, code: 1, canonical };
  if (answer.kind === "servfail") return { state: next, output: `${header}*** ${label} can't find ${shown}: Server failed\n`, code: 1, canonical };
  if (answer.kind === "nodata") return { state: next, output: `${header}The server answered, but it has no ${type} record for ${shown}.\n`, code: 0, canonical };
  const nonAuth = answer.authoritative ? "" : "Non-authoritative answer:\n";
  const records = answer.records;
  let body: string;
  if (type === "A" || type === "AAAA") {
    const addresses = records.map((record) => record.data);
    body = `Name:    ${records[0].name}\n${addresses.length > 1 ? `Addresses:  ${addresses.join("\n          ")}` : `Address:  ${addresses[0]}`}\n`;
  } else if (type === "PTR") {
    body = `Name:    ${records[0].data}\nAddress:  ${asked}\n`;
  } else if (type === "MX") {
    const glue = records.map((record) => PUBLIC_RECORDS.find((item) => item.name === record.data && item.type === "A")).filter((item): item is Rec => Boolean(item));
    body = `${records.map((record) => `${record.name}\tMX preference = ${record.pref}, mail exchanger = ${record.data}`).join("\n")}\n${glue.map((item) => `\n${item.name}\tinternet address = ${item.data}`).join("")}\n`;
  } else if (type === "NS") {
    const glue = records.map((record) => zoneRecords(state.dns!).concat(PUBLIC_RECORDS).find((item) => item.name === record.data && item.type === "A")).filter((item): item is Rec => Boolean(item));
    body = `${records.map((record) => `${record.name}\tnameserver = ${record.data}`).join("\n")}\n${glue.map((item) => `\n${item.name}\tinternet address = ${item.data}`).join("")}\n`;
  } else {
    body = `${records.map((record) => `${record.name}\ttext =\n\n\t"${record.data}"`).join("\n")}\n`;
  }
  return { state: next, output: `${header}${nonAuth}${body}`, code: 0, canonical };
}

function resolveDnsName(state: MachineState, tokens: string[], line: string, canonical: string): Inner {
  const typeText = flagValue(tokens, "Type");
  const serverFlag = flagValue(tokens, "Server");
  const nameFlag = flagValue(tokens, "Name");
  const positional = tokens.slice(1).filter((token, index, all) => !token.startsWith("-") && !(index > 0 && /^-(type|server|name)$/i.test(all[index - 1])));
  const asked = nameFlag ?? positional[0];
  if (!asked) return { state, output: "\ncmdlet Resolve-DnsName at command pipeline position 1\nSupply values for the following parameters:\nName: \n", code: 1, canonical };
  let type: Rtype = "A";
  if (typeText) {
    const found = TYPE_NAMES[typeText.toLowerCase()];
    if (!found) return { state, output: psError(line, "Resolve-DnsName", `Cannot bind parameter 'Type'. The record type "${typeText}" is not supported in this simulation (try A, AAAA, MX, NS, TXT or PTR).`, "InvalidArgument: (:) [Resolve-DnsName], ParameterBindingException", "ParameterBindingFailed,Resolve-DnsName"), code: 1, canonical };
    type = found;
  }
  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(asked) && parseIp(asked) !== null;
  if (isIp && !typeText) type = "PTR";
  const name = isIp ? reverseName(asked) : normalise(asked);
  const fqdn = isIp || name.includes(".") ? name : `${name}.${ZONE}`;
  const failure = (reason: string, id: string, next: MachineState): Inner => ({
    state: next,
    output: psError(line, "Resolve-DnsName", `${asked} : ${reason}`, `ResourceUnavailable: (${asked}:String) [Resolve-DnsName], Win32Exception`, `${id},Microsoft.DnsClient.Commands.ResolveDnsName`),
    code: 1,
    canonical,
  });

  let result: Resolved;
  let next = state;
  if (serverFlag) {
    const queried = queryServer(state.dns!, serverFlag, fqdn, type);
    if (!queried) return failure("This operation returned because the timeout period expired", "ERROR_TIMEOUT", state);
    result = queried.answer;
    next = { ...state, dns: queried.dns };
  } else if (type === "A") {
    const resolved = resolveViaClient(state, fqdn);
    result = resolved.result;
    next = resolved.state;
  } else {
    const queried = queryServer(state.dns!, DNS_SERVER_IP, fqdn, type)!;
    result = queried.answer;
    next = { ...state, dns: queried.dns };
  }
  if (result.kind === "nxdomain") return failure("DNS name does not exist", "DNS_ERROR_RCODE_NAME_ERROR", next);
  if (result.kind === "servfail") return failure("DNS server failure", "DNS_ERROR_RCODE_SERVER_FAILURE", next);
  if (result.kind === "nodata") return failure("DNS record does not exist", "DNS_INFO_NO_RECORDS", next);

  const rows = result.records;
  let output: string;
  if (type === "MX") output = table(["Name", "Type", "TTL", "Section", "NameExchange", "Preference"], rows.map((r) => [r.name, "MX", String(r.ttl), "Answer", r.data, String(r.pref)]));
  else if (type === "NS") output = table(["Name", "Type", "TTL", "Section", "NameHost"], rows.map((r) => [r.name, "NS", String(r.ttl), "Answer", r.data]));
  else if (type === "PTR") output = table(["Name", "Type", "TTL", "Section", "NameHost"], rows.map((r) => [r.name, "PTR", String(r.ttl), "Answer", r.data]));
  else if (type === "TXT") output = table(["Name", "Type", "TTL", "Section", "Strings"], rows.map((r) => [r.name, "TXT", String(r.ttl), "Answer", `{${r.data}}`]));
  else output = table(["Name", "Type", "TTL", "Section", "IPAddress"], rows.map((r) => [r.name, type, String(r.ttl), "Answer", r.data]));
  return { state: next, output, code: 0, canonical };
}
