import { fail, ok, parse } from "./commands";
import type { Result } from "./commands";
import { CLOCK, readFile } from "./fs";
import type { DnsState, MachineState } from "./types";

/**
 * Name resolution on app01. A name is turned into an address the way a Linux client does it: the order in
 * /etc/nsswitch.conf decides whether /etc/hosts or DNS answers first, DNS uses the servers and search domains in
 * /etc/resolv.conf, and the company DNS server (192.168.10.2, with 192.168.10.3 as its secondary) holds the real zone.
 * getent follows nsswitch like an application; dig and host go straight to DNS and never read /etc/hosts.
 * Nothing about which layer is at fault is stored: it follows from the files the learner edits.
 */

export const DNS_COMMANDS = ["dig", "host", "resolvectl", "nc"];
export const DNS_DOMAIN = "corp.example.com";
export const DNS_PRIMARY = "192.168.10.2";
export const DNS_SECONDARY = "192.168.10.3";
export const STUB = "127.0.0.53";
export const DB_NAME = `db01.${DNS_DOMAIN}`;
export const DB_IP = "192.168.10.40";
export const STALE_IP = "192.168.10.30";
export const DB_PORT = 5432;

export const NSSWITCH = `# /etc/nsswitch.conf
#
# Example configuration of GNU Name Service Switch functionality.
# If you have the \`glibc-doc-reference' and \`info' packages installed, try:
# \`info libc "Name Service Switch"' for information about this file.

passwd:         files systemd
group:          files systemd
shadow:         files systemd
gshadow:        files systemd

hosts:          files mdns4_minimal [NOTFOUND=return] dns
networks:       files

protocols:      db files
services:       db files
ethers:         db files
rpc:            db files

netgroup:       nis
`;

export const STUB_RESOLV = `# This is /run/systemd/resolve/stub-resolv.conf managed by man:systemd-resolved(8).
# Do not edit.
#
# This file might be symlinked as /etc/resolv.conf. If you're looking at
# /etc/resolv.conf and seeing this text, you have followed the symlink.
#
# This is a dynamic resolv.conf file for connecting local clients to the
# internal DNS stub resolver of systemd-resolved. This file lists all
# configured search domains.
#
# Run "resolvectl status" to see details about the uplink DNS servers
# currently in use.
#
# Third party programs should typically not access this file directly, but only
# through the symlink at /etc/resolv.conf. To manage man:resolv.conf(5) in a
# different way, replace this symlink by a static file or a different symlink.
#
# See man:systemd-resolved.service(8) for details about the supported modes of
# operation for /etc/resolv.conf.

nameserver ${STUB}
options edns0 trust-ad
search ${DNS_DOMAIN}
`;

export const HOSTS_FILE = (hostname: string) => `127.0.0.1 localhost
192.168.10.20  ${hostname}.${DNS_DOMAIN} ${hostname}
${STALE_IP}  ${DB_NAME} db01   # old db server

# The following lines are desirable for IPv6 capable hosts
::1     ip6-localhost ip6-loopback
fe00::0 ip6-localnet
ff00::0 ip6-mcastprefix
ff02::1 ip6-allnodes
ff02::2 ip6-allrouters
`;

/** The zone the company DNS server holds. */
const ZONE_A: Record<string, string> = {
  [`ns1.${DNS_DOMAIN}`]: DNS_PRIMARY,
  [`ns2.${DNS_DOMAIN}`]: DNS_SECONDARY,
  [`app01.${DNS_DOMAIN}`]: "192.168.10.20",
  [`web01.${DNS_DOMAIN}`]: "192.168.10.21",
  [DB_NAME]: DB_IP,
  [`mail01.${DNS_DOMAIN}`]: "192.168.10.25",
};
const ZONE_SOA = `${DNS_DOMAIN}. 3600 IN SOA ns1.${DNS_DOMAIN}. hostmaster.${DNS_DOMAIN}. 2026121601 7200 3600 1209600 3600`;
const iso = () => CLOCK.toISOString();

export const dnsOf = (state: MachineState): DnsState => (state.dns ??= { probes: [], flushes: [] });

// ---- the client's configuration -----------------------------------------------------------------

type HostLine = { ip: string; names: string[] };

export function hostsLines(state: MachineState): HostLine[] {
  const text = readFile(state, "/etc/hosts") ?? "";
  const rows: HostLine[] = [];
  for (const raw of text.split("\n")) {
    const parts = raw.replace(/#.*/, "").trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) rows.push({ ip: parts[0], names: parts.slice(1) });
  }
  return rows;
}

/** The sources of the `hosts:` line, in order: files and dns. Other modules (mdns4_minimal, myhostname) are ignored. */
export function hostSources(state: MachineState): ("files" | "dns")[] {
  const text = readFile(state, "/etc/nsswitch.conf") ?? "";
  const line = text.split("\n").find((l) => /^\s*hosts\s*:/.test(l));
  if (!line) return ["files", "dns"];
  const words = line.replace(/^\s*hosts\s*:/, "").replace(/\[[^\]]*\]/g, " ").replace(/#.*/, "").split(/\s+/).filter(Boolean);
  const out: ("files" | "dns")[] = [];
  for (const w of words) {
    const kind = w === "files" ? "files" : w === "dns" || w === "resolve" ? "dns" : null;
    if (kind && !out.includes(kind)) out.push(kind);
  }
  return out;
}

export function resolvConf(state: MachineState) {
  const text = readFile(state, "/etc/resolv.conf") ?? "";
  const servers: string[] = [];
  let search: string[] = [];
  let ndots = 1;
  for (const raw of text.split("\n")) {
    const line = raw.replace(/[#;].*/, "").trim();
    const [key, ...rest] = line.split(/\s+/);
    if (key === "nameserver" && rest[0] && servers.length < 3) servers.push(rest[0]);
    else if (key === "search" || key === "domain") search = rest;
    else if (key === "options") for (const o of rest) if (o.startsWith("ndots:")) ndots = Number(o.slice(6)) || 1;
  }
  return { servers, search, ndots };
}

/** The company servers that actually answer (the stub forwards to the primary). */
const answers = (server: string) => [STUB, DNS_PRIMARY, DNS_SECONDARY].includes(server);

// ---- DNS lookups ---------------------------------------------------------------------------------

type Status = "NOERROR" | "NXDOMAIN";
type Reply = { status: Status; records: { name: string; type: string; data: string }[] };

const fqdn = (name: string) => (name.endsWith(".") ? name.slice(0, -1) : name).toLowerCase();

function zoneQuery(name: string, type: string): Reply {
  const key = fqdn(name);
  const records: Reply["records"] = [];
  let exists = false;
  const inZone = key === DNS_DOMAIN || key.endsWith(`.${DNS_DOMAIN}`);
  if (ZONE_A[key]) {
    exists = true;
    if (type === "A") records.push({ name: key, type: "A", data: ZONE_A[key] });
  }
  if (key === DNS_DOMAIN) {
    exists = true;
    if (type === "MX") records.push({ name: key, type: "MX", data: `10 mail01.${DNS_DOMAIN}.` });
    if (type === "NS") {
      records.push({ name: key, type: "NS", data: `ns1.${DNS_DOMAIN}.` }, { name: key, type: "NS", data: `ns2.${DNS_DOMAIN}.` });
    }
  }
  if (type === "PTR" && key.endsWith(".in-addr.arpa")) {
    const ip = key.replace(".in-addr.arpa", "").split(".").reverse().join(".");
    const owner = Object.entries(ZONE_A).find(([, v]) => v === ip)?.[0];
    if (owner) {
      exists = true;
      records.push({ name: key, type: "PTR", data: `${owner}.` });
    }
  }
  if (!exists && !inZone && !key.endsWith(".in-addr.arpa")) return { status: "NXDOMAIN", records: [] };
  return { status: exists ? "NOERROR" : "NXDOMAIN", records };
}

/** The name a lookup for a short name tries, in order, for the DNS source (search domains and ndots). */
export function dnsCandidates(name: string, search: string[], ndots: number): string[] {
  if (name.endsWith(".")) return [name.slice(0, -1)];
  const dots = name.split(".").length - 1;
  const expanded = search.map((s) => `${name}.${s}`);
  return dots >= ndots ? [name, ...expanded] : [...expanded, name];
}

export type Resolved = { ip: string; name: string; aliases: string[]; source: "files" | "dns" } | null;

/** Resolves a name or an address the way a program does: nsswitch order, /etc/hosts, then DNS with the search list. */
export function resolveHost(state: MachineState, query: string): Resolved {
  for (const source of hostSources(state)) {
    if (source === "files") {
      const rows = hostsLines(state);
      const hit = /^\d+\.\d+\.\d+\.\d+$/.test(query) ? rows.find((r) => r.ip === query) : rows.find((r) => r.names.some((n) => n.toLowerCase() === query.toLowerCase()));
      if (hit) return { ip: hit.ip, name: hit.names[0], aliases: hit.names.slice(1), source: "files" };
    } else {
      const conf = resolvConf(state);
      if (!conf.servers.some(answers)) continue;
      if (/^\d+\.\d+\.\d+\.\d+$/.test(query)) {
        const ptr = zoneQuery(`${query.split(".").reverse().join(".")}.in-addr.arpa`, "PTR").records[0];
        if (ptr) return { ip: query, name: fqdn(ptr.data), aliases: [], source: "dns" };
        continue;
      }
      for (const candidate of dnsCandidates(query, conf.search, conf.ndots)) {
        const hit = zoneQuery(candidate, "A").records[0];
        if (hit) return { ip: hit.data, name: fqdn(candidate), aliases: [], source: "dns" };
      }
    }
  }
  return null;
}

const row = (r: NonNullable<Resolved>) => `${r.ip.padEnd(15)} ${[r.name, ...r.aliases].join(" ")}\n`;

/** `getent hosts [NAME...]`. Returns null unless this is the DNS project, so the account lookups still work. */
export function runDnsGetent(state: MachineState, args: string[]): Result | null {
  if (!state.dns || args[0] !== "hosts") return null;
  const keys = args.slice(1);
  if (!keys.length) return ok(hostsLines(state).map((r) => `${r.ip.padEnd(15)} ${r.names.join(" ")}\n`).join(""));
  let out = "";
  let missing = false;
  for (const key of keys) {
    const found = resolveHost(state, key);
    if (found) out += row(found);
    else missing = true;
  }
  return { out, err: "", code: missing ? 2 : 0 };
}

// ---- dig and host --------------------------------------------------------------------------------

const TYPES = ["A", "AAAA", "MX", "NS", "TXT", "PTR", "CNAME", "SOA", "ANY"];
const when = () => "Wed Dec 16 08:30:00 UTC 2026";

function digRecord(r: Reply["records"][number]) {
  return `${r.name}.`.padEnd(24, " ").replace(/ +$/, "") + `\t3600\tIN\t${r.type}\t${r.data}`;
}

function runDig(state: MachineState, args: string[]): Result {
  let server: string | null = null;
  let short = false;
  let reverse: string | null = null;
  let name: string | null = null;
  let type = "A";
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a.startsWith("@")) server = a.slice(1);
    else if (a === "+short") short = true;
    else if (a === "+trace") return fail("Simulator note: +trace needs the root servers, which this simulation does not have. Use dig @192.168.10.2 NAME to ask one server.\n", 1);
    else if (a.startsWith("+") || a === "-4" || a === "-6") continue;
    else if (a === "-x") reverse = args[(i += 1)] ?? null;
    else if (a.startsWith("-")) return fail(`Invalid option: ${a}\nUsage:  dig [@global-server] [q-opt] [d-opt] [domain] [q-type] [q-class]\n`, 1);
    else if (TYPES.includes(a.toUpperCase()) && name) type = a.toUpperCase();
    else if (!name) name = a;
  }
  if (reverse) {
    if (!/^\d+\.\d+\.\d+\.\d+$/.test(reverse)) return fail(`Invalid IP address ${reverse}\n`, 1);
    name = `${reverse.split(".").reverse().join(".")}.in-addr.arpa`;
    type = "PTR";
  }
  const conf = resolvConf(state);
  const servers = server ? [server] : conf.servers;
  const asked = name ?? ".";
  const header = `\n; <<>> DiG 9.18.28-0ubuntu0.24.04.1-Ubuntu <<>> ${args.join(" ")}\n`;
  if (!servers.length) return { out: "", err: `${header};; global options: +cmd\n;; no servers could be reached\n`, code: 9 };
  const target = servers[0];
  if (!answers(target)) {
    const lines = [0, 1, 2].map(() => `;; communications error to ${target}#53: timed out`).join("\n");
    return { out: `${lines}\n${header}${server ? "; (1 server found)\n" : ""};; global options: +cmd\n;; no servers could be reached\n`, err: "", code: 9 };
  }
  // dig does not use the search list unless +search is given: a short name is looked up as it is.
  const reply = name ? zoneQuery(asked, type) : { status: "NOERROR" as Status, records: [] };
  if (short) return { out: reply.records.map((r) => r.data).join("\n") + (reply.records.length ? "\n" : ""), err: "", code: 0 };
  const authoritative = target === DNS_PRIMARY || target === DNS_SECONDARY;
  const flags = `qr${authoritative ? " aa" : ""} rd ra`;
  const answer = reply.records;
  const authority = !answer.length && fqdn(asked).endsWith(DNS_DOMAIN) ? [ZONE_SOA] : !answer.length ? [`. 3600 IN SOA a.root-servers.net. nstld.verisign-grs.com. 2026121600 1800 900 604800 86400`] : [];
  const lines = [
    `; <<>> DiG 9.18.28-0ubuntu0.24.04.1-Ubuntu <<>> ${args.join(" ")}`,
    ";; global options: +cmd",
    ";; Got answer:",
    `;; ->>HEADER<<- opcode: QUERY, status: ${reply.status}, id: 41208`,
    `;; flags: ${flags}; QUERY: 1, ANSWER: ${answer.length}, AUTHORITY: ${authority.length}, ADDITIONAL: 1`,
    "",
    ";; OPT PSEUDOSECTION:",
    "; EDNS: version: 0, flags:; udp: 65494",
    ";; QUESTION SECTION:",
    `;${asked.endsWith(".") ? asked : `${asked}.`}\t\t\tIN\t${type}`,
    "",
  ];
  if (answer.length) lines.push(";; ANSWER SECTION:", ...answer.map(digRecord), "");
  if (authority.length) lines.push(";; AUTHORITY SECTION:", authority[0].replace(/^(\S+) 3600 IN SOA /, "$1\t3600\tIN\tSOA\t"), "");
  lines.push(";; Query time: 1 msec", `;; SERVER: ${target}#53(${target}) (UDP)`, `;; WHEN: ${when()}`, `;; MSG SIZE  rcvd: ${40 + asked.length + answer.length * 28}`, "");
  return { out: `\n${lines.join("\n")}`, err: "", code: 0 };
}

function runHost(state: MachineState, args: string[]): Result {
  const operands = args.filter((a) => !a.startsWith("-"));
  const target = operands[0];
  if (!target) return fail("Usage: host [-aCdlriTwv] [-N ndots] [-t type] [-W time]\n            [-R number] [-m flag] [-p port] hostname [server]\n", 1);
  const conf = resolvConf(state);
  if (!conf.servers.some(answers)) return { out: "", err: `;; communications error to ${conf.servers[0] ?? "127.0.0.1"}#53: timed out\n;; no servers could be reached\n`, code: 1 };
  if (/^\d+\.\d+\.\d+\.\d+$/.test(target)) {
    const ptr = zoneQuery(`${target.split(".").reverse().join(".")}.in-addr.arpa`, "PTR").records[0];
    if (!ptr) return { out: `Host ${target.split(".").reverse().join(".")}.in-addr.arpa. not found: 3(NXDOMAIN)\n`, err: "", code: 1 };
    return ok(`${target.split(".").reverse().join(".")}.in-addr.arpa domain name pointer ${ptr.data}\n`);
  }
  for (const candidate of dnsCandidates(target, conf.search, conf.ndots)) {
    const hit = zoneQuery(candidate, "A").records[0];
    if (hit) return ok(`${fqdn(candidate)} has address ${hit.data}\n`);
  }
  return { out: `Host ${target} not found: 3(NXDOMAIN)\n`, err: "", code: 1 };
}

// ---- resolvectl ----------------------------------------------------------------------------------

function runResolvectl(state: MachineState, args: string[]): Result {
  const { operands } = parse(args);
  const conf = resolvConf(state);
  const verb = operands[0];
  if (verb === "status" || verb === undefined) {
    return ok(
      [
        "Global",
        "       Protocols: -LLMNR -mDNS -DNSOverTLS DNSSEC=no/unsupported",
        "resolv.conf mode: stub",
        "",
        "Link 2 (ens33)",
        "    Current Scopes: DNS",
        "         Protocols: +DefaultRoute -LLMNR -mDNS -DNSOverTLS DNSSEC=no/unsupported",
        `Current DNS Server: ${DNS_PRIMARY}`,
        `       DNS Servers: ${DNS_PRIMARY} ${DNS_SECONDARY}`,
        `        DNS Domain: ${DNS_DOMAIN}`,
        "",
      ].join("\n"),
    );
  }
  if (verb === "flush-caches") {
    if (state.user !== "root") return fail("Failed to flush caches: Interactive authentication required.\n", 1);
    dnsOf(state).flushes.push(state.log.length);
    return ok();
  }
  if (verb === "query") {
    const names = operands.slice(1);
    if (!names.length) return fail("Failed to parse arguments: no name given\n", 1);
    let out = "";
    let code = 0;
    for (const n of names) {
      const found = resolveHost(state, n);
      if (!found) {
        code = 1;
        out += `${n}: resolve call failed: '${n}' not found\n`;
        continue;
      }
      const fromFile = found.source === "files";
      out += `${n}: ${found.ip}${fromFile ? "" : "           -- link: ens33"}\n`;
      if (found.name !== n) out += `${"".padEnd(n.length + 2)}-- canonical name: ${found.name}\n`;
      out += fromFile
        ? "\n-- Information acquired via protocol DNS in 82us.\n-- Data is authenticated: yes; Data was acquired via local or encrypted transport: yes\n-- Data from: synthetic\n"
        : "\n-- Information acquired via protocol DNS in 1.9ms.\n-- Data is authenticated: no; Data was acquired via local or encrypted transport: no\n-- Data from: network\n";
    }
    return { out, err: "", code };
  }
  if (verb === "statistics") return ok(`DNSSEC supported by current servers: no\n\nTransactions\nCurrent Transactions: 0\n  Total Transactions: 12\n\nCache\n  Current Cache Size: 2\n          Cache Hits: 3\n        Cache Misses: 9\n\nDNSSEC Verdicts\n              Secure: 0\n            Insecure: 0\n               Bogus: 0\n       Indeterminate: 0\n`);
  void conf;
  return fail(`Unknown command verb ${verb}.\n`, 1);
}

// ---- nc -z to a name -----------------------------------------------------------------------------

function runNc(state: MachineState, args: string[]): Result | null {
  const words = args.filter((a, i) => !a.startsWith("-") && !(args[i - 1] === "-w"));
  const flags = args.filter((a) => a.startsWith("-")).join("");
  if (!flags.includes("z") || words.length < 2) return null;
  const [host, portText] = words;
  const port = Number(portText);
  const found = /^\d+\.\d+\.\d+\.\d+$/.test(host) ? { ip: host } : resolveHost(state, host);
  const dns = dnsOf(state);
  if (!found) return { out: "", err: `nc: getaddrinfo for host "${host}" port ${portText}: Name or service not known\n`, code: 1 };
  const good = found.ip === DB_IP && port === DB_PORT;
  dns.probes.push({ host, ip: found.ip, port, ok: good, at: state.log.length });
  const label = host === found.ip ? host : `${host} (${found.ip})`;
  if (good) return ok(`Connection to ${label} ${port} port [tcp/postgresql] succeeded!\n`);
  const err = found.ip === STALE_IP ? "timed out: Operation now in progress" : "failed: Connection refused";
  return { out: "", err: `nc: connect to ${host} (${found.ip}) port ${port} (tcp) ${err}\n`, code: 1 };
}

export function runDnsCommand(state: MachineState, name: string, args: string[]): Result | null {
  if (!state.dns) return null;
  switch (name) {
    case "dig":
      return runDig(state, args);
    case "host":
      return runHost(state, args);
    case "resolvectl":
      return runResolvectl(state, args);
    case "nc":
      return runNc(state, args);
    default:
      return null;
  }
}

/** The files and links a name-resolution machine starts with. */
export function seedDns(state: MachineState) {
  const stamp = iso();
  const dir = (path: string) => (state.nodes[path] ??= { type: "dir", owner: "root", group: "root", mode: 0o755, mtime: stamp });
  const put = (path: string, content: string, mode = 0o644, owner = "root") => {
    state.nodes[path] = { type: "file", owner, group: owner, mode, mtime: stamp, content };
  };
  dir("/run");
  dir("/run/systemd");
  dir("/run/systemd/resolve");
  put("/run/systemd/resolve/stub-resolv.conf", STUB_RESOLV);
  state.nodes["/etc/resolv.conf"] = { type: "link", owner: "root", group: "root", mode: 0o777, mtime: stamp, target: "../run/systemd/resolve/stub-resolv.conf" };
  put("/etc/nsswitch.conf", NSSWITCH);
  put("/etc/hosts", HOSTS_FILE(state.hostname));
  dnsOf(state);
}
