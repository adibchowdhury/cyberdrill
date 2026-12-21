import { badFlag, fail, ok, parse } from "./commands";
import type { Result } from "./commands";
import { lookup } from "./fs";
import type { MachineState, NetAddress, NetRoute, NetState } from "./types";

/**
 * Network configuration on an Ubuntu server: ip (address, link, route, neigh), ping, netplan (generate, try, apply) and
 * resolvectl status. The live state (`state.net`) is what `ip` shows. The saved configuration is the YAML under
 * /etc/netplan, read the way netplan reads it: files in alphabetical order, later values replacing earlier scalars and
 * lists adding to earlier lists. A reboot throws the live state away and builds it again from those files, so a change
 * made only with `ip` does not survive.
 */

export const NET_COMMANDS = ["ip", "ping", "netplan", "resolvectl"];

const isRoot = (state: MachineState) => state.user === "root";
const GATEWAY = "192.168.10.1";
/** What a DHCP lease gives this machine, and the hosts on its network that answer. */
const LEASE = { cidr: "192.168.10.57/24", dns: "192.168.10.2" };
const NEIGHBOURS = new Set(["192.168.10.1", "192.168.10.2"]);
const NAMES: Record<string, string> = { "example.com": "192.0.2.80", "gateway.example.com": GATEWAY };

// ---- addresses ----------------------------------------------------------------------------------

const toInt = (ip: string) => ip.split(".").reduce((n, p) => n * 256 + Number(p), 0);
const toIp = (n: number) => [n / 16777216, n / 65536, n / 256, n].map((v) => Math.floor(v) % 256).join(".");
const isIp = (text: string) => /^\d{1,3}(\.\d{1,3}){3}$/.test(text) && text.split(".").every((p) => Number(p) <= 255);
const validCidr = (text: string) => {
  const [ip, len] = text.split("/");
  return isIp(ip) && /^\d{1,2}$/.test(len ?? "") && Number(len) <= 32;
};
const mask = (len: number) => (len === 0 ? 0 : (0xffffffff << (32 - len)) >>> 0);
const network = (cidr: string) => {
  const [ip, len] = cidr.split("/");
  return (toInt(ip) & mask(Number(len))) >>> 0;
};
const inSubnet = (ip: string, cidr: string) => network(`${ip}/${cidr.split("/")[1]}`) === network(cidr);
const broadcast = (cidr: string) => toIp(((network(cidr) | ~mask(Number(cidr.split("/")[1]))) >>> 0));

// ---- the saved configuration ----------------------------------------------------------------------

type Yaml = string | boolean | Yaml[] | { [key: string]: Yaml };
type Line = { indent: number; text: string };

function scalar(raw: string): Yaml {
  const text = raw.trim();
  if (text.startsWith("[") && text.endsWith("]")) return text.slice(1, -1).split(",").map((p) => p.trim()).filter(Boolean).map((p) => scalar(p));
  if (text === "true") return true;
  if (text === "false") return false;
  return text.replace(/^(["'])(.*)\1$/, "$2");
}

/** Reads the small part of YAML netplan files use: nested maps, lists, flow lists and scalars. Tabs for indentation are an error, as in YAML. */
function parseYaml(text: string): Yaml {
  const lines: Line[] = [];
  text.split("\n").forEach((raw, row) => {
    const bare = raw.replace(/(^|\s)#.*$/, "");
    if (!bare.trim()) return;
    const lead = /^[ \t]*/.exec(bare)![0];
    if (lead.includes("\t")) throw new Error(`found character '\\t' that cannot start any token at line ${row + 1}`);
    lines.push({ indent: lead.length, text: bare.trim() });
  });
  let at = 0;
  const block = (indent: number): Yaml => {
    if (lines[at].text.startsWith("- ") || lines[at].text === "-") {
      const items: Yaml[] = [];
      while (at < lines.length && lines[at].indent === indent && (lines[at].text.startsWith("- ") || lines[at].text === "-")) {
        const rest = lines[at].text.slice(1).trim();
        if (/^[\w.-]+:(\s|$)/.test(rest)) {
          lines[at] = { indent: indent + 2, text: rest };
          items.push(block(indent + 2));
        } else {
          at += 1;
          items.push(scalar(rest));
        }
      }
      return items;
    }
    const map: { [key: string]: Yaml } = {};
    while (at < lines.length && lines[at].indent === indent) {
      const match = /^([\w.-]+):(?:\s+(.*))?$/.exec(lines[at].text);
      if (!match) throw new Error(`could not find expected ':' at line ${at + 1}`);
      at += 1;
      if (match[2] !== undefined && match[2] !== "") map[match[1]] = scalar(match[2]);
      else if (at < lines.length && lines[at].indent > indent) map[match[1]] = block(lines[at].indent);
      else map[match[1]] = "";
    }
    if (at < lines.length && lines[at].indent > indent) throw new Error(`bad indentation at line ${at + 1}`);
    return map;
  };
  if (!lines.length) return {};
  const tree = block(lines[0].indent);
  if (at < lines.length) throw new Error(`bad indentation at line ${at + 1}`);
  return tree;
}

type Settings = { dhcp4: boolean; addresses: string[]; routes: { to: string; via?: string }[]; gateway4?: string; dns: string[] };

const asList = (value: Yaml | undefined): Yaml[] => (Array.isArray(value) ? value : value === undefined || value === "" ? [] : [value]);
const asMap = (value: Yaml | undefined): { [key: string]: Yaml } => (value && typeof value === "object" && !Array.isArray(value) ? value : {});

export type NetplanResult = { ok: true; settings: Settings; warnings: string[] } | { ok: false; error: string; warnings: string[] };

/** What netplan makes of every file in /etc/netplan, for one interface. */
export function readNetplan(state: MachineState, iface: string): NetplanResult {
  const warnings: string[] = [];
  const settings: Settings = { dhcp4: false, addresses: [], routes: [], dns: [] };
  const files = Object.keys(state.nodes).filter((p) => /^\/etc\/netplan\/[^/]+\.yaml$/.test(p)).sort((a, b) => a.split("/").pop()!.localeCompare(b.split("/").pop()!));
  for (const path of files) {
    const node = state.nodes[path];
    if (node.type !== "file") continue;
    if (node.mode & 0o077) warnings.push(`Permissions for ${path} are too open. Netplan configuration should NOT be accessible by others.`);
    let tree: Yaml;
    try {
      tree = parseYaml(node.content);
    } catch (error) {
      return { ok: false, error: `Invalid YAML at ${path}: ${(error as Error).message}`, warnings };
    }
    const network = asMap(asMap(tree).network);
    if (!Object.keys(network).length) return { ok: false, error: `${path}: Error in network definition: missing 'network' key`, warnings };
    const card = asMap(asMap(network.ethernets)[iface]);
    if (card.dhcp4 !== undefined) settings.dhcp4 = card.dhcp4 === true;
    for (const address of asList(card.addresses)) {
      if (typeof address !== "string") continue;
      if (!address.includes("/")) return { ok: false, error: `${path}: Error in network definition: address '${address}' is missing /prefixlength`, warnings };
      if (!validCidr(address)) return { ok: false, error: `${path}: Error in network definition: invalid address '${address}'`, warnings };
      settings.addresses.push(address);
    }
    for (const entry of asList(card.routes)) {
      const route = asMap(entry);
      if (typeof route.to !== "string") return { ok: false, error: `${path}: Error in network definition: invalid route: missing 'to'`, warnings };
      settings.routes.push({ to: route.to, via: typeof route.via === "string" ? route.via : undefined });
    }
    if (typeof card.gateway4 === "string") {
      settings.gateway4 = card.gateway4;
      warnings.push("`gateway4` has been deprecated, use default routes instead.\nSee the 'Default routes' section of the documentation for more details.");
    }
    for (const server of asList(asMap(card.nameservers).addresses)) if (typeof server === "string") settings.dns.push(server);
  }
  return { ok: true, settings, warnings };
}

// ---- live state ----------------------------------------------------------------------------------

/** The live state a configuration produces: a route whose next hop is not on a connected network is refused by the kernel. */
function fromSettings(settings: Settings): Pick<NetState, "addrs" | "routes" | "dns"> {
  const addrs: NetAddress[] = [];
  if (settings.dhcp4) addrs.push({ cidr: LEASE.cidr, dynamic: true });
  for (const cidr of settings.addresses) addrs.push({ cidr });
  const routes: NetRoute[] = [];
  const reachable = (via: string) => addrs.some((a) => inSubnet(via, a.cidr));
  const add = (route: NetRoute) => {
    if (route.via && !reachable(route.via)) return;
    if (!routes.some((r) => r.dst === route.dst)) routes.push(route);
  };
  if (settings.dhcp4) add({ dst: "default", via: GATEWAY, proto: "dhcp" });
  for (const route of settings.routes) add({ dst: route.to === "0.0.0.0/0" ? "default" : route.to, via: route.via, proto: "static" });
  if (settings.gateway4) add({ dst: "default", via: settings.gateway4, proto: "static" });
  return { addrs, routes, dns: [...settings.dns, ...(settings.dhcp4 ? [LEASE.dns] : [])] };
}

const IFACE = "ens33";
const DEFAULTS: Pick<NetState, "iface" | "mac" | "boots" | "tries" | "applies"> = { iface: IFACE, mac: "00:0c:29:12:34:56", boots: 0, tries: 0, applies: 0 };

export function netOf(state: MachineState): NetState {
  if (!state.net) {
    const read = readNetplan(state, IFACE);
    state.net = { ...DEFAULTS, ...fromSettings(read.ok ? read.settings : { dhcp4: true, addresses: [], routes: [], dns: [] }) };
  }
  return state.net;
}

/** A reboot: addresses and routes added by hand are gone; the saved configuration is applied again. */
export function rebootNet(state: MachineState) {
  if (!state.net) return;
  const read = readNetplan(state, IFACE);
  const live = read.ok ? fromSettings(read.settings) : { addrs: [], routes: [], dns: [] };
  state.net = { ...state.net, ...live, boots: state.net.boots + 1 };
}

// ---- ip --------------------------------------------------------------------------------------------

const prefixOf = (cidr: string) => Number(cidr.split("/")[1]);
const ipOf = (cidr: string) => cidr.split("/")[0];
const rtnl = (what: string): Result => fail(`RTNETLINK answers: ${what}\n`, 2);

function connected(net: NetState): { dst: string; text: string; dynamic: boolean }[] {
  return net.addrs.map((a) => ({ dst: `${toIp(network(a.cidr))}/${prefixOf(a.cidr)}`, dynamic: !!a.dynamic, text: `${toIp(network(a.cidr))}/${prefixOf(a.cidr)} dev ${net.iface} proto kernel scope link src ${ipOf(a.cidr)}${a.dynamic ? " metric 100" : ""} ` }));
}

function routeLines(net: NetState): string[] {
  const rows: { key: [number, number]; text: string }[] = [];
  for (const route of net.routes) {
    const metric = route.proto === "dhcp" ? " metric 100" : "";
    const src = route.proto === "dhcp" ? ` src ${ipOf(net.addrs.find((a) => a.dynamic)?.cidr ?? "")}` : "";
    const text = `${route.dst} ${route.via ? `via ${route.via} ` : ""}dev ${net.iface} proto ${route.proto}${src}${metric} `;
    rows.push({ key: route.dst === "default" ? [-1, 0] : [network(route.dst), -prefixOf(route.dst)], text });
  }
  for (const c of connected(net)) rows.push({ key: [network(c.dst), -prefixOf(c.dst)], text: c.text });
  const lease = net.routes.find((r) => r.proto === "dhcp" && r.via);
  if (lease && net.addrs.some((a) => a.dynamic)) rows.push({ key: [toInt(lease.via!), -32], text: `${lease.via} dev ${net.iface} proto dhcp scope link src ${ipOf(net.addrs.find((a) => a.dynamic)!.cidr)} metric 100 ` });
  return rows.sort((a, b) => a.key[0] - b.key[0] || a.key[1] - b.key[1]).map((r) => r.text);
}

/** The route the kernel picks for a destination: the longest prefix wins. Null when there is none. */
function pick(net: NetState, ip: string): { via?: string; src: string } | null {
  const own = net.addrs.find((a) => inSubnet(ip, a.cidr));
  if (own) return { src: ipOf(own.cidr) };
  let best: { prefix: number; route: NetRoute } | null = null;
  for (const route of net.routes) {
    const prefix = route.dst === "default" ? 0 : prefixOf(route.dst);
    if (route.dst !== "default" && !inSubnet(ip, route.dst)) continue;
    if (!best || prefix > best.prefix) best = { prefix, route };
  }
  if (!best) return null;
  const hop = net.addrs.find((a) => best!.route.via && inSubnet(best!.route.via, a.cidr)) ?? net.addrs[0];
  return { via: best.route.via, src: hop ? ipOf(hop.cidr) : "" };
}

function ipAddress(state: MachineState, net: NetState, words: string[], brief: boolean): Result {
  const verb = words[1];
  if (!verb || ["show", "list", "lst", "sh", "ls", "l"].includes(verb)) {
    const dev = verb && words[2] === "dev" ? words[3] : words[2];
    if (dev && dev !== net.iface && dev !== "lo") return fail(`Device "${dev}" does not exist.\n`, 1);
    const showLo = !dev || dev === "lo";
    const showNic = !dev || dev === net.iface;
    if (brief) {
      const rows: string[] = [];
      if (showLo) rows.push(`${"lo".padEnd(16)} ${"UNKNOWN".padEnd(14)} 127.0.0.1/8 ::1/128 `);
      if (showNic) rows.push(`${net.iface.padEnd(16)} ${"UP".padEnd(14)} ${[...net.addrs.map((a) => a.cidr), "fe80::20c:29ff:fe12:3456/64"].join(" ")} `);
      return ok(rows.join("\n") + "\n");
    }
    const lines: string[] = [];
    if (showLo) lines.push("1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000", "    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00", "    inet 127.0.0.1/8 scope host lo", "       valid_lft forever preferred_lft forever", "    inet6 ::1/128 scope host noprefixroute ", "       valid_lft forever preferred_lft forever");
    if (showNic) {
      lines.push(`2: ${net.iface}: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000`, `    link/ether ${net.mac} brd ff:ff:ff:ff:ff:ff`);
      for (const a of net.addrs) lines.push(a.dynamic ? `    inet ${a.cidr} metric 100 brd ${broadcast(a.cidr)} scope global dynamic ${net.iface}` : `    inet ${a.cidr} brd ${broadcast(a.cidr)} scope global ${net.iface}`, a.dynamic ? "       valid_lft 86212sec preferred_lft 86212sec" : "       valid_lft forever preferred_lft forever");
      lines.push("    inet6 fe80::20c:29ff:fe12:3456/64 scope link ", "       valid_lft forever preferred_lft forever");
    }
    return ok(lines.join("\n") + "\n");
  }
  if (verb !== "add" && verb !== "del" && verb !== "delete") return fail(`Command "${verb}" is unknown, try "ip address help".\n`, 255);
  const cidr = words[2];
  if (!cidr) return fail("Usage: ip address {add|change|replace} IFADDR dev IFNAME\n", 255);
  if (!validCidr(cidr) && !isIp(cidr)) return fail(`Error: any valid prefix is expected rather than "${cidr}".\n`, 1);
  const devAt = words.indexOf("dev");
  const dev = devAt >= 0 ? words[devAt + 1] : undefined;
  if (!dev) return fail('Not enough information: "dev" argument is required.\n', 1);
  if (dev !== net.iface) return fail(`Cannot find device "${dev}"\n`, 1);
  if (!isRoot(state)) return rtnl("Operation not permitted");
  const full = cidr.includes("/") ? cidr : `${cidr}/32`;
  if (verb === "add") {
    if (net.addrs.some((a) => a.cidr === full)) return rtnl("File exists");
    net.addrs.push({ cidr: full });
    return ok();
  }
  if (!net.addrs.some((a) => a.cidr === full)) return rtnl("Cannot assign requested address");
  net.addrs = net.addrs.filter((a) => a.cidr !== full);
  net.routes = net.routes.filter((r) => !r.via || net.addrs.some((a) => inSubnet(r.via!, a.cidr)));
  return ok();
}

function ipRoute(state: MachineState, net: NetState, words: string[]): Result {
  const verb = words[1];
  if (!verb || ["show", "list", "ls", "l"].includes(verb)) return ok(routeLines(net).join("\n") + (net.routes.length || net.addrs.length ? "\n" : ""));
  if (verb === "get") {
    const target = words[2];
    if (!target || !isIp(target)) return fail(`Error: inet address is expected rather than "${target ?? ""}".\n`, 1);
    const found = pick(net, target);
    if (!found) return rtnl("Network is unreachable");
    return ok(`${target} ${found.via ? `via ${found.via} ` : ""}dev ${net.iface} src ${found.src} uid ${state.user === "root" ? 0 : 1000} \n    cache \n`);
  }
  if (verb !== "add" && verb !== "del" && verb !== "delete") return fail(`Command "${verb}" is unknown, try "ip route help".\n`, 255);
  const dst = words[2] === "0.0.0.0/0" ? "default" : words[2];
  if (!dst || (dst !== "default" && !validCidr(dst) && !isIp(dst))) return fail(`Error: inet prefix is expected rather than "${dst ?? ""}".\n`, 1);
  const viaAt = words.indexOf("via");
  const via = viaAt >= 0 ? words[viaAt + 1] : undefined;
  if (via && !isIp(via)) return fail(`Error: inet address is expected rather than "${via}".\n`, 1);
  if (!isRoot(state)) return rtnl("Operation not permitted");
  const key = dst === "default" || dst.includes("/") ? dst : `${dst}/32`;
  if (verb === "add") {
    if (via && !net.addrs.some((a) => inSubnet(via, a.cidr))) return rtnl("Nexthop has invalid gateway");
    if (net.routes.some((r) => r.dst === key)) return rtnl("File exists");
    net.routes.push({ dst: key, via, proto: "boot" });
    return ok();
  }
  if (!net.routes.some((r) => r.dst === key)) return rtnl("No such process");
  net.routes = net.routes.filter((r) => r.dst !== key);
  return ok();
}

function runIp(state: MachineState, args: string[]): Result {
  const net = netOf(state);
  const brief = args.some((a) => ["-br", "-brief", "--brief", "-b"].includes(a));
  const words = args.filter((a) => !a.startsWith("-"));
  const object = words[0];
  if (!object) return fail("Usage: ip [ OPTIONS ] OBJECT { COMMAND | help }\n", 255);
  if (["a", "addr", "address"].includes(object)) return ipAddress(state, net, words, brief);
  if (["r", "ro", "route"].includes(object)) return ipRoute(state, net, words);
  if (["l", "link"].includes(object)) {
    if (words[1] && !["show", "list", "ls", "sh"].includes(words[1])) return fail(`Command "${words[1]}" is unknown, try "ip link help".\n`, 255);
    if (brief) return ok(`${"lo".padEnd(16)} ${"UNKNOWN".padEnd(14)} 00:00:00:00:00:00 <LOOPBACK,UP,LOWER_UP> \n${net.iface.padEnd(16)} ${"UP".padEnd(14)} ${net.mac} <BROADCAST,MULTICAST,UP,LOWER_UP> \n`);
    return ok(["1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN mode DEFAULT group default qlen 1000", "    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00", `2: ${net.iface}: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP mode DEFAULT group default qlen 1000`, `    link/ether ${net.mac} brd ff:ff:ff:ff:ff:ff`, ""].join("\n"));
  }
  if (["n", "neigh", "neighbor", "neighbour"].includes(object)) {
    const rows = net.addrs.length ? [`192.168.10.1 dev ${net.iface} lladdr 00:50:56:c0:00:08 REACHABLE `, `192.168.10.2 dev ${net.iface} lladdr 00:50:56:c0:00:09 STALE `] : [];
    return ok(rows.map((r) => r + "\n").join(""));
  }
  return fail(`Object "${object}" is unknown, try "ip help".\n`, 1);
}

// ---- ping ----------------------------------------------------------------------------------------

/** Whether an address answers, given the live routes. "unreachable" is the answer for a host on the local network that does not reply to ARP. */
function reply(net: NetState, ip: string): "ok" | "no-route" | "unreachable" | "silent" {
  if (net.addrs.some((a) => ipOf(a.cidr) === ip) || ip.startsWith("127.")) return "ok";
  const found = pick(net, ip);
  if (!found) return "no-route";
  if (!found.via) return NEIGHBOURS.has(ip) ? "ok" : "unreachable";
  if (!NEIGHBOURS.has(found.via) || found.via !== GATEWAY) return "silent";
  const [a, b] = ip.split(".").map(Number);
  const private_ = a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  return private_ ? "silent" : "ok";
}

function runPing(net: NetState, args: string[]): Result {
  const { values, operands } = parse(args, "csWwMiIs");
  const host = operands[0];
  if (!host) return fail("ping: usage error: Destination address required\n", 2);
  const countText = values.c;
  const count = countText === undefined ? 4 : Number(countText);
  if (!Number.isInteger(count) || count < 1) return fail(`ping: invalid argument: '${countText}'\n`, 2);
  let ip = host;
  if (!isIp(host)) {
    const answer = NAMES[host];
    const server = net.dns.find((d) => reply(net, d) === "ok");
    if (!answer || !server || server !== "192.168.10.2") return fail(`ping: ${host}: Temporary failure in name resolution\n`, 2);
    ip = answer;
  }
  const verdict = reply(net, ip);
  if (verdict === "no-route") return fail("ping: connect: Network is unreachable\n", 2);
  const n = Math.min(count, 5);
  const label = isIp(host) ? `${ip} (${ip})` : `${host} (${ip})`;
  const head = `PING ${label} 56(84) bytes of data.`;
  const src = pick(net, ip)?.src ?? "";
  const tail = (received: number, extra: string) => [``, `--- ${host} ping statistics ---`, `${n} packets transmitted, ${received} received, ${extra}${Math.round(100 - (received / n) * 100)}% packet loss, time ${(n - 1) * 1001 + 1}ms`];
  if (verdict === "ok") {
    const lines = [head];
    for (let i = 1; i <= n; i += 1) lines.push(`64 bytes from ${isIp(host) ? ip : `${host} (${ip})`}: icmp_seq=${i} ttl=${NEIGHBOURS.has(ip) ? 64 : 57} time=${NEIGHBOURS.has(ip) ? "0.4" : "11."}${i}${NEIGHBOURS.has(ip) ? "2" : "3"} ms`);
    lines.push(...tail(n, ""), "rtt min/avg/max/mdev = 0.388/0.412/0.436/0.024 ms");
    return ok(lines.join("\n") + "\n");
  }
  if (verdict === "unreachable") {
    const lines = [head];
    for (let i = 1; i <= n; i += 1) lines.push(`From ${src} icmp_seq=${i} Destination Host Unreachable`);
    lines.push(...tail(0, `+${n} errors, `), `pipe ${n}`);
    return { out: lines.join("\n") + "\n", err: "", code: 1 };
  }
  return { out: [head, ...tail(0, "")].join("\n") + "\n", err: "", code: 1 };
}

// ---- netplan and resolvectl ------------------------------------------------------------------------

function runNetplan(state: MachineState, args: string[]): Result {
  const sub = args.find((a) => !a.startsWith("-"));
  if (!sub) return fail("usage: netplan  [-h] [--debug] ...\n\nTry 'netplan --help' for more information.\n", 1);
  if (!["generate", "apply", "try"].includes(sub)) return fail(`usage: netplan  [-h] [--debug] ...\nnetplan: error: argument : invalid choice: '${sub}'\n`, 2);
  if (!isRoot(state)) return fail(`netplan: error: ${sub} must be run as root (use sudo)\n`, 1);
  const net = netOf(state);
  const read = readNetplan(state, net.iface);
  const warnings = read.warnings.map((w) => (w.startsWith("`gateway4`") ? `** (generate:1842): WARNING **: ${w}` : w));
  const err = warnings.length ? warnings.join("\n") + "\n" : "";
  if (!read.ok) return { out: "", err: `${err}${read.error}\n`, code: 1 };
  if (sub === "generate") return { out: "", err, code: 0 };
  const live = fromSettings(read.settings);
  Object.assign(net, live);
  if (sub === "try") {
    net.tries += 1;
    return { out: "Do you want to keep these settings?\n\n\nPress ENTER before the timeout to accept the new configuration\n\n\nChanges will revert in 120 seconds\nConfiguration accepted.\n", err, code: 0 };
  }
  net.applies += 1;
  return { out: "", err, code: 0 };
}

function runResolvectl(state: MachineState, args: string[]): Result {
  const net = netOf(state);
  const { operands } = parse(args);
  if (operands[0] !== "status") return fail(`Unknown command verb ${operands[0] ?? ""}.\n`, 1);
  const link = operands[1];
  if (link && link !== net.iface) return fail(`Failed to resolve interface "${link}": No such device\n`, 1);
  const lines = [`Link 2 (${net.iface})`, "    Current Scopes: DNS", "         Protocols: +DefaultRoute -LLMNR -mDNS -DNSOverTLS DNSSEC=no/unsupported"];
  if (net.dns.length) lines.push(`Current DNS Server: ${net.dns[0]}`, `       DNS Servers: ${net.dns.join(" ")}`);
  return ok(lines.join("\n") + "\n");
}

export function runNetCommand(state: MachineState, name: string, args: string[]): Result | null {
  switch (name) {
    case "ip":
      return runIp(state, args);
    case "ping": {
      const bad = badFlag("ping", parse(args, "csWwMiIs").flags, ["c", "s", "W", "w", "M", "i", "I", "n", "q", "4"]);
      return bad ?? runPing(netOf(state), args);
    }
    case "netplan":
      return runNetplan(state, args);
    case "resolvectl":
      return runResolvectl(state, args);
    default:
      return null;
  }
}

/** Whether /etc/netplan holds a file the learner could edit. Used by project checks. */
export const netplanFiles = (state: MachineState) => Object.keys(state.nodes).filter((p) => /^\/etc\/netplan\/[^/]+\.yaml$/.test(p) && lookup(state, p));
