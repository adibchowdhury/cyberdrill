import { formatIp, networkOf, parseIp, prefixOf } from "../addressing";
import { fullPortName, isHost, isL3, portsOf, shortPort } from "./catalog";
import { channelName, defaultSpeed, groupsOf, logLinesLag, methodOf, METHODS, selectMember, showLacpNeighbor, showLoadBalance, showPortChannel, showSummary, usesIp } from "./lag";
import { advertFor, formatIp6, isLinkLocal6, ifaceAddresses6, linkLocalOf, parseIp6, parsePrefix6, ping6, send6, sameNet6, networkOf6, slaacAddresses, ZONE } from "./ipv6";
import type { Ping6Result } from "./ipv6";
import { showBgpNeighbour, showBgpPrefix, showBgpSummary, showBgpTable, showPrefixLists, showRouteMaps } from "./bgp";
import { showEigrpNeighbours, showEigrpTopology } from "./eigrp";
import { authInterfaceLines, showOspfAreas, showOspfDatabase } from "./ospfarea";
import { dynamicRoutes, dynConfigLines, showOspfInterface, showOspfInterfaceBrief, showOspfNeighbour, showProtocols, showRipDatabase, routeLines, routerId, validWildcard } from "./dynroute";
import { runAppCommand } from "./apps";
import { eigrpMetricFromValues } from "./redist";
import { globalSecurityLines, normaliseMac, portSecurityLines, refreshSecurity, releaseLease, renewLease, secOf, securityLogLines, showArpAcl, showArpInspection, showMacAddressTable, showPortSecurity, showPortSecurityAddress, showPortSecurityInterface, showSnooping, showSnoopingBinding, showStormControl, windowsMac } from "./security";
import { addressed, linkUp, nativeOf, operatingMode, pingResult, probe, send } from "./sim";
import { ALL_VLANS, formatVlanList, parseVlanList } from "./vlanlist";
import { DEFAULT_PRIORITY, inStorm, isErrDisabled, logLines, macOf, showInconsistentPorts, showSpanningTree, showSpanningTreeSummary, showSpanningTreeVlan, stpAnalysis, vlansOf } from "./stp";
import { WELL_KNOWN, formatRule, parseRule } from "./firewall";
import { addVrfRoute, defineVrf, hasVrf, installedGlobalRoutes, removeVrf, removeVrfRoute, showIpRouteVrf, showIpVrfInterfaces, showVrf, vrfConfigLines, vrfRouteLines, vrfsOf } from "./vrf";
import type { Outcome, PingResult } from "./sim";
import type { BDevice, BgpNeighbour, OspfArea, Redistribute, BuilderState, CommandResult, Iface, PrefixEntry, ProbeResult, RouteMapEntry } from "./types";

function replaceDevice(state: BuilderState, device: BDevice): BuilderState {
  return { ...state, devices: state.devices.map((item) => (item.id === device.id ? device : item)) };
}

function record(state: BuilderState, from: string, to: string, ok: boolean): BuilderState {
  return { ...state, tests: [...state.tests.filter((item) => !(item.from === from && item.to === to)), { from, to, ok }].slice(-60) };
}

function recordProbe(state: BuilderState, from: string, to: string, proto: "tcp" | "udp", port: number, result: ProbeResult): BuilderState {
  const probes = (state.portTests ?? []).filter((item) => !(item.from === from && item.to === to && item.proto === proto && item.port === port));
  return { ...state, portTests: [...probes, { from, to, proto, port, result }].slice(-60) };
}

/** Windows `Test-NetConnection <address> -Port <n>`: a TCP connection attempt. */
function testNetConnection(state: BuilderState, device: BDevice, tokens: string[]): CommandResult {
  const usage = "Test-NetConnection : Cannot validate argument. Usage: Test-NetConnection <ip address> -Port <number>\n";
  let target: string | undefined;
  let portText: string | undefined;
  for (let index = 1; index < tokens.length; index += 1) {
    const word = tokens[index].toLowerCase();
    if (word === "-port" || word === "-commontcpport") portText = tokens[(index += 1)];
    else if (word === "-computername") target = tokens[(index += 1)];
    else if (!target && !word.startsWith("-")) target = tokens[index];
    else return { state, output: usage, code: 1 };
  }
  const dst = target ? parseIp(target) : null;
  if (!target || dst === null) return { state, output: target ? `WARNING: Name resolution of ${target} failed\n` : usage, code: 1 };
  if (!portText) {
    const result = pingResult(state, device.id, dst);
    const lines = ["", `ComputerName           : ${target}`, `RemoteAddress          : ${target}`, "InterfaceAlias         : Ethernet0", `SourceAddress          : ${result.srcIp}`, `PingSucceeded          : ${result.ok ? "True" : "False"}`, `PingReplyDetails (RTT) : ${result.ok ? "1" : "0"} ms`, ""];
    return { state: record(state, device.id, target, result.ok), output: result.ok ? lines.join("\n") : `WARNING: Ping to ${target} failed with status: TimedOut\n${lines.join("\n")}`, code: 0 };
  }
  const port = /^\d{1,5}$/.test(portText) ? Number(portText) : 0;
  if (port < 1 || port > 65535) return { state, output: usage, code: 1 };
  const nic = device.ifaces.Ethernet0;
  const outcome = probe(state, device.id, dst, "tcp", port);
  const next = recordProbe(state, device.id, target, "tcp", port, outcome.result);
  const open = outcome.result === "open";
  const source = outcome.srcIp || (nic && parseIp(nic.ip) !== null ? nic.ip : "");
  const lines = ["", `ComputerName     : ${target}`, `RemoteAddress    : ${target}`, `RemotePort       : ${port}`, "InterfaceAlias   : Ethernet0", `SourceAddress    : ${source}`];
  if (open) return { state: next, output: `${lines.join("\n")}\nTcpTestSucceeded : True\n\n`, code: 0 };
  const ping = pingResult(state, device.id, dst);
  const warnings = [`WARNING: TCP connect to (${target} : ${port}) failed`, ...(ping.ok ? [] : [`WARNING: Ping to ${target} failed with status: TimedOut`])];
  const detail = ["", `ComputerName           : ${target}`, `RemoteAddress          : ${target}`, `RemotePort             : ${port}`, "InterfaceAlias         : Ethernet0", `SourceAddress          : ${source}`, `PingSucceeded          : ${ping.ok ? "True" : "False"}`, `PingReplyDetails (RTT) : ${ping.ok ? "1" : "0"} ms`, "TcpTestSucceeded       : False", ""];
  return { state: next, output: `${warnings.join("\n")}\n${detail.join("\n")}\n`, code: 1 };
}

/** Microsoft's `portqry -n <address> -p tcp|udp -e <port>`, which tells a closed port from one a firewall filters. */
function portQuery(state: BuilderState, device: BDevice, tokens: string[]): CommandResult {
  const usage = "Usage: portqry -n <ip address> -p tcp|udp -e <port>\n";
  let target: string | undefined;
  let proto: string | undefined;
  let portText: string | undefined;
  for (let index = 1; index < tokens.length; index += 2) {
    const flag = tokens[index].toLowerCase();
    const value = tokens[index + 1];
    if (!value) return { state, output: usage, code: 1 };
    if (flag === "-n") target = value;
    else if (flag === "-p") proto = value.toLowerCase();
    else if (flag === "-e") portText = value;
    else return { state, output: usage, code: 1 };
  }
  const dst = target ? parseIp(target) : null;
  const port = portText && /^\d{1,5}$/.test(portText) ? Number(portText) : 0;
  if (!target || !portText || (proto !== "tcp" && proto !== "udp") || port < 1 || port > 65535) return { state, output: usage, code: 1 };
  if (dst === null) return { state, output: `Failed to resolve ${target}. Use an IP address in this lab.\n`, code: 1 };
  const outcome = probe(state, device.id, dst, proto, port);
  const service = WELL_KNOWN[`${proto}/${port}`] ?? "unknown";
  const word = outcome.result === "open" ? "LISTENING" : outcome.result === "closed" ? "NOT LISTENING" : "FILTERED";
  const verdict = outcome.result === "silent" && proto === "udp" ? "LISTENING or FILTERED" : word;
  const output = `\nQuerying target system called:\n\n ${target}\n\nAttempting to resolve IP address to a name...\n\nIP address resolved to ${target}\n\nquerying...\n\n${proto.toUpperCase()} port ${port} (${service} service): ${verdict}\n`;
  return { state: recordProbe(state, device.id, target, proto, port, outcome.result), output, code: outcome.result === "open" ? 0 : 1 };
}

// ---------------------------------------------------------------- prompts

export function prompt(device: BDevice) {
  if (isHost(device.kind)) return "C:\\>";
  const { mode } = device.session;
  switch (mode) {
    case "user":
      return `${device.name}>`;
    case "privileged":
      return `${device.name}#`;
    case "config":
      return `${device.name}(config)#`;
    case "config-if":
      return `${device.name}(config-if${device.session.iface?.includes(",") ? "-range" : ""})#`;
    case "config-arp-nac":
      return `${device.name}(config-arp-nac)#`;
    case "config-router":
      return `${device.name}(config-router)#`;
    case "config-route-map":
      return `${device.name}(config-route-map)#`;
    case "config-vrf":
      return `${device.name}(config-vrf)#`;
    default:
      return `${device.name}(config-vlan)#`;
  }
}

export function banner(device: BDevice) {
  if (isHost(device.kind)) return `Microsoft Windows [Version 10.0.26100]\nThis is a HackLynx simulation of a command prompt on ${device.name}, not a real computer.`;
  if (device.unmanaged) return `${device.name} is an unmanaged switch: no command line. It is a HackLynx simulation.`;
  return `${device.name} console. This is a HackLynx simulation of a ${device.kind} command line, not a real device.\nNo password is set in this lab.`;
}

// ---------------------------------------------------------------- hosts (Windows command prompt)

const HOST_TTL = 128;

function ipconfig(state: BuilderState, device: BDevice, all: boolean) {
  const nic = device.ifaces.Ethernet0;
  const up = linkUp(state, { device: device.id, port: "Ethernet0" });
  const lines = ["", "Windows IP Configuration", "", ""];
  if (all) lines.push(`   Host Name . . . . . . . . . . . . : ${device.name}`, "");
  const physical = all ? [`   Physical Address. . . . . . . . . : ${windowsMac(macOf(state, device))}`, `   DHCP Enabled. . . . . . . . . . . : ${device.dhcpClient ? "Yes" : "No"}`] : [];
  lines.push("Ethernet adapter Ethernet0:", "");
  if (up) lines.push(...physical);
  if (!up) lines.push("   Media State . . . . . . . . . . . : Media disconnected", "   Connection-specific DNS Suffix  . :");
  else if (!nic || !parseIp(nic.ip)) lines.push("   Connection-specific DNS Suffix  . :", "   Autoconfiguration IPv4 Address. . : 169.254.113.9", "   Subnet Mask . . . . . . . . . . . : 255.255.0.0", "   Default Gateway . . . . . . . . . :");
  else lines.push("   Connection-specific DNS Suffix  . :", `   IPv4 Address. . . . . . . . . . . : ${nic.ip}`, `   Subnet Mask . . . . . . . . . . . : ${nic.mask}`, `   Default Gateway . . . . . . . . . : ${device.gateway}`);
  if (up) {
    const v6 = slaacAddresses(state, device);
    const at = lines.findIndex((line) => line.startsWith("   Connection-specific DNS Suffix"));
    const extra = [...v6.map((ip) => `   IPv6 Address. . . . . . . . . . . : ${formatIp6(ip)}`), `   Link-local IPv6 Address . . . . . : ${formatIp6(linkLocalOf(device, "Ethernet0"))}%${ZONE}`];
    lines.splice(at + 1, 0, ...extra);
    const advert = advertFor(state, device);
    const gateway = lines.findIndex((line) => line.startsWith("   Default Gateway"));
    if (advert && gateway >= 0) {
      const v4 = lines[gateway].split(" : ")[1]?.trim() ?? "";
      lines.splice(gateway, 1, `   Default Gateway . . . . . . . . . : ${formatIp6(linkLocalOf(advert.router, advert.port))}%${ZONE}`, ...(v4 ? [`${" ".repeat(37)}${v4}`] : []));
    }
  }
  return `${lines.join("\n")}\n`;
}

const failureLine = (outcome: Outcome | null, source: string): string | null => {
  if (!outcome) return null;
  switch (outcome.kind) {
    case "no-link":
      return "PING: transmit failed. General failure.";
    case "host-unreachable":
      return `Reply from ${outcome.atIp || source}: Destination host unreachable.`;
    case "no-route":
      return `Reply from ${outcome.atIp || source}: Destination net unreachable.`;
    case "ttl-expired":
      return `Reply from ${outcome.atIp}: TTL expired in transit.`;
    default:
      return "Request timed out.";
  }
};

/** Windows `ping`: four echoes of 32 bytes. */
function hostPing(state: BuilderState, result: PingResult, target: string) {
  const lines = ["", `Pinging ${target} with 32 bytes of data:`];
  const times: number[] = [];
  const routersBack = result.back && result.back.kind === "reply" ? Math.max(0, result.back.hops.length - 1) : 0;
  const destination = result.forward.kind === "reply" ? state.devices.find((item) => item.id === (result.forward as { destination: string }).destination) : undefined;
  // Windows hosts answer with TTL 128 and routers with 255; each router on the way back takes one off.
  const answerTtl = (destination && (isL3(destination.kind) || destination.kind === "switch") ? 255 : HOST_TTL) - routersBack;
  const failure = result.forward.kind === "reply" ? "Request timed out." : failureLine(result.forward, result.srcIp)!;
  for (let i = 0; i < 4; i += 1) {
    if (result.ok) {
      const time = 1 + routersBack * 2 + (i % 2);
      times.push(time);
      lines.push(`Reply from ${target}: bytes=32 time=${time}ms TTL=${answerTtl}`);
    } else lines.push(failure);
  }
  const got = times.length;
  lines.push("", `Ping statistics for ${target}:`, `    Packets: Sent = 4, Received = ${got}, Lost = ${4 - got} (${Math.round(((4 - got) / 4) * 100)}% loss),`);
  if (got) lines.push("Approximate round trip times in milli-seconds:", `    Minimum = ${Math.min(...times)}ms, Maximum = ${Math.max(...times)}ms, Average = ${Math.round(times.reduce((x, y) => x + y, 0) / got)}ms`);
  return `${lines.join("\n")}\n`;
}

/** Windows `tracert`: one line per router, then the destination. */
function hostTrace(state: BuilderState, device: BDevice, target: string, dst: number) {
  const outcome = send(state, device.id, dst);
  const lines = ["", `Tracing route to ${target} over a maximum of 30 hops`, ""];
  const ms = (n: number) => `${Math.max(1, n)} ms`;
  const hopLine = (index: number, ip: string) => `${String(index).padStart(3)}    ${ms(index)}    ${ms(index)}    ${ms(index)}  ${ip}`;
  let index = 0;
  for (const hop of outcome.kind === "no-link" ? [] : outcome.hops) {
    index += 1;
    lines.push(hopLine(index, hop.ip));
  }
  if (outcome.kind === "no-link") lines.push("Unable to contact IP driver. Error code 2.");
  else if (outcome.kind === "no-route") lines.push(`${String(index + 1).padStart(3)}  ${outcome.atIp}  reports: Destination net unreachable.`);
  else if (outcome.kind === "host-unreachable") lines.push(`${String(index + 1).padStart(3)}  ${outcome.atIp}  reports: Destination host unreachable.`);
  else if (outcome.kind !== "reply") for (let i = 1; i <= 3; i += 1) lines.push(`${String(index + i).padStart(3)}     *        *        *     Request timed out.`);
  if (outcome.kind === "reply") lines.push("", "Trace complete.");
  return `${lines.join("\n")}\n`;
}

const failureLine6 = (outcome: Outcome): string => {
  switch (outcome.kind) {
    case "no-link":
      return "PING: transmit failed. General failure.";
    case "host-unreachable":
      return `Reply from ${outcome.atIp}: Destination host unreachable.`;
    case "no-route":
      return `Reply from ${outcome.atIp}: Destination unreachable.`;
    default:
      return "Request timed out.";
  }
};

/** Windows `ping` and `tracert` for an IPv6 target. A link-local target needs its zone, as `fe80::1%12`. */
function hostV6(state: BuilderState, device: BDevice, word: string, target: string): CommandResult {
  const dst = parseIp6(target)!;
  const shown = target.split("%")[0];
  if (isLinkLocal6(dst) && !target.includes("%")) {
    return { state: record(state, device.id, shown, false), output: `${word === "ping" ? `\nPinging ${target} with 32 bytes of data:\nPING: transmit failed. General failure.\n` : `\nTracing route to ${target} over a maximum of 30 hops\n\nUnable to contact IP driver. Error code 2.\n`}`, code: 1 };
  }
  const result: Ping6Result = ping6(state, device.id, dst);
  const next = record(state, device.id, shown, result.ok);
  if (word === "ping") {
    const lines = ["", `Pinging ${shown} with 32 bytes of data:`];
    const crossed = result.forward.kind === "reply" ? result.forward.hops.length : 0;
    const failure = result.forward.kind === "reply" ? "Request timed out." : failureLine6(result.forward);
    const times: number[] = [];
    for (let i = 0; i < 4; i += 1) {
      if (result.ok) {
        times.push(1 + crossed * 2 + (i % 2));
        lines.push(`Reply from ${shown}: time=${times[i]}ms`);
      } else lines.push(failure);
    }
    lines.push("", `Ping statistics for ${shown}:`, `    Packets: Sent = 4, Received = ${times.length}, Lost = ${4 - times.length} (${times.length ? 0 : 100}% loss),`);
    if (times.length) lines.push("Approximate round trip times in milli-seconds:", `    Minimum = ${Math.min(...times)}ms, Maximum = ${Math.max(...times)}ms, Average = ${Math.round(times.reduce((x, y) => x + y, 0) / times.length)}ms`);
    return { state: next, output: `${lines.join("\n")}\n`, code: result.ok ? 0 : 1 };
  }
  const outcome = send6(state, device.id, dst);
  const lines = ["", `Tracing route to ${shown} over a maximum of 30 hops`, ""];
  const row = (index: number, ip: string) => `${String(index).padStart(3)}    ${index} ms    ${index} ms    ${index} ms  ${ip}`;
  if (outcome.kind === "no-link") lines.push("Unable to contact IP driver. Error code 2.");
  else {
    outcome.hops.forEach((hop, index) => lines.push(row(index + 1, hop.ip)));
    const index = outcome.hops.length;
    if (outcome.kind === "reply") lines.push(row(index + 1, shown), "", "Trace complete.");
    else if (outcome.kind === "no-route" || outcome.kind === "host-unreachable") lines.push(`${String(index + 1).padStart(3)}  ${outcome.atIp}  reports: Destination unreachable.`);
    else for (let i = 1; i <= 3; i += 1) lines.push(`${String(index + i).padStart(3)}     *        *        *     Request timed out.`);
  }
  return { state: next, output: `${lines.join("\n")}\n`, code: 0 };
}

export function runHost(state: BuilderState, device: BDevice, line: string): CommandResult {
  const tokens = line.trim().split(/\s+/);
  const word = tokens[0].toLowerCase();
  if (!line.trim()) return { state, output: "", code: 0 };
  if (word === "cls") return { state, output: "\u001bc", code: 0 };
  if (word === "hostname") return { state, output: `${device.name}\n`, code: 0 };
  if (word === "ipconfig") {
    const flag = (tokens[1] ?? "").toLowerCase();
    if (flag === "/renew" || flag === "/release") {
      const result = flag === "/renew" ? renewLease(state, device) : releaseLease(state, device);
      return { ...result, state: result.state };
    }
    if (flag && flag !== "/all") return { state, output: `\nError: unrecognized or incomplete command line.\n`, code: 1 };
    return { state, output: ipconfig(state, device, flag === "/all"), code: 0 };
  }
  if (word === "ping" || word === "tracert") {
    if (tokens[1] === "-6") tokens.splice(1, 1);
    const target = tokens[1];
    if (target && tokens.length === 2 && parseIp6(target) !== null && parseIp(target) === null) return hostV6(state, device, word, target);
    if (!target || tokens.length > 2) return { state, output: word === "ping" ? "\nUsage: ping target_name\n" : "\nUsage: tracert target_name\n", code: 1 };
    const dst = parseIp(target);
    if (dst === null) return { state, output: word === "ping" ? `Ping request could not find host ${target}. Please check the name and try again.\n` : `Unable to resolve target system name ${target}.\n`, code: 1 };
    if (word === "ping") {
      const result = pingResult(state, device.id, dst);
      return { state: record(state, device.id, target, result.ok), output: hostPing(state, result, target), code: result.ok ? 0 : 1 };
    }
    const result = pingResult(state, device.id, dst);
    return { state: record(state, device.id, target, result.ok), output: hostTrace(state, device, target, dst), code: 0 };
  }
  // Projects with firewall rules or listening ports use the port-test commands that follow the rule lists.
  const portModel = state.devices.some((item) => item.rules || item.services);
  if (portModel && (word === "test-netconnection" || word === "tnc")) return testNetConnection(state, device, tokens);
  if (word === "portqry") return portQuery(state, device, tokens);
  const app = runAppCommand(state, device, line);
  if (app) return app;
  if (word === "test-netconnection" || word === "tnc") return testNetConnection(state, device, tokens);
  return { state, output: `'${tokens[0]}' is not recognized as an internal or external command,\noperable program or batch file.\n`, code: 1 };
}

// ---------------------------------------------------------------- routers, firewalls and switches (IOS style)

type Mode = BDevice["session"]["mode"];
type Run = (state: BuilderState, device: BDevice, args: string[]) => CommandResult;
type Pattern = { words: string[]; modes: Mode[]; kinds?: ("l3" | "switch")[]; run: Run };

const SHOW: Mode[] = ["user", "privileged"];

const PLACEHOLDERS: Record<string, (token: string) => string | null> = {
  "<ip>": (token) => (parseIp(token) !== null ? token : null),
  "<wild>": (token) => (validWildcard(token) ? token : null),
  "<mask>": (token) => (prefixOf(token) !== null || token === "0.0.0.0" ? token : null),
  "<v6>": (token) => (parseIp6(token) !== null && parseIp(token) === null && !token.includes("%") ? token : null),
  "<v6p>": (token) => (parsePrefix6(token) !== null ? token : null),
  "<vlans>": (token) => (parseVlanList(token) !== null ? token : null),
  "<dist>": (token) => (/^\d{1,3}$/.test(token) && Number(token) >= 1 && Number(token) <= 255 ? token : null),
  "<n>": (token) => (/^\d{1,4}$/.test(token) ? token : null),
  "<big>": (token) => (/^\d{1,7}$/.test(token) ? token : null),
  "<vlist>": (token) => (/^\d{1,4}([,-]\d{1,4})*$/.test(token) ? token : null),
  "<mac>": (token) => normaliseMac(token),
  "<dec>": (token) => (/^\d{1,3}(\.\d{1,2})?$/.test(token) && Number(token) <= 100 ? token : null),
  "<word>": (token) => (/^[A-Za-z0-9-]+$/.test(token) ? token : null),
  "<cidr>": (token) => (/^\d{1,3}(\.\d{1,3}){3}\/\d{1,2}$/.test(token) && parseIp(token.split("/")[0]) !== null && Number(token.split("/")[1]) <= 32 ? token : null),
  "<key>": (token) => (token.length >= 1 && token.length <= 80 ? token : null),
  "<name>": (token) => (/^[A-Za-z][A-Za-z0-9_-]{0,31}$/.test(token) ? token : null),
  "<addr>": (token) => (/^[0-9a-fA-F.:]+$/.test(token) ? token : null),
  "<if>": (token) => token,
};

function setSession(device: BDevice, mode: Mode, iface: string | null = null): BDevice {
  return { ...device, session: { mode, iface } };
}

/** `ip route`: the same network, mask and next hop is one route, so typing it again changes its distance. */
function addRoute(state: BuilderState, device: BDevice, network: string, mask: string, next: string, distance: number): CommandResult {
  const route = { network, mask, next, ...(distance === 1 ? {} : { distance }) };
  const others = device.routes.filter((item) => !(item.network === network && item.mask === mask && item.next === next));
  return ok(state, { ...device, routes: [...others, route] });
}

function ok(state: BuilderState, device: BDevice, output = ""): CommandResult {
  return { state: replaceDevice(state, device), output, code: 0 };
}

function setMtu(state: BuilderState, device: BDevice, text: string): CommandResult {
  const value = Number(text);
  if (!Number.isInteger(value) || value < 68 || value > 9216) return fail(state, "% Invalid input detected at '^' marker.\n");
  return ok(state, withIface(device, device.session.iface!, { mtu: value === 1500 ? undefined : value }));
}

function fail(state: BuilderState, output: string): CommandResult {
  return { state, output, code: 1 };
}

function withIface(device: BDevice, ports: string, change: Partial<Iface>): BDevice {
  // An `interface range` session holds several ports, joined with commas.
  if (ports.includes(",")) return ports.split(",").reduce((next, port) => withIface(next, port, change), device);
  const port = ports;
  const current = device.ifaces[port] ?? { ip: "", mask: "", shutdown: isL3(device.kind), mode: "access" as const, vlan: 1 };
  return { ...device, ifaces: { ...device.ifaces, [port]: { ...current, ...change } } };
}

/** Changes the interface settings of every port the session holds, each from its own current settings. */
function mapIfaces(device: BDevice, change: (cfg: Iface) => Partial<Iface>): BDevice {
  return device.session.iface!.split(",").reduce((next, port) => withIface(next, port, change(next.ifaces[port] ?? { ip: "", mask: "", shutdown: false, mode: "access", vlan: 1 })), device);
}

function withSec(device: BDevice, change: Partial<NonNullable<BDevice["sec"]>>): BDevice {
  return { ...device, sec: { ...secOf(device), ...change } };
}

function setCost(device: BDevice, ports: string, vlan: string, value: number): BDevice {
  return ports.split(",").reduce((next, port) => withIface(next, port, { stpCost: { ...(next.ifaces[port]?.stpCost ?? {}), [vlan]: value } }), device);
}

/** An interface name typed by the learner, to a port this device really has. */
function portFor(device: BDevice, text: string): string | null {
  const channel = /^(?:po|port-channel)(\d{1,2})$/i.exec(text.trim());
  if (channel && device.kind === "switch" && Number(channel[1]) >= 1 && Number(channel[1]) <= 8) return channelName(Number(channel[1]));
  const name = fullPortName(text);
  return name && portsOf(device.kind).includes(name) ? name : null;
}

/** A Layer 3 switch's VLAN interfaces, in VLAN order. */
const svis = (device: BDevice) => Object.keys(device.ifaces).filter((port) => /^Vlan\d+$/.test(port)).sort((a, b) => Number(a.slice(4)) - Number(b.slice(4)));

function renderConfig(device: BDevice): string {
  const lines = ["!", `hostname ${device.name}`, "!"];
  lines.push(...vrfConfigLines(device));
  if (device.ipv6Routing) lines.push("ipv6 unicast-routing", "!");
  if (device.ipRouting) lines.push("ip routing", "!");
  if (device.kind === "switch") {
    for (const [id, name] of Object.entries(device.vlans).sort((a, b) => Number(a[0]) - Number(b[0]))) if (id !== "1") lines.push(`vlan ${id}`, ` name ${name}`, "!");
  }
  if (device.kind === "switch") lines.push(...globalSecurityLines(device));
  if (device.kind === "switch") {
    const stp = device.stp;
    if (stp?.mode) lines.push(`spanning-tree mode ${stp.mode}`);
    if (stp?.portfastDefault) lines.push("spanning-tree portfast default");
    if (stp?.bpduguardDefault) lines.push("spanning-tree portfast bpduguard default");
    for (const vlan of stp?.off ?? []) lines.push(`no spanning-tree vlan ${vlan}`);
    for (const [vlan, priority] of Object.entries(stp?.priority ?? {}).sort((a, b) => Number(a[0]) - Number(b[0]))) lines.push(`spanning-tree vlan ${vlan} priority ${priority}`);
    if (stp?.mode || stp?.portfastDefault || stp?.bpduguardDefault || (stp?.off ?? []).length || Object.keys(stp?.priority ?? {}).length) lines.push("!");
  }
  if (device.lag?.loadBalance) lines.push(`port-channel load-balance ${device.lag.loadBalance}`, "!");
  const channels = Object.keys(device.ifaces).filter((port) => port.startsWith("Port-channel")).sort();
  for (const port of [...channels, ...portsOf(device.kind)]) {
    const cfg = device.ifaces[port];
    lines.push(`interface ${port}`);
    if (cfg?.vrf) lines.push(` vrf forwarding ${cfg.vrf}`);
    if (device.kind === "switch") {
      if (cfg?.mode === "trunk") {
        lines.push(" switchport mode trunk");
        if (cfg.native !== undefined && cfg.native !== 1) lines.push(` switchport trunk native vlan ${cfg.native}`);
        if (cfg.allowed !== undefined) lines.push(` switchport trunk allowed vlan ${cfg.allowed}`);
      } else if (cfg?.mode === "auto" || cfg?.mode === "desirable") {
        if (cfg.vlan !== 1) lines.push(` switchport access vlan ${cfg.vlan}`);
        lines.push(` switchport mode dynamic ${cfg.mode}`);
      } else if (cfg && cfg.vlan !== 1) lines.push(` switchport access vlan ${cfg.vlan}`, " switchport mode access");
      if (cfg?.nonegotiate) lines.push(" switchport nonegotiate");
      if (cfg?.speed !== undefined) lines.push(` speed ${cfg.speed}`);
      if (cfg?.channel) lines.push(` channel-group ${cfg.channel.group} mode ${cfg.channel.mode}`);
      if (cfg?.voiceVlan) lines.push(` switchport voice vlan ${cfg.voiceVlan}`);
      if (cfg?.portfast === true) lines.push(" spanning-tree portfast");
      if (cfg?.portfast === false) lines.push(" no spanning-tree portfast");
      if (cfg?.bpduguard === true) lines.push(" spanning-tree bpduguard enable");
      if (cfg?.bpduguard === false) lines.push(" spanning-tree bpduguard disable");
      if (cfg?.guardRoot) lines.push(" spanning-tree guard root");
      lines.push(...portSecurityLines(cfg));
      for (const [vlan, value] of Object.entries(cfg?.stpCost ?? {})) lines.push(vlan === "*" ? ` spanning-tree cost ${value}` : ` spanning-tree vlan ${vlan} cost ${value}`);
    } else if (cfg && parseIp(cfg.ip) !== null) lines.push(` ip address ${cfg.ip} ${cfg.mask}`);
    else lines.push(" no ip address");
    for (const address of cfg?.ip6 ?? []) lines.push(` ipv6 address ${address}`);
    if (cfg?.raSuppress) lines.push(" ipv6 nd ra suppress all");
    if (cfg?.ospfCost !== undefined) lines.push(` ip ospf cost ${cfg.ospfCost}`);
    if (cfg?.ospfHello !== undefined) lines.push(` ip ospf hello-interval ${cfg.ospfHello}`);
    if (cfg?.ospfDead !== undefined) lines.push(` ip ospf dead-interval ${cfg.ospfDead}`);
    if (cfg?.mtu !== undefined) lines.push(` mtu ${cfg.mtu}`);
    if (cfg?.ospfMtuIgnore) lines.push(" ip ospf mtu-ignore");
    lines.push(...authInterfaceLines(device, port));
    if (cfg?.shutdown) lines.push(" shutdown");
    lines.push("!");
  }
  for (const port of svis(device)) {
    const cfg = device.ifaces[port];
    lines.push(`interface ${port}`, parseIp(cfg.ip) !== null ? ` ip address ${cfg.ip} ${cfg.mask}` : " no ip address");
    if (cfg.shutdown) lines.push(" shutdown");
    lines.push("!");
  }
  for (const route of device.routes) lines.push(`ip route ${route.network} ${route.mask}${route.port ? ` ${route.port}` : ""} ${route.next}${route.distance && route.distance !== 1 ? ` ${route.distance}` : ""}`);
  lines.push(...vrfRouteLines(device));
  lines.push(...dynConfigLines(device));
  for (const rule of device.rules ?? []) lines.push(`access-list POLICY ${formatRule(rule)}`);
  lines.push("end");
  return lines.join("\n");
}

function showIpInterfaceBrief(state: BuilderState, device: BDevice) {
  const rows = ["Interface                  IP-Address      OK? Method Status                Protocol"];
  for (const port of [...svis(device), ...portsOf(device.kind)]) {
    const cfg = device.ifaces[port];
    const ip = cfg && parseIp(cfg.ip) !== null ? cfg.ip : "unassigned";
    const hasLink = linkUp(state, { device: device.id, port });
    const status = cfg?.shutdown ? "administratively down" : hasLink ? "up" : "down";
    const protocol = cfg?.shutdown ? "down" : hasLink ? "up" : "down";
    rows.push(`${port.padEnd(26)} ${ip.padEnd(15)} YES manual ${status.padEnd(21)} ${protocol}`);
  }
  return `${rows.join("\n")}\n`;
}

function showIpRouteProtocol(device: BDevice, state: BuilderState, code: "D" | "O" | "B") {
  const rows = routeLines(state, device).filter((line) => line.startsWith(code));
  return rows.length ? `${rows.join("\n")}\n` : "";
}

function showIpRoute(device: BDevice, state: BuilderState, only: "static" | null = null) {
  // A switch that has not been told to route has no routing table, only a default gateway setting.
  if (device.kind === "switch" && !device.ipRouting) return "Default gateway is not set\n\nHost               Gateway           Last Use    Total Uses  Interface\nICMP redirect cache is empty\n";
  const live = addressed(device).filter((owner) => !owner.vrf && linkUp(state, { device: device.id, port: owner.port }));
  // A static route is installed only while its next hop is on a working connected network. When several routes
  // go to the same network, only those with the lowest administrative distance are installed: a floating route waits.
  const usable = installedGlobalRoutes(state, device);
  const key = (route: BDevice["routes"][number]) => `${route.network}/${prefixOf(route.mask) ?? 0}`;
  const best = new Map<string, number>();
  for (const route of usable) best.set(key(route), Math.min(best.get(key(route)) ?? 255, route.distance ?? 1));
  const installed = usable.filter((route) => (route.distance ?? 1) === best.get(key(route)));
  const gateway = installed.find((route) => route.network === "0.0.0.0" && route.mask === "0.0.0.0");
  const rows = [only ? "" : "Codes: C - connected, S - static, R - RIP, B - BGP, O - OSPF, D - EIGRP", "", `Gateway of last resort is ${gateway ? `${gateway.next} to network 0.0.0.0` : "not set"}`, ""];
  if (!only) for (const owner of live) rows.push(`C    ${formatIp(networkOf(owner.ip, owner.prefix))}/${owner.prefix} is directly connected, ${owner.port}`);
  for (const route of installed) {
    const star = route.network === "0.0.0.0" && route.mask === "0.0.0.0" ? "S*  " : "S   ";
    rows.push(`${star} ${key(route)} [${route.distance ?? 1}/0] via ${route.next}${route.port ? `, ${route.port}` : ""}`);
  }
  // A learned route is hidden by a static route to the same network (administrative distance 1 beats 110 and 120).
  if (!only) {
    const hidden = (line: string) => installed.some((route) => line.includes(` ${key(route)} `));
    for (const line of routeLines(state, device)) if (!hidden(line)) rows.push(line);
  }
  return `${rows.join("\n").replace(/^\n/, "")}\n`;
}

/** `show ip route <address>`: the route the router would use for one destination. */
function showRouteFor(device: BDevice, state: BuilderState, target: string) {
  const table = showIpRoute(device, state).split("\n");
  const ip = parseIp(target)!;
  const best = table
    .map((line) => /^(?:C|S\*?|O(?: E[12])?|R|D(?: EX)?)\s+(\d+\.\d+\.\d+\.\d+)\/(\d+)/.exec(line.trim().length ? line : ""))
    .filter((match): match is RegExpExecArray => !!match && networkOf(ip, Number(match[2])) === networkOf(parseIp(match[1])!, Number(match[2])))
    .sort((x, y) => Number(y[2]) - Number(x[2]))[0];
  if (!best) return "% Network not in table\n";
  const line = table.find((item) => item.includes(`${best[1]}/${best[2]}`))!;
  const tagged = dynamicRoutes(state, device.id).find((route) => route.external && route.tag && formatIp(route.network) === best[1] && route.prefix === Number(best[2]));
  return `Routing entry for ${best[1]}/${best[2]}\n  Known via "${line.startsWith("C") ? "connected" : line.startsWith("S") ? "static" : line.startsWith("O") ? "ospf" : line.startsWith("D") ? "eigrp" : "dynamic"}"\n${line}\n${tagged ? `  Route tag ${tagged.tag}\n` : ""}`;
}

const upper = (ip: bigint) => formatIp6(ip).toUpperCase();

function showIpv6InterfaceBrief(state: BuilderState, device: BDevice) {
  const rows: string[] = [];
  for (const port of portsOf(device.kind)) {
    const cfg = device.ifaces[port];
    const hasLink = linkUp(state, { device: device.id, port });
    const status = cfg?.shutdown ? "administratively down/down" : hasLink ? "up/up" : "down/down";
    rows.push(`${shortPort(port).padEnd(23)}[${status}]`);
    const configured = (cfg?.ip6 ?? []).map(parsePrefix6).filter((item) => item !== null);
    if (!configured.length) rows.push("    unassigned");
    else rows.push(`    ${upper(linkLocalOf(device, port))}`, ...configured.map((item) => `    ${upper(item!.ip)}`));
  }
  return `${rows.join("\n")}\n`;
}

function showIpv6Route(state: BuilderState, device: BDevice) {
  if (!device.ipv6Routing) return "% IPv6 routing not enabled\n";
  const entries: string[] = [];
  for (const port of portsOf(device.kind)) {
    if (!linkUp(state, { device: device.id, port })) continue;
    for (const item of ifaceAddresses6(device, port)) {
      entries.push(`C   ${upper(networkOf6(item.ip, item.length))}/${item.length} [0/0]`, `     via ${port}, directly connected`, `L   ${upper(item.ip)}/128 [0/0]`, `     via ${port}, receive`);
    }
  }
  return `IPv6 Routing Table - default - ${entries.length / 2} entries\nCodes: C - Connected, L - Local, S - Static\n${entries.join("\n")}\n`;
}

function iosPing6(state: BuilderState, device: BDevice, target: string): CommandResult {
  const dst = parseIp6(target)!;
  const result = ping6(state, device.id, dst);
  const next = record(state, device.id, target, result.ok);
  let marks = ".....";
  if (result.ok) marks = "!!!!!";
  else {
    const failed = result.forward.kind === "reply" ? result.back : result.forward;
    if (failed && (failed.kind === "no-route" || failed.kind === "host-unreachable")) marks = "U.U.U";
  }
  const got = result.ok ? 5 : 0;
  const tail = got ? ", round-trip min/avg/max = 1/2/4 ms" : "";
  return { state: replaceDevice(next, device), output: `Type escape sequence to abort.\nSending 5, 100-byte ICMP Echos to ${upper(dst)}, timeout is 2 seconds:\n${marks}\nSuccess rate is ${got ? 100 : 0} percent (${got}/5)${tail}\n`, code: got ? 0 : 1 };
}

function showVlanBrief(state: BuilderState, device: BDevice) {
  const rows = ["VLAN Name                             Status    Ports", "---- -------------------------------- --------- -------------------------------"];
  const ids = Object.keys(device.vlans).map(Number).sort((a, b) => a - b);
  for (const id of ids) {
    const ports = portsOf("switch").filter((port) => {
      const cfg = device.ifaces[port];
      return operatingMode(state, device, port) === "access" && (cfg?.vlan ?? 1) === id;
    });
    rows.push(`${String(id).padEnd(4)} ${device.vlans[String(id)].padEnd(32)} active    ${ports.map(shortPort).join(", ")}`);
  }
  return `${rows.join("\n")}\n`;
}

function showSwitchport(state: BuilderState, device: BDevice, port: string) {
  const cfg = device.ifaces[port];
  const mode = cfg?.mode ?? "access";
  const operating = operatingMode(state, device, port);
  const hasLink = linkUp(state, { device: device.id, port });
  const up = !cfg?.shutdown;
  const admin = mode === "trunk" ? "trunk" : mode === "access" ? "static access" : `dynamic ${mode}`;
  const nativeVlan = cfg ? nativeOf(cfg) : 1;
  const lines = [
    `Name: ${shortPort(port)}`,
    "Switchport: Enabled",
    `Administrative Mode: ${admin}`,
    `Operational Mode: ${up && hasLink ? (operating === "trunk" ? "trunk" : "static access") : "down"}`,
    "Administrative Trunking Encapsulation: dot1q",
    `Negotiation of Trunking: ${mode === "trunk" || mode === "access" ? (cfg?.nonegotiate ? "Off" : mode === "trunk" ? "On" : "Off") : "On"}`,
    `Access Mode VLAN: ${cfg?.vlan ?? 1} (${device.vlans[String(cfg?.vlan ?? 1)] ?? "VLAN does not exist"})`,
    `Trunking Native Mode VLAN: ${nativeVlan} (${nativeVlan === 1 && !cfg?.native ? "default" : device.vlans[String(nativeVlan)] ?? "VLAN does not exist"})`,
    `Trunking VLANs Enabled: ${cfg?.allowed === undefined ? "ALL" : cfg.allowed}`,
    `Voice VLAN: ${cfg?.voiceVlan ? `${cfg.voiceVlan}${device.vlans[String(cfg.voiceVlan)] ? ` (${device.vlans[String(cfg.voiceVlan)]})` : ""}` : "none"}`,
  ];
  return `${lines.join("\n")}\n`;
}

/** The trunking ports of a switch: wired, up, and operating as a trunk. */
function trunkPorts(state: BuilderState, device: BDevice) {
  return portsOf("switch").filter((port) => device.ifaces[port] && linkUp(state, { device: device.id, port }) && operatingMode(state, device, port) === "trunk");
}

function showInterfacesTrunk(state: BuilderState, device: BDevice) {
  const ports = trunkPorts(state, device);
  if (!ports.length) return "";
  const allowed = (port: string) => {
    const text = device.ifaces[port].allowed;
    return text === undefined ? formatVlanList(ALL_VLANS) : formatVlanList(parseVlanList(text) ?? []);
  };
  const active = (port: string) => formatVlanList((parseVlanList(device.ifaces[port].allowed ?? "1-4094") ?? []).filter((id) => device.vlans[String(id)] !== undefined));
  const head = (title: string, value: (port: string) => string) => ["", `Port        ${title}`, ...ports.map((port) => `${shortPort(port).padEnd(11)} ${value(port)}`)];
  const mode = (port: string) => {
    const kind = device.ifaces[port].mode;
    return `${(kind === "trunk" ? "on" : kind).padEnd(12)} ${(kind === "trunk" ? "802.1q" : "n-802.1q").padEnd(14)} ${"trunking".padEnd(13)} ${nativeOf(device.ifaces[port])}`;
  };
  const lines = ["Port        Mode         Encapsulation  Status        Native vlan", ...ports.map((port) => `${shortPort(port).padEnd(11)} ${mode(port)}`), ...head("Vlans allowed on trunk", allowed), ...head("Vlans allowed and active in management domain", active), ...head("Vlans in spanning tree forwarding state and not pruned", active)];
  return `${lines.join("\n")}\n`;
}

/** Native VLAN mismatches on live trunks, as the switch logs them when CDP notices. */
function nativeMismatches(state: BuilderState, device: BDevice) {
  const lines: string[] = [];
  for (const port of trunkPorts(state, device)) {
    const cable = state.cables.find((item) => (item.a.device === device.id && item.a.port === port) || (item.b.device === device.id && item.b.port === port));
    if (!cable) continue;
    const far = cable.a.device === device.id && cable.a.port === port ? cable.b : cable.a;
    const farDevice = state.devices.find((item) => item.id === far.device);
    if (!farDevice || farDevice.kind !== "switch" || operatingMode(state, farDevice, far.port) !== "trunk") continue;
    const mine = nativeOf(device.ifaces[port]);
    const theirs = nativeOf(farDevice.ifaces[far.port]);
    if (mine !== theirs) lines.push(`%CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on ${port} (${mine}), with ${farDevice.name} ${far.port} (${theirs}).`);
  }
  return lines;
}

function showLogging(state: BuilderState, device: BDevice) {
  return `${["Syslog logging: enabled (0 messages dropped, 0 flushes, 0 overruns)", "    Console logging: level debugging", "", "Log Buffer (8192 bytes):", "", ...nativeMismatches(state, device), ...logLinesLag(state, device), ...logLines(state, device), ...securityLogLines(state, device)].join("\n")}\n`;
}

function showInterfacesStatus(state: BuilderState, device: BDevice, onlyErrDisabled = false) {
  if (onlyErrDisabled) {
    const rows = ["Port      Name               Status       Reason               Err-disabled Vlans"];
    for (const port of portsOf("switch")) {
      if (isErrDisabled(state, device.id, port)) rows.push(`${shortPort(port).padEnd(9)} ${"".padEnd(18)} ${"err-disabled".padEnd(12)} ${"bpduguard".padEnd(20)}`);
      else if (device.ifaces[port]?.psecErr) rows.push(`${shortPort(port).padEnd(9)} ${"".padEnd(18)} ${"err-disabled".padEnd(12)} ${"psecure-violation".padEnd(20)}`);
    }
    return `${rows.join("\n")}\n`;
  }
  const rows = ["Port      Status       Vlan       Duplex  Speed Type"];
  for (const port of portsOf("switch")) {
    const cfg = device.ifaces[port];
    const hasLink = linkUp(state, { device: device.id, port });
    if (isErrDisabled(state, device.id, port) || cfg?.psecErr) {
      rows.push(`${shortPort(port).padEnd(9)} ${"err-disabled".padEnd(12)} ${String(cfg?.mode === "trunk" ? "trunk" : cfg?.vlan ?? 1).padEnd(10)} auto   auto  10/100BaseTX`);
      continue;
    }
    rows.push(`${shortPort(port).padEnd(9)} ${(hasLink ? "connected" : "notconnect").padEnd(12)} ${String(operatingMode(state, device, port) === "trunk" && hasLink ? "trunk" : cfg?.vlan ?? 1).padEnd(10)} ${hasLink ? "a-full" : "auto "}  ${hasLink ? "a-100" : "auto "}  10/100BaseTX`);
  }
  return `${rows.join("\n")}\n`;
}

function iosPing(state: BuilderState, device: BDevice, target: string, vrf?: string, source?: string): CommandResult {
  const dst = parseIp(target)!;
  if (vrf !== undefined && !hasVrf(device, vrf)) return fail(state, `% VRF ${vrf} not configured\n`);
  let src: number | undefined;
  if (source !== undefined) {
    src = parseIp(source) ?? undefined;
    if (src === undefined || !addressed(device).some((owner) => owner.ip === src && owner.vrf === vrf)) return fail(state, `% Invalid source address: ${source} is not an address of this router${vrf ? ` in VRF ${vrf}` : ""}.\n`);
  }
  const result = pingResult(state, device.id, dst, { vrf, src });
  const next = record(state, device.id, vrf ? `vrf ${vrf} ${target}` : target, result.ok);
  let marks = "!!!!!";
  if (!result.ok) {
    const failed = result.forward.kind === "reply" ? result.back : result.forward;
    marks = failed && (failed.kind === "no-route") ? "U.U.U" : ".....";
  }
  const got = result.ok ? 5 : 0;
  const rttMs = result.forward.kind === "reply" ? 1 + result.forward.hops.length * 2 : 1;
  const tail = got ? `, round-trip min/avg/max = ${rttMs}/${rttMs + 1}/${rttMs + 3} ms` : "";
  return { state: replaceDevice(next, device), output: `Type escape sequence to abort.\nSending 5, 100-byte ICMP Echos to ${target}, timeout is 2 seconds:\n${marks}\nSuccess rate is ${got ? 100 : 0} percent (${got}/5)${tail}\n`, code: result.ok ? 0 : 1 };
}

function iosTrace(state: BuilderState, device: BDevice, target: string): CommandResult {
  const dst = parseIp(target)!;
  const outcome = send(state, device.id, dst);
  const result = pingResult(state, device.id, dst);
  const lines = ["Type escape sequence to abort.", `Tracing the route to ${target}`, "VRF info: (vrf in name/id, vrf out name/id)"];
  let index = 0;
  if (outcome.kind !== "no-link") for (const hop of outcome.hops) lines.push(`  ${(index += 1)} ${hop.ip} ${index * 2} msec ${index * 2} msec ${index * 2} msec`);
  if (outcome.kind === "no-route") lines.push(`  ${index + 1} ${outcome.atIp} !N  !N  !N`);
  else if (outcome.kind !== "reply") for (let i = 1; i <= 3; i += 1) lines.push(`  ${index + i}  *  *  *`);
  return { state: replaceDevice(record(state, device.id, target, result.ok), device), output: `${lines.join("\n")}\n`, code: 0 };
}


/** `10`, `10,20` or `10-12,30` to VLAN ids, or null when out of range. */
function vlanList(text: string): number[] | null {
  const ids: number[] = [];
  for (const part of text.split(",")) {
    const [from, to] = part.split("-").map(Number);
    const last = to ?? from;
    if (!(from >= 1 && last >= from && last <= 4094) || last - from > 200) return null;
    for (let id = from; id <= last; id += 1) ids.push(id);
  }
  return ids;
}

const PRIORITY_HELP = "% Bridge Priority must be in increments of 4096.\n% Allowed values are:\n  0     4096  8192  12288 16384 20480 24576 28672\n  32768 36864 40960 45056 49152 53248 57344 61440\n";

function withStp(device: BDevice, change: Partial<NonNullable<BDevice["stp"]>>): BDevice {
  return { ...device, stp: { ...(device.stp ?? {}), ...change } };
}

function setPriority(state: BuilderState, device: BDevice, ids: number[], priority: (id: number) => number): CommandResult {
  const next = { ...(device.stp?.priority ?? {}) };
  for (const id of ids) next[String(id)] = priority(id);
  return ok(state, withStp(device, { priority: next }));
}

/** `spanning-tree vlan N root primary`: 24576, or 4096 below the current root when that is lower. */
function rootPriority(state: BuilderState, device: BDevice, id: number, wanted: "primary" | "secondary") {
  if (wanted === "secondary") return 28672;
  const info = stpAnalysis(state, id).bridges.get(device.id);
  if (!info) return 24576;
  const rootBase = info.root.priority - id;
  if (info.isRoot) return Math.min(device.stp?.priority?.[String(id)] ?? DEFAULT_PRIORITY, 24576);
  return rootBase > 24576 ? 24576 : Math.max(0, rootBase - 4096);
}

function showProcessesCpu(state: BuilderState, device: BDevice) {
  const storm = vlansOf(state).some((vlan) => inStorm(state, device.id, vlan));
  return storm
    ? "CPU utilization for five seconds: 98%/71%; one minute: 97%; five minutes: 94%\n PID Runtime(ms)     Invoked      uSecs   5Sec   1Min   5Min TTY Process\n 112     8412881    41188310        204 52.31% 51.44% 49.12%   0 Hulc LED Process\n  80     3115702    18104552        172 21.07% 20.88% 19.67%   0 Spanning Tree\n"
    : "CPU utilization for five seconds: 4%/0%; one minute: 3%; five minutes: 3%\n PID Runtime(ms)     Invoked      uSecs   5Sec   1Min   5Min TTY Process\n 112       41288     4118831         10  0.31%  0.28%  0.27%   0 Hulc LED Process\n  80        3105      180455         17  0.00%  0.01%  0.01%   0 Spanning Tree\n";
}

/** `show interfaces <port>`: the status line and the counters the storm shows up in. */
function showInterface(state: BuilderState, device: BDevice, port: string) {
  const hasLink = linkUp(state, { device: device.id, port });
  const errd = isErrDisabled(state, device.id, port);
  const cfg = device.ifaces[port];
  const looping = vlansOf(state).some((vlan) => stpAnalysis(state, vlan).loopPorts.has(`${device.id}|${port}`));
  const broadcasts = looping ? 48210377 : hasLink ? 1204 : 0;
  const status = cfg?.shutdown ? "administratively down, line protocol is down (disabled)" : errd ? "down, line protocol is down (err-disabled)" : hasLink ? "up, line protocol is up (connected)" : "down, line protocol is down (notconnect)";
  return `${port} is ${status}\n  Hardware is ${port.startsWith("Gigabit") ? "Gigabit" : "Fast"} Ethernet\n  MTU ${cfg?.mtu ?? 1500} bytes, BW ${port.startsWith("Gigabit") ? "1000000" : "100000"} Kbit/sec\n  Full-duplex, ${port.startsWith("Gigabit") ? "1000Mb/s" : "100Mb/s"}\n     Received ${broadcasts} broadcasts (0 multicasts)\n`;
}

/** Applies an allowed VLAN list change to the ports of the session; the full list is stored as no list at all. */
function setAllowed(state: BuilderState, device: BDevice, change: (now: number[]) => number[]): CommandResult {
  const next = device.session.iface!.split(",").reduce((current, port) => {
    const now = parseVlanList(current.ifaces[port]?.allowed ?? "1-4094") ?? [];
    const list = change(now);
    return withIface(current, port, { allowed: list.length === ALL_VLANS.length ? undefined : formatVlanList(list) });
  }, device);
  return ok(state, next);
}

// ---------------------------------------------------------------- redistribution between OSPF and EIGRP

type RedistOption = "subnets" | "metric" | "metric-type" | "tag" | "route-map";
const OPTION_WORDS: Record<RedistOption, string[]> = { subnets: ["subnets"], metric: ["metric", "<big>"], "metric-type": ["metric-type", "<n>"], tag: ["tag", "<big>"], "route-map": ["route-map", "<name>"] };
const EIGRP_METRIC_WORDS = ["metric", "<big>", "<big>", "<big>", "<big>", "<big>"];

/** Every ordering of every subset of `items`: `redistribute` options can be typed in any order. */
function orderings<T>(items: T[]): T[][] {
  const out: T[][] = [[]];
  for (const item of items) for (const done of [...out]) for (let at = 0; at <= done.length; at++) out.push([...done.slice(0, at), item, ...done.slice(at)]);
  return out;
}

function runRedistribute(state: BuilderState, device: BDevice, into: "ospf" | "eigrp", source: "ospf" | "eigrp" | "static", id: number, options: RedistOption[], args: string[]): CommandResult {
  const cfg = into === "ospf" ? device.dyn?.ospf : device.dyn?.eigrp;
  if (device.session.iface !== into || !cfg || source === into || (source !== "static" && (id < 1 || id > 65535))) return fail(state, BAD);
  const next: Redistribute = { source, id };
  const rest = [...args];
  for (const option of options) {
    if (option === "subnets") next.subnets = true;
    else if (option === "metric" && into === "eigrp") {
      const values = rest.splice(0, 5).map(Number);
      const value = eigrpMetricFromValues(values);
      if (value === null) return fail(state, BAD);
      next.metric = value;
      next.metricText = values.join(" ");
    } else if (option === "metric") {
      const value = Number(rest.shift());
      if (value < 1 || value > 16777214) return fail(state, BAD);
      next.metric = value;
    } else if (option === "metric-type") {
      const value = Number(rest.shift());
      if (value !== 1 && value !== 2) return fail(state, BAD);
      next.type1 = value === 1;
    } else if (option === "tag") next.tag = Number(rest.shift());
    else next.routeMap = rest.shift();
  }
  const others = (cfg.redistribute ?? []).filter((item) => !(item.source === source && item.id === id));
  const updated = { ...cfg, redistribute: [...others, next] };
  return ok(state, { ...device, dyn: { ...device.dyn, [into]: updated } });
}

function redistributePatterns(): Pattern[] {
  const out: Pattern[] = [];
  const make = (into: "ospf" | "eigrp", source: "ospf" | "eigrp") => {
    const choices = into === "ospf" ? (["subnets", "metric", "metric-type", "tag", "route-map"] as RedistOption[]) : (["metric", "tag", "route-map"] as RedistOption[]);
    for (const options of orderings(choices)) {
      const words = options.flatMap((option) => (into === "eigrp" && option === "metric" ? EIGRP_METRIC_WORDS : OPTION_WORDS[option]));
      out.push({ words: ["redistribute", source, "<n>", ...words], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => runRedistribute(s, d, into, source, Number(a[0]), options, a.slice(1)) });
    }
    out.push({ words: ["no", "redistribute", source, "<n>"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => {
      const cfg = into === "ospf" ? d.dyn?.ospf : d.dyn?.eigrp;
      if (d.session.iface !== into || !cfg) return fail(s, BAD);
      return ok(s, { ...d, dyn: { ...d.dyn, [into]: { ...cfg, redistribute: (cfg.redistribute ?? []).filter((item) => !(item.source === source && item.id === Number(a[0]))) } } });
    } });
  };
  make("ospf", "eigrp");
  make("eigrp", "ospf");
  // `redistribute static` takes no process number: the static routes of the router go into OSPF as external routes.
  for (const options of orderings(["subnets", "metric", "metric-type", "tag", "route-map"] as RedistOption[])) {
    out.push({ words: ["redistribute", "static", ...options.flatMap((option) => OPTION_WORDS[option])], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => runRedistribute(s, d, "ospf", "static", 0, options, a) });
  }
  out.push({ words: ["no", "redistribute", "static"], modes: ["config-router"], kinds: ["l3"], run: (s, d) => {
    const cfg = d.dyn?.ospf;
    if (d.session.iface !== "ospf" || !cfg) return fail(s, BAD);
    return ok(s, { ...d, dyn: { ...d.dyn, ospf: { ...cfg, redistribute: (cfg.redistribute ?? []).filter((item) => item.source !== "static") } } });
  } });
  return out;
}


/** `area <id> ...` under `router ospf`: stub and NSSA types, ranges and authentication. */
function areaPatterns(): Pattern[] {
  const edit = (s: BuilderState, d: BDevice, id: string, change: (area: OspfArea) => OspfArea | null): CommandResult => {
    const ospf = d.dyn?.ospf;
    if (d.session.iface !== "ospf" || !ospf || !/^\d+$/.test(id) || Number(id) > 4294967295) return fail(s, BAD);
    const next = change({ ...(ospf.areas?.[id] ?? {}) });
    if (!next) return fail(s, "% Area 0 cannot be a stub or NSSA area.\n");
    const areas = { ...(ospf.areas ?? {}), [id]: next };
    if (!areas[id].type && !areas[id].ranges?.length && !areas[id].auth) delete areas[id];
    return ok(s, { ...d, dyn: { ...d.dyn, ospf: { ...ospf, areas } } });
  };
  const typed = (words: string[], make: (area: OspfArea) => OspfArea): Pattern => ({
    words: ["area", "<n>", ...words],
    modes: ["config-router"],
    kinds: ["l3"],
    run: (s, d, a) => edit(s, d, a[0], (area) => (a[0] === "0" ? null : make(area))),
  });
  const out: Pattern[] = [
    typed(["stub"], (area) => ({ ...area, type: "stub", noSummary: undefined, defaultOriginate: undefined })),
    typed(["stub", "no-summary"], (area) => ({ ...area, type: "stub", noSummary: true, defaultOriginate: undefined })),
    typed(["nssa"], (area) => ({ ...area, type: "nssa", noSummary: undefined, defaultOriginate: undefined })),
    typed(["nssa", "no-summary"], (area) => ({ ...area, type: "nssa", noSummary: true, defaultOriginate: undefined })),
    typed(["nssa", "default-information-originate"], (area) => ({ ...area, type: "nssa", noSummary: undefined, defaultOriginate: true })),
    typed(["nssa", "default-information-originate", "no-summary"], (area) => ({ ...area, type: "nssa", noSummary: true, defaultOriginate: true })),
    typed(["nssa", "no-summary", "default-information-originate"], (area) => ({ ...area, type: "nssa", noSummary: true, defaultOriginate: true })),
    { words: ["no", "area", "<n>", "stub"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => edit(s, d, a[0], (area) => ({ ...area, type: undefined, noSummary: undefined, defaultOriginate: undefined })) },
    { words: ["no", "area", "<n>", "nssa"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => edit(s, d, a[0], (area) => ({ ...area, type: undefined, noSummary: undefined, defaultOriginate: undefined })) },
    { words: ["area", "<n>", "range", "<ip>", "<mask>"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => {
      const length = prefixOf(a[2]);
      const base = parseIp(a[1]);
      if (length === null || base === null || networkOf(base, length) !== (base >>> 0)) return fail(s, BAD);
      return edit(s, d, a[0], (area) => ({ ...area, ranges: [...(area.ranges ?? []).filter((item) => item.network !== a[1]), { network: a[1], mask: a[2] }] }));
    } },
    { words: ["no", "area", "<n>", "range", "<ip>", "<mask>"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => edit(s, d, a[0], (area) => ({ ...area, ranges: (area.ranges ?? []).filter((item) => item.network !== a[1]) })) },
    { words: ["area", "<n>", "authentication"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => edit(s, d, a[0], (area) => ({ ...area, auth: "simple" })) },
    { words: ["area", "<n>", "authentication", "message-digest"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => edit(s, d, a[0], (area) => ({ ...area, auth: "md5" })) },
    { words: ["no", "area", "<n>", "authentication"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => edit(s, d, a[0], (area) => ({ ...area, auth: undefined })) },
  ];
  return out;
}

// ---------------------------------------------------------------- BGP, prefix lists and route maps

const GLOBAL_CFG: Mode[] = ["config", "config-if", "config-router", "config-route-map", "config-vrf"];
const bgpOf = (d: BDevice) => (d.session.iface === "bgp" ? d.dyn?.bgp : undefined);
const BAD = "% Invalid input detected at '^' marker.\n";
const asnOk = (text: string) => Number(text) >= 1 && Number(text) <= 4294967295;
const withBgp = (d: BDevice, bgp: NonNullable<BDevice["dyn"]>["bgp"]): BDevice => ({ ...d, dyn: { ...d.dyn, bgp } });

function setNeighbour(s: BuilderState, d: BDevice, ip: string, change: (current: BgpNeighbour | undefined) => BgpNeighbour | undefined): CommandResult {
  const bgp = bgpOf(d);
  if (!bgp) return fail(s, BAD);
  const current = bgp.neighbours.find((item) => item.ip === ip);
  const next = change(current);
  const rest = bgp.neighbours.filter((item) => item.ip !== ip);
  return ok(s, withBgp(d, { ...bgp, neighbours: next ? [...rest, next].sort((x, y) => (parseIp(x.ip)! >>> 0) - (parseIp(y.ip)! >>> 0)) : rest }));
}

function mapEntry(d: BDevice): { name: string; seq: number } | null {
  if (d.session.mode !== "config-route-map" || !d.session.iface) return null;
  const [name, seq] = d.session.iface.split("|");
  return { name, seq: Number(seq) };
}

function changeMapEntry(s: BuilderState, d: BDevice, change: (entry: RouteMapEntry) => RouteMapEntry): CommandResult {
  const at = mapEntry(d);
  if (!at) return fail(s, BAD);
  const policy = d.policy ?? { prefixLists: {}, routeMaps: {} };
  const entries = (policy.routeMaps[at.name] ?? []).map((entry) => (entry.seq === at.seq ? change(entry) : entry));
  return ok(s, { ...d, policy: { ...policy, routeMaps: { ...policy.routeMaps, [at.name]: entries } } });
}

function addPrefixLine(s: BuilderState, d: BDevice, name: string, seqText: string | null, action: "permit" | "deny", cidr: string, tail: string[]): CommandResult {
  const [network, lenText] = cidr.split("/");
  const len = Number(lenText);
  let ge: number | undefined;
  let le: number | undefined;
  for (let index = 0; index < tail.length; index += 2) {
    const value = Number(tail[index + 1]);
    if (value < len || value > 32) return fail(s, "% Invalid input detected at '^' marker.\n");
    if (tail[index] === "ge") ge = value;
    else le = value;
  }
  if (ge !== undefined && le !== undefined && ge > le) return fail(s, BAD);
  const policy = d.policy ?? { prefixLists: {}, routeMaps: {} };
  const list = policy.prefixLists[name] ?? [];
  // Without `seq` IOS numbers the line 5 more than the last one (the first is 5).
  const seq = seqText !== null ? Number(seqText) : (list.length ? Math.max(...list.map((entry) => entry.seq)) : 0) + 5;
  if (list.some((entry) => entry.seq === seq)) return fail(s, `% Prefix-list ${name} seq ${seq} already exists\n`);
  const entry: PrefixEntry = { seq, action, network: formatIp(networkOf(parseIp(network)!, len)), len, ...(ge !== undefined ? { ge } : {}), ...(le !== undefined ? { le } : {}) };
  return ok(s, { ...d, policy: { ...policy, prefixLists: { ...policy.prefixLists, [name]: [...list, entry].sort((x, y) => x.seq - y.seq) } } });
}

const PREFIX_TAILS: string[][] = [[], ["le", "<n>"], ["ge", "<n>"], ["ge", "<n>", "le", "<n>"]];
const bgpPatterns: Pattern[] = [
  { words: ["router", "bgp", "<big>"], modes: GLOBAL_CFG, kinds: ["l3"], run: (s, d, a) => {
    if (!asnOk(a[0])) return fail(s, BAD);
    const asn = Number(a[0]);
    if (d.dyn?.bgp && d.dyn.bgp.asn !== asn) return fail(s, `BGP is already running; AS is ${d.dyn.bgp.asn}\n`);
    return ok(s, setSession(withBgp(d, d.dyn?.bgp ?? { asn, neighbours: [], networks: [] }), "config-router", "bgp"));
  } },
  { words: ["no", "router", "bgp", "<big>"], modes: ["config"], kinds: ["l3"], run: (s, d) => ok(s, withBgp(d, undefined)) },
  { words: ["bgp", "router-id", "<ip>"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => {
    const bgp = bgpOf(d);
    return bgp ? ok(s, withBgp(d, { ...bgp, routerId: a[0] })) : fail(s, BAD);
  } },
  { words: ["neighbor", "<ip>", "remote-as", "<big>"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => {
    if (!asnOk(a[1])) return fail(s, BAD);
    if (Number(a[1]) === bgpOf(d)?.asn) return fail(s, "% iBGP peering is not part of this lab: use the AS number of the other network\n");
    // Typing remote-as again changes the neighbour's AS and keeps its route maps.
    return setNeighbour(s, d, a[0], (current) => ({ ...current, ip: a[0], remoteAs: Number(a[1]) }));
  } },
  { words: ["no", "neighbor", "<ip>"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => setNeighbour(s, d, a[0], () => undefined) },
  { words: ["neighbor", "<ip>", "route-map", "<name>", "in"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) =>
    bgpOf(d)?.neighbours.some((item) => item.ip === a[0]) ? setNeighbour(s, d, a[0], (current) => ({ ...current!, routeMapIn: a[1] })) : fail(s, `% Specify remote-as or peer-group commands first\n`) },
  { words: ["neighbor", "<ip>", "route-map", "<name>", "out"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) =>
    bgpOf(d)?.neighbours.some((item) => item.ip === a[0]) ? setNeighbour(s, d, a[0], (current) => ({ ...current!, routeMapOut: a[1] })) : fail(s, `% Specify remote-as or peer-group commands first\n`) },
  { words: ["no", "neighbor", "<ip>", "route-map", "<name>", "in"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => setNeighbour(s, d, a[0], (current) => (current ? { ...current, routeMapIn: undefined } : current)) },
  { words: ["no", "neighbor", "<ip>", "route-map", "<name>", "out"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => setNeighbour(s, d, a[0], (current) => (current ? { ...current, routeMapOut: undefined } : current)) },
  { words: ["network", "<ip>", "mask", "<mask>"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => {
    const bgp = bgpOf(d);
    if (!bgp) return fail(s, BAD);
    if (bgp.networks.some((item) => item.network === a[0] && item.mask === a[1])) return ok(s, d);
    return ok(s, withBgp(d, { ...bgp, networks: [...bgp.networks, { network: a[0], mask: a[1] }] }));
  } },
  { words: ["no", "network", "<ip>", "mask", "<mask>"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => {
    const bgp = bgpOf(d);
    return bgp ? ok(s, withBgp(d, { ...bgp, networks: bgp.networks.filter((item) => !(item.network === a[0] && item.mask === a[1])) })) : fail(s, BAD);
  } },
  // route maps and prefix lists
  ...(["permit", "deny"] as const).map((action): Pattern => ({ words: ["route-map", "<name>", action, "<n>"], modes: GLOBAL_CFG, kinds: ["l3"], run: (s, d, a) => {
    const seq = Number(a[1]);
    const policy = d.policy ?? { prefixLists: {}, routeMaps: {} };
    const entries = policy.routeMaps[a[0]] ?? [];
    const next = entries.some((entry) => entry.seq === seq) ? entries.map((entry) => (entry.seq === seq ? { ...entry, action } : entry)) : [...entries, { seq, action }].sort((x, y) => x.seq - y.seq);
    return ok(s, setSession({ ...d, policy: { ...policy, routeMaps: { ...policy.routeMaps, [a[0]]: next } } }, "config-route-map", `${a[0]}|${seq}`));
  } })),
  { words: ["no", "route-map", "<name>"], modes: ["config"], kinds: ["l3"], run: (s, d, a) => {
    const policy = d.policy ?? { prefixLists: {}, routeMaps: {} };
    const { [a[0]]: _removed, ...rest } = policy.routeMaps;
    void _removed;
    return ok(s, { ...d, policy: { ...policy, routeMaps: rest } });
  } },
  { words: ["match", "ip", "address", "prefix-list", "<name>"], modes: ["config-route-map"], kinds: ["l3"], run: (s, d, a) => changeMapEntry(s, d, (entry) => ({ ...entry, matchPrefixList: a[0] })) },
  { words: ["set", "local-preference", "<big>"], modes: ["config-route-map"], kinds: ["l3"], run: (s, d, a) => Number(a[0]) > 4294967295 ? fail(s, BAD) : changeMapEntry(s, d, (entry) => ({ ...entry, localPref: Number(a[0]) })) },
  ...Array.from({ length: 6 }, (_, index): Pattern => ({ words: ["set", "as-path", "prepend", ...Array<string>(index + 1).fill("<big>")], modes: ["config-route-map"], kinds: ["l3"], run: (s, d, a) =>
    a.every(asnOk) ? changeMapEntry(s, d, (entry) => ({ ...entry, prepend: a.map(Number) })) : fail(s, BAD) })),
  { words: ["no", "set", "local-preference"], modes: ["config-route-map"], kinds: ["l3"], run: (s, d) => changeMapEntry(s, d, (entry) => ({ ...entry, localPref: undefined })) },
  { words: ["no", "set", "as-path", "prepend"], modes: ["config-route-map"], kinds: ["l3"], run: (s, d) => changeMapEntry(s, d, (entry) => ({ ...entry, prepend: undefined })) },
  { words: ["no", "match", "ip", "address", "prefix-list"], modes: ["config-route-map"], kinds: ["l3"], run: (s, d) => changeMapEntry(s, d, (entry) => ({ ...entry, matchPrefixList: undefined })) },
  ...(["permit", "deny"] as const).flatMap((action) =>
    PREFIX_TAILS.flatMap((tail) => [
      { words: ["ip", "prefix-list", "<name>", "seq", "<n>", action, "<cidr>", ...tail], modes: GLOBAL_CFG, kinds: ["l3"], run: (s: BuilderState, d: BDevice, a: string[]) => addPrefixLine(s, d, a[0], a[1], action, a[2], tail.map((word, index) => (word === "<n>" ? a[3 + tail.slice(0, index).filter((item) => item === "<n>").length] : word))) },
      { words: ["ip", "prefix-list", "<name>", action, "<cidr>", ...tail], modes: GLOBAL_CFG, kinds: ["l3"], run: (s: BuilderState, d: BDevice, a: string[]) => addPrefixLine(s, d, a[0], null, action, a[1], tail.map((word, index) => (word === "<n>" ? a[2 + tail.slice(0, index).filter((item) => item === "<n>").length] : word))) },
    ] as Pattern[]),
  ),
  { words: ["no", "ip", "prefix-list", "<name>"], modes: ["config"], kinds: ["l3"], run: (s, d, a) => {
    const policy = d.policy ?? { prefixLists: {}, routeMaps: {} };
    const { [a[0]]: _removed, ...rest } = policy.prefixLists;
    void _removed;
    return ok(s, { ...d, policy: { ...policy, prefixLists: rest } });
  } },
  { words: ["clear", "ip", "bgp", "*"], modes: ["privileged"], kinds: ["l3"], run: (s) => ({ state: s, output: "", code: 0 }) },
  { words: ["clear", "ip", "bgp", "<ip>"], modes: ["privileged"], kinds: ["l3"], run: (s) => ({ state: s, output: "", code: 0 }) },
  { words: ["clear", "ip", "bgp", "<ip>", "soft"], modes: ["privileged"], kinds: ["l3"], run: (s) => ({ state: s, output: "", code: 0 }) },
  { words: ["clear", "ip", "bgp", "<ip>", "soft", "in"], modes: ["privileged"], kinds: ["l3"], run: (s) => ({ state: s, output: "", code: 0 }) },
  { words: ["clear", "ip", "bgp", "<ip>", "soft", "out"], modes: ["privileged"], kinds: ["l3"], run: (s) => ({ state: s, output: "", code: 0 }) },
  { words: ["show", "ip", "bgp"], modes: SHOW, kinds: ["l3"], run: (s, d) => ({ state: s, output: showBgpTable(s, d), code: 0 }) },
  { words: ["show", "ip", "bgp", "summary"], modes: SHOW, kinds: ["l3"], run: (s, d) => ({ state: s, output: showBgpSummary(s, d), code: 0 }) },
  { words: ["show", "ip", "bgp", "<ip>"], modes: SHOW, kinds: ["l3"], run: (s, d, a) => ({ state: s, output: showBgpPrefix(s, d, a[0]), code: 0 }) },
  { words: ["show", "ip", "bgp", "<cidr>"], modes: SHOW, kinds: ["l3"], run: (s, d, a) => ({ state: s, output: showBgpPrefix(s, d, a[0].split("/")[0], a[0].split("/")[1]), code: 0 }) },
  { words: ["show", "ip", "bgp", "neighbors", "<ip>"], modes: SHOW, kinds: ["l3"], run: (s, d, a) => ({ state: s, output: showBgpNeighbour(s, d, a[0]), code: 0 }) },
  { words: ["show", "ip", "bgp", "neighbors", "<ip>", "advertised-routes"], modes: SHOW, kinds: ["l3"], run: (s, d, a) => ({ state: s, output: showBgpNeighbour(s, d, a[0], "advertised-routes"), code: 0 }) },
  { words: ["show", "ip", "bgp", "neighbors", "<ip>", "routes"], modes: SHOW, kinds: ["l3"], run: (s, d, a) => ({ state: s, output: showBgpNeighbour(s, d, a[0], "routes"), code: 0 }) },
  { words: ["show", "ip", "route", "bgp"], modes: SHOW, kinds: ["l3"], run: (s, d) => ({ state: s, output: showIpRouteProtocol(d, s, "B"), code: 0 }) },
  { words: ["show", "route-map"], modes: SHOW, kinds: ["l3"], run: (s, d) => ({ state: s, output: showRouteMaps(d), code: 0 }) },
  { words: ["show", "route-map", "<name>"], modes: SHOW, kinds: ["l3"], run: (s, d, a) => ({ state: s, output: showRouteMaps(d, a[0]), code: 0 }) },
  { words: ["show", "ip", "prefix-list"], modes: SHOW, kinds: ["l3"], run: (s, d) => ({ state: s, output: showPrefixLists(d), code: 0 }) },
  { words: ["show", "ip", "prefix-list", "<name>"], modes: SHOW, kinds: ["l3"], run: (s, d, a) => ({ state: s, output: showPrefixLists(d, a[0]), code: 0 }) },
];

/** VRF-lite: `vrf definition`, `vrf forwarding` and `ip route vrf`. */
function vrfPatterns(): Pattern[] {
  const unknown = (name: string) => `% VRF ${name} not configured\n`;
  const addVrf = (s: BuilderState, d: BDevice, vrf: string, network: string, mask: string, next: string, port: string | null, global: boolean): CommandResult => {
    if (!hasVrf(d, vrf)) return fail(s, unknown(vrf));
    return ok(s, addVrfRoute(d, { network, mask, next, vrf, ...(port ? { port } : {}), ...(global ? { global: true } : {}) }));
  };
  const routeOf = (words: string[], extra: string[], port: boolean, global: boolean): Pattern[] => [
    {
      words: [...words, "<name>", "<ip>", "<mask>", ...(port ? ["<if>"] : []), "<ip>", ...(global ? ["global"] : [])],
      modes: ["config"],
      kinds: ["l3"],
      run: (s, d, a) => {
        const exit = port ? portFor(d, a[3]) : null;
        if (port && !exit) return fail(s, "% Invalid input detected at '^' marker.\n");
        return extra.length ? ok(s, removeVrfRoute(d, a[0], a[1], a[2], a[port ? 4 : 3])) : addVrf(s, d, a[0], a[1], a[2], a[port ? 4 : 3], exit, global);
      },
    },
  ];
  const adds = [false, true].flatMap((global) => [false, true].flatMap((port) => routeOf(["ip", "route", "vrf"], [], port, global)));
  const removes = [false, true].flatMap((global) => [false, true].flatMap((port) => routeOf(["no", "ip", "route", "vrf"], ["no"], port, global)));
  return [
    { words: ["vrf", "definition", "<name>"], modes: ["config", "config-if", "config-vrf"], kinds: ["l3"], run: (s, d, a) => ok(s, setSession(defineVrf(d, a[0]), "config-vrf", a[0])) },
    { words: ["no", "vrf", "definition", "<name>"], modes: ["config"], kinds: ["l3"], run: (s, d, a) => (hasVrf(d, a[0]) ? ok(s, removeVrf(d, a[0])) : fail(s, unknown(a[0]))) },
    { words: ["address-family", "ipv4"], modes: ["config-vrf"], kinds: ["l3"], run: (s, d) => ok(s, d) },
    { words: ["exit-address-family"], modes: ["config-vrf"], kinds: ["l3"], run: (s, d) => ok(s, d) },
    { words: ["vrf", "forwarding", "<name>"], modes: ["config-if"], kinds: ["l3"], run: (s, d, a) => {
      if (!hasVrf(d, a[0])) return fail(s, unknown(a[0]));
      const port = d.session.iface!;
      const cfg = d.ifaces[port];
      if (cfg?.vrf === a[0]) return ok(s, d);
      const had = cfg && parseIp(cfg.ip) !== null;
      return ok(s, withIface(d, port, { vrf: a[0], ip: "", mask: "" }), had ? `% Interface ${port} IPv4 disabled and address(es) removed due to enabling VRF ${a[0]}\n` : "");
    } },
    { words: ["no", "vrf", "forwarding"], modes: ["config-if"], kinds: ["l3"], run: (s, d) => {
      const port = d.session.iface!;
      const cfg = d.ifaces[port];
      if (!cfg?.vrf) return ok(s, d);
      const had = parseIp(cfg.ip) !== null;
      return ok(s, withIface(d, port, { vrf: undefined, ip: "", mask: "" }), had ? `% Interface ${port} IPv4 disabled and address(es) removed due to disabling VRF ${cfg.vrf}\n` : "");
    } },
    ...adds,
    ...removes,
  ];
}

const patterns: Pattern[] = [
  ...bgpPatterns,
  { words: ["enable"], modes: ["user"], run: (s, d) => ok(s, setSession(d, "privileged")) },
  { words: ["disable"], modes: ["privileged"], run: (s, d) => ok(s, setSession(d, "user")) },
  { words: ["configure", "terminal"], modes: ["privileged"], run: (s, d) => ok(s, setSession(d, "config"), "Enter configuration commands, one per line.  End with CNTL/Z.\n") },
  { words: ["exit"], modes: ["user", "privileged"], run: (s) => ({ state: s, output: "", code: 0 }) },
  { words: ["exit"], modes: ["config"], run: (s, d) => ok(s, setSession(d, "privileged")) },
  { words: ["exit"], modes: ["config-if", "config-vlan", "config-arp-nac", "config-router", "config-route-map", "config-vrf"], run: (s, d) => ok(s, setSession(d, "config")) },
  { words: ["end"], modes: ["config", "config-if", "config-vlan", "config-arp-nac", "config-router", "config-route-map", "config-vrf"], run: (s, d) => ok(s, setSession(d, "privileged")) },
  { words: ["hostname", "<name>"], modes: ["config"], run: (s, d, a) => ok(s, { ...d, name: a[0] }) },
  { words: ["show", "running-config"], modes: ["privileged"], run: (s, d) => ({ state: s, output: `Building configuration...\n\nCurrent configuration:\n${renderConfig(d)}\n`, code: 0 }) },
  // routers and firewalls
  { words: ["interface", "<if>"], modes: ["config", "config-if", "config-vlan", "config-router"], kinds: ["l3", "switch"], run: (s, d, a) => {
    const port = portFor(d, a[0]);
    return port ? ok(s, setSession(d, "config-if", port)) : fail(s, "% Invalid input detected at '^' marker.\n");
  } },
  { words: ["interface", "range", "<if>", "-", "<if>"], modes: ["config", "config-if", "config-vlan"], kinds: ["switch"], run: (s, d, a) => {
    const first = portFor(d, a[0]);
    const lastText = /^\d+$/.test(a[1]) ? a[0].replace(/\d+$/, a[1]) : a[1];
    const last = portFor(d, lastText);
    const ports = portsOf(d.kind);
    if (!first || !last || ports.indexOf(first) > ports.indexOf(last) || first.replace(/\d+$/, "") !== last.replace(/\d+$/, "")) return fail(s, "% Invalid input detected at '^' marker.\n");
    return ok(s, setSession(d, "config-if", ports.slice(ports.indexOf(first), ports.indexOf(last) + 1).join(",")));
  } },
  { words: ["ip", "address", "<ip>", "<mask>"], modes: ["config-if"], kinds: ["l3", "switch"], run: (s, d, a) => {
    if (d.kind === "switch" && !/^Vlan\d+$/.test(d.session.iface!)) return fail(s, "% Invalid input detected at '^' marker.\n");
    if (prefixOf(a[1]) === null) return fail(s, "% Invalid input detected at '^' marker.\n");
    // With VRFs in use, two interfaces of the same table may not share a network (two tables may).
    const table = d.ifaces[d.session.iface!]?.vrf;
    const wanted = networkOf(parseIp(a[0])!, prefixOf(a[1])!);
    const clash = vrfsOf(d).length ? Object.entries(d.ifaces).find(([port, cfg]) => port !== d.session.iface && cfg.vrf === table && parseIp(cfg.ip) !== null && prefixOf(cfg.mask) === prefixOf(a[1]) && networkOf(parseIp(cfg.ip)!, prefixOf(cfg.mask)!) === wanted) : undefined;
    if (clash) return fail(s, `% ${formatIp(wanted)} overlaps with ${clash[0]}\n`);
    return ok(s, withIface(d, d.session.iface!, { ip: a[0], mask: a[1] }));
  } },
  { words: ["no", "ip", "address"], modes: ["config-if"], kinds: ["l3", "switch"], run: (s, d) => d.kind === "switch" && !/^Vlan\d+$/.test(d.session.iface!) ? fail(s, "% Invalid input detected at '^' marker.\n") : ok(s, withIface(d, d.session.iface!, { ip: "", mask: "" })) },
  { words: ["shutdown"], modes: ["config-if"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { shutdown: true, psecErr: false })) },
  { words: ["no", "shutdown"], modes: ["config-if"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { shutdown: false })) },
  ...vrfPatterns(),
  { words: ["ip", "route", "<ip>", "<mask>", "<if>", "<ip>"], modes: ["config"], kinds: ["l3"], run: (s, d, a) => {
    const port = portFor(d, a[2]);
    if (!port) return fail(s, "% Invalid input detected at '^' marker.\n");
    const result = addRoute(s, d, a[0], a[1], a[3], 1);
    const added = result.state.devices.find((item) => item.id === d.id)!;
    return ok(s, { ...added, routes: added.routes.map((route) => (route.network === a[0] && route.mask === a[1] && route.next === a[3] ? { ...route, port } : route)) });
  } },
  { words: ["ip", "route", "<ip>", "<mask>", "<ip>"], modes: ["config"], kinds: ["l3"], run: (s, d, a) => addRoute(s, d, a[0], a[1], a[2], 1) },
  { words: ["ip", "route", "<ip>", "<mask>", "<ip>", "<dist>"], modes: ["config"], kinds: ["l3"], run: (s, d, a) => addRoute(s, d, a[0], a[1], a[2], Number(a[3])) },
  { words: ["no", "ip", "route", "<ip>", "<mask>", "<ip>"], modes: ["config"], kinds: ["l3"], run: (s, d, a) => ok(s, { ...d, routes: d.routes.filter((route) => !(route.network === a[0] && route.mask === a[1] && route.next === a[2])) }) },
  { words: ["no", "ip", "route", "<ip>", "<mask>", "<ip>", "<dist>"], modes: ["config"], kinds: ["l3"], run: (s, d, a) => ok(s, { ...d, routes: d.routes.filter((route) => !(route.network === a[0] && route.mask === a[1] && route.next === a[2] && (route.distance ?? 1) === Number(a[3]))) }) },
  // dynamic routing: OSPF (area 0) and RIP
  { words: ["router", "ospf", "<n>"], modes: ["config", "config-if", "config-router"], kinds: ["l3"], run: (s, d, a) => {
    const pid = Number(a[0]);
    if (pid < 1 || pid > 65535) return fail(s, "% Invalid input detected at '^' marker.\n");
    if (d.dyn?.ospf && d.dyn.ospf.pid !== pid) return fail(s, "% Only one OSPF process runs in this lab.\n");
    return ok(s, setSession({ ...d, dyn: { ...d.dyn, ospf: d.dyn?.ospf ?? { pid, networks: [], passive: [] } } }, "config-router", "ospf"));
  } },
  { words: ["router", "rip"], modes: ["config", "config-if", "config-router"], kinds: ["l3"], run: (s, d) => ok(s, setSession({ ...d, dyn: { ...d.dyn, rip: d.dyn?.rip ?? { version: 1, networks: [], passive: [] } } }, "config-router", "rip")) },
  { words: ["router", "eigrp", "<n>"], modes: ["config", "config-if", "config-router"], kinds: ["l3"], run: (s, d, a) => {
    const asn = Number(a[0]);
    if (asn < 1 || asn > 65535) return fail(s, "% Invalid input detected at '^' marker.\n");
    if (d.dyn?.eigrp && d.dyn.eigrp.asn !== asn) return fail(s, "% Only one EIGRP process runs in this lab.\n");
    return ok(s, setSession({ ...d, dyn: { ...d.dyn, eigrp: d.dyn?.eigrp ?? { asn, networks: [], passive: [] } } }, "config-router", "eigrp"));
  } },
  { words: ["no", "router", "eigrp", "<n>"], modes: ["config"], kinds: ["l3"], run: (s, d) => ok(s, { ...d, dyn: { ...d.dyn, eigrp: undefined } }) },
  { words: ["network", "<ip>", "<wild>"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => {
    const eigrp = d.dyn?.eigrp;
    if (d.session.iface !== "eigrp" || !eigrp) return fail(s, "% Invalid input detected at '^' marker.\n");
    if (eigrp.networks.some((item) => item.network === a[0] && item.wildcard === a[1])) return ok(s, d);
    return ok(s, { ...d, dyn: { ...d.dyn, eigrp: { ...eigrp, networks: [...eigrp.networks, { network: a[0], wildcard: a[1] }] } } });
  } },
  { words: ["no", "network", "<ip>", "<wild>"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => {
    const eigrp = d.dyn?.eigrp;
    if (d.session.iface !== "eigrp" || !eigrp) return fail(s, "% Invalid input detected at '^' marker.\n");
    return ok(s, { ...d, dyn: { ...d.dyn, eigrp: { ...eigrp, networks: eigrp.networks.filter((item) => !(item.network === a[0] && item.wildcard === a[1])) } } });
  } },
  { words: ["eigrp", "stub"], modes: ["config-router"], kinds: ["l3"], run: (s, d) => {
    const eigrp = d.dyn?.eigrp;
    if (d.session.iface !== "eigrp" || !eigrp) return fail(s, "% Invalid input detected at '^' marker.\n");
    return ok(s, { ...d, dyn: { ...d.dyn, eigrp: { ...eigrp, stub: "connected summary" } } });
  } },
  { words: ["eigrp", "stub", "connected"], modes: ["config-router"], kinds: ["l3"], run: (s, d) => {
    const eigrp = d.dyn?.eigrp;
    if (d.session.iface !== "eigrp" || !eigrp) return fail(s, "% Invalid input detected at '^' marker.\n");
    return ok(s, { ...d, dyn: { ...d.dyn, eigrp: { ...eigrp, stub: "connected" } } });
  } },
  { words: ["no", "eigrp", "stub"], modes: ["config-router"], kinds: ["l3"], run: (s, d) => {
    const eigrp = d.dyn?.eigrp;
    if (d.session.iface !== "eigrp" || !eigrp) return fail(s, "% Invalid input detected at '^' marker.\n");
    return ok(s, { ...d, dyn: { ...d.dyn, eigrp: { ...eigrp, stub: undefined } } });
  } },
  { words: ["distance", "<n>"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => {
    const ospf = d.dyn?.ospf;
    const value = Number(a[0]);
    if (d.session.iface !== "ospf" || !ospf || value < 1 || value > 255) return fail(s, "% Invalid input detected at '^' marker.\n");
    return ok(s, { ...d, dyn: { ...d.dyn, ospf: { ...ospf, distance: value } } });
  } },
  { words: ["no", "distance", "<n>"], modes: ["config-router"], kinds: ["l3"], run: (s, d) => {
    const ospf = d.dyn?.ospf;
    if (d.session.iface !== "ospf" || !ospf) return fail(s, "% Invalid input detected at '^' marker.\n");
    return ok(s, { ...d, dyn: { ...d.dyn, ospf: { ...ospf, distance: undefined } } });
  } },
  ...redistributePatterns(),
  { words: ["match", "tag", "<big>"], modes: ["config-route-map"], kinds: ["l3"], run: (s, d, a) => changeMapEntry(s, d, (entry) => ({ ...entry, matchTag: Number(a[0]) })) },
  { words: ["set", "tag", "<big>"], modes: ["config-route-map"], kinds: ["l3"], run: (s, d, a) => changeMapEntry(s, d, (entry) => ({ ...entry, setTag: Number(a[0]) })) },
  { words: ["no", "match", "tag"], modes: ["config-route-map"], kinds: ["l3"], run: (s, d) => changeMapEntry(s, d, (entry) => ({ ...entry, matchTag: undefined })) },
  { words: ["no", "set", "tag"], modes: ["config-route-map"], kinds: ["l3"], run: (s, d) => changeMapEntry(s, d, (entry) => ({ ...entry, setTag: undefined })) },
  { words: ["default-metric", "<big>", "<big>", "<big>", "<big>", "<big>"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => {
    const eigrp = d.dyn?.eigrp;
    const value = eigrpMetricFromValues(a.map(Number));
    if (d.session.iface !== "eigrp" || !eigrp || value === null) return fail(s, BAD);
    return ok(s, { ...d, dyn: { ...d.dyn, eigrp: { ...eigrp, defaultMetric: { value, text: a.join(" ") } } } });
  } },
  { words: ["no", "default-metric"], modes: ["config-router"], kinds: ["l3"], run: (s, d) => {
    const eigrp = d.dyn?.eigrp;
    if (d.session.iface !== "eigrp" || !eigrp) return fail(s, BAD);
    return ok(s, { ...d, dyn: { ...d.dyn, eigrp: { ...eigrp, defaultMetric: undefined } } });
  } },
  { words: ["show", "ip", "eigrp", "neighbors"], modes: SHOW, kinds: ["l3"], run: (s, d) => ({ state: s, output: showEigrpNeighbours(s, d), code: 0 }) },
  { words: ["show", "ip", "eigrp", "neighbors", "detail"], modes: SHOW, kinds: ["l3"], run: (s, d) => ({ state: s, output: showEigrpNeighbours(s, d, true), code: 0 }) },
  { words: ["show", "ip", "eigrp", "topology"], modes: SHOW, kinds: ["l3"], run: (s, d) => ({ state: s, output: showEigrpTopology(s, d), code: 0 }) },
  { words: ["show", "ip", "eigrp", "topology", "all-links"], modes: SHOW, kinds: ["l3"], run: (s, d) => ({ state: s, output: showEigrpTopology(s, d, true), code: 0 }) },
  { words: ["show", "ip", "route", "eigrp"], modes: SHOW, kinds: ["l3"], run: (s, d) => ({ state: s, output: showIpRouteProtocol(d, s, "D"), code: 0 }) },
  { words: ["show", "ip", "route", "ospf"], modes: SHOW, kinds: ["l3"], run: (s, d) => ({ state: s, output: showIpRouteProtocol(d, s, "O"), code: 0 }) },
  { words: ["no", "router", "ospf", "<n>"], modes: ["config"], kinds: ["l3"], run: (s, d) => ok(s, { ...d, dyn: { ...d.dyn, ospf: undefined } }) },
  { words: ["no", "router", "rip"], modes: ["config"], kinds: ["l3"], run: (s, d) => ok(s, { ...d, dyn: { ...d.dyn, rip: undefined } }) },
  { words: ["network", "<ip>", "<wild>", "area", "<n>"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => {
    if (d.session.iface !== "ospf" || !d.dyn?.ospf) return fail(s, "% Invalid input detected at '^' marker.\n");
    if (!/^\d+$/.test(a[2]) || Number(a[2]) > 4294967295) return fail(s, "% Invalid input detected at '^' marker.\n");
    const ospf = d.dyn.ospf;
    if (ospf.networks.some((item) => item.network === a[0] && item.wildcard === a[1])) return ok(s, d);
    return ok(s, { ...d, dyn: { ...d.dyn, ospf: { ...ospf, networks: [...ospf.networks, { network: a[0], wildcard: a[1], area: a[2] }] } } });
  } },
  { words: ["no", "network", "<ip>", "<wild>", "area", "<n>"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => {
    const ospf = d.dyn?.ospf;
    if (d.session.iface !== "ospf" || !ospf) return fail(s, "% Invalid input detected at '^' marker.\n");
    return ok(s, { ...d, dyn: { ...d.dyn, ospf: { ...ospf, networks: ospf.networks.filter((item) => !(item.network === a[0] && item.wildcard === a[1])) } } });
  } },
  { words: ["network", "<ip>"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => {
    const rip = d.dyn?.rip;
    if (d.session.iface !== "rip" || !rip) return fail(s, "% Incomplete command.\n");
    return ok(s, rip.networks.includes(a[0]) ? d : { ...d, dyn: { ...d.dyn, rip: { ...rip, networks: [...rip.networks, a[0]] } } });
  } },
  { words: ["no", "network", "<ip>"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => {
    const rip = d.dyn?.rip;
    if (d.session.iface !== "rip" || !rip) return fail(s, "% Invalid input detected at '^' marker.\n");
    return ok(s, { ...d, dyn: { ...d.dyn, rip: { ...rip, networks: rip.networks.filter((item) => item !== a[0]) } } });
  } },
  { words: ["version", "<n>"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => {
    const rip = d.dyn?.rip;
    if (d.session.iface !== "rip" || !rip || (a[0] !== "1" && a[0] !== "2")) return fail(s, "% Invalid input detected at '^' marker.\n");
    return ok(s, { ...d, dyn: { ...d.dyn, rip: { ...rip, version: a[0] === "1" ? 1 : 2 } } });
  } },
  { words: ["passive-interface", "default"], modes: ["config-router"], kinds: ["l3"], run: (s, d) => {
    const ospf = d.dyn?.ospf;
    if (d.session.iface === "ospf" && ospf) return ok(s, { ...d, dyn: { ...d.dyn, ospf: { ...ospf, passiveDefault: true, passive: [], active: [] } } });
    const eigrp = d.dyn?.eigrp;
    if (d.session.iface === "eigrp" && eigrp) return ok(s, { ...d, dyn: { ...d.dyn, eigrp: { ...eigrp, passiveDefault: true, passive: [], active: [] } } });
    const rip = d.dyn?.rip;
    return d.session.iface === "rip" && rip ? ok(s, { ...d, dyn: { ...d.dyn, rip: { ...rip, passive: addressed(d).map((owner) => owner.port) } } }) : fail(s, "% Invalid input detected at '^' marker.\n");
  } },
  { words: ["passive-interface", "<if>"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => {
    const port = portFor(d, a[0]);
    const cfg = d.session.iface === "ospf" ? d.dyn?.ospf : d.session.iface === "eigrp" ? d.dyn?.eigrp : d.dyn?.rip;
    if (!port || !cfg) return fail(s, "% Invalid input detected at '^' marker.\n");
    if (d.session.iface === "ospf" && d.dyn?.ospf?.passiveDefault) return ok(s, { ...d, dyn: { ...d.dyn, ospf: { ...d.dyn.ospf, active: (d.dyn.ospf.active ?? []).filter((item) => item !== port) } } });
    if (d.session.iface === "eigrp" && d.dyn?.eigrp?.passiveDefault) return ok(s, { ...d, dyn: { ...d.dyn, eigrp: { ...d.dyn.eigrp, active: (d.dyn.eigrp.active ?? []).filter((item) => item !== port) } } });
    if (cfg.passive.includes(port)) return ok(s, d);
    return ok(s, { ...d, dyn: { ...d.dyn, [d.session.iface!]: { ...cfg, passive: [...cfg.passive, port] } } });
  } },
  { words: ["no", "passive-interface", "<if>"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => {
    const port = portFor(d, a[0]);
    const cfg = d.session.iface === "ospf" ? d.dyn?.ospf : d.session.iface === "eigrp" ? d.dyn?.eigrp : d.dyn?.rip;
    if (!port || !cfg) return fail(s, "% Invalid input detected at '^' marker.\n");
    if (d.session.iface === "ospf" && d.dyn?.ospf?.passiveDefault) return ok(s, { ...d, dyn: { ...d.dyn, ospf: { ...d.dyn.ospf, active: [...new Set([...(d.dyn.ospf.active ?? []), port])] } } });
    if (d.session.iface === "eigrp" && d.dyn?.eigrp?.passiveDefault) return ok(s, { ...d, dyn: { ...d.dyn, eigrp: { ...d.dyn.eigrp, active: [...new Set([...(d.dyn.eigrp.active ?? []), port])] } } });
    return ok(s, { ...d, dyn: { ...d.dyn, [d.session.iface!]: { ...cfg, passive: cfg.passive.filter((item) => item !== port) } } });
  } },
  { words: ["router-id", "<ip>"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => {
    const ospf = d.dyn?.ospf;
    if (d.session.iface !== "ospf" || !ospf) return fail(s, "% Invalid input detected at '^' marker.\n");
    return ok(s, { ...d, dyn: { ...d.dyn, ospf: { ...ospf, routerId: a[0] } } });
  } },
  { words: ["no", "router-id"], modes: ["config-router"], kinds: ["l3"], run: (s, d) => {
    const ospf = d.dyn?.ospf;
    return d.session.iface === "ospf" && ospf ? ok(s, { ...d, dyn: { ...d.dyn, ospf: { ...ospf, routerId: undefined } } }) : fail(s, "% Invalid input detected at '^' marker.\n");
  } },
  { words: ["auto-cost", "reference-bandwidth", "<big>"], modes: ["config-router"], kinds: ["l3"], run: (s, d, a) => {
    const ospf = d.dyn?.ospf;
    const value = Number(a[0]);
    if (d.session.iface !== "ospf" || !ospf || value < 1 || value > 4294967) return fail(s, "% Invalid input detected at '^' marker.\n");
    return ok(s, { ...d, dyn: { ...d.dyn, ospf: { ...ospf, refBw: value } } }, value < 100 ? undefined : "% OSPF: Reference bandwidth is changed.\n        Please ensure reference bandwidth is consistent across all routers.\n");
  } },
  { words: ["no", "auto-cost", "reference-bandwidth"], modes: ["config-router"], kinds: ["l3"], run: (s, d) => {
    const ospf = d.dyn?.ospf;
    return d.session.iface === "ospf" && ospf ? ok(s, { ...d, dyn: { ...d.dyn, ospf: { ...ospf, refBw: undefined } } }) : fail(s, "% Invalid input detected at '^' marker.\n");
  } },
  { words: ["mtu", "<n>"], modes: ["config-if"], kinds: ["l3"], run: (s, d, a) => setMtu(s, d, a[0]) },
  { words: ["ip", "mtu", "<n>"], modes: ["config-if"], kinds: ["l3"], run: (s, d, a) => setMtu(s, d, a[0]) },
  { words: ["no", "mtu"], modes: ["config-if"], kinds: ["l3"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { mtu: undefined })) },
  { words: ["no", "ip", "mtu"], modes: ["config-if"], kinds: ["l3"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { mtu: undefined })) },
  { words: ["ip", "ospf", "mtu-ignore"], modes: ["config-if"], kinds: ["l3"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { ospfMtuIgnore: true })) },
  { words: ["no", "ip", "ospf", "mtu-ignore"], modes: ["config-if"], kinds: ["l3"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { ospfMtuIgnore: undefined })) },
  { words: ["ip", "ospf", "hello-interval", "<n>"], modes: ["config-if"], kinds: ["l3"], run: (s, d, a) => ok(s, withIface(d, d.session.iface!, { ospfHello: Number(a[0]) })) },
  { words: ["ip", "ospf", "dead-interval", "<n>"], modes: ["config-if"], kinds: ["l3"], run: (s, d, a) => ok(s, withIface(d, d.session.iface!, { ospfDead: Number(a[0]) })) },
  { words: ["ip", "ospf", "cost", "<n>"], modes: ["config-if"], kinds: ["l3"], run: (s, d, a) => ok(s, withIface(d, d.session.iface!, { ospfCost: Number(a[0]) })) },
  { words: ["no", "ip", "ospf", "hello-interval"], modes: ["config-if"], kinds: ["l3"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { ospfHello: undefined })) },
  { words: ["no", "ip", "ospf", "dead-interval"], modes: ["config-if"], kinds: ["l3"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { ospfDead: undefined })) },
  { words: ["no", "ip", "ospf", "cost"], modes: ["config-if"], kinds: ["l3"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { ospfCost: undefined })) },
  // OSPF area types, summaries and authentication
  ...areaPatterns(),
  { words: ["ip", "ospf", "authentication"], modes: ["config-if"], kinds: ["l3"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { ospfAuth: "simple" })) },
  { words: ["ip", "ospf", "authentication", "message-digest"], modes: ["config-if"], kinds: ["l3"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { ospfAuth: "md5" })) },
  { words: ["ip", "ospf", "authentication", "null"], modes: ["config-if"], kinds: ["l3"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { ospfAuth: "none" })) },
  { words: ["no", "ip", "ospf", "authentication"], modes: ["config-if"], kinds: ["l3"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { ospfAuth: undefined })) },
  { words: ["ip", "ospf", "authentication-key", "<key>"], modes: ["config-if"], kinds: ["l3"], run: (s, d, a) => (a[0].length > 8 ? fail(s, "% Invalid input detected at '^' marker.\n") : ok(s, withIface(d, d.session.iface!, { ospfPassword: a[0] }))) },
  { words: ["no", "ip", "ospf", "authentication-key"], modes: ["config-if"], kinds: ["l3"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { ospfPassword: undefined })) },
  { words: ["ip", "ospf", "message-digest-key", "<n>", "md5", "<key>"], modes: ["config-if"], kinds: ["l3"], run: (s, d, a) => {
    const id = Number(a[0]);
    if (id < 1 || id > 255) return fail(s, BAD);
    const others = d.ifaces[d.session.iface!]?.ospfMd5 ?? [];
    return ok(s, withIface(d, d.session.iface!, { ospfMd5: [...others.filter((item) => item.id !== id), { id, key: a[1] }].sort((x, y) => x.id - y.id) }));
  } },
  { words: ["no", "ip", "ospf", "message-digest-key", "<n>"], modes: ["config-if"], kinds: ["l3"], run: (s, d, a) => {
    const others = d.ifaces[d.session.iface!]?.ospfMd5 ?? [];
    return ok(s, withIface(d, d.session.iface!, { ospfMd5: others.filter((item) => item.id !== Number(a[0])) }));
  } },
  { words: ["show", "ip", "ospf"], modes: SHOW, kinds: ["l3"], run: (s, d) => ({ state: s, output: showOspfAreas(s, d, routerId(d)), code: 0 }) },
  { words: ["show", "ip", "ospf", "database"], modes: SHOW, kinds: ["l3"], run: (s, d) => ({ state: s, output: showOspfDatabase(s, d), code: 0 }) },
  { words: ["show", "ip", "protocols"], modes: SHOW, kinds: ["l3"], run: (s, d) => ({ state: s, output: showProtocols(s, d) || "*** IP Routing is NSF aware ***\n", code: 0 }) },
  { words: ["show", "ip", "ospf", "neighbor"], modes: SHOW, kinds: ["l3"], run: (s, d) => ({ state: s, output: showOspfNeighbour(s, d), code: 0 }) },
  { words: ["show", "ip", "ospf", "interface", "brief"], modes: SHOW, kinds: ["l3"], run: (s, d) => ({ state: s, output: showOspfInterfaceBrief(s, d), code: 0 }) },
  { words: ["show", "ip", "ospf", "interface", "<if>"], modes: SHOW, kinds: ["l3"], run: (s, d, a) => {
    const port = portFor(d, a[0]);
    return port ? { state: s, output: showOspfInterface(s, d, port), code: 0 } : fail(s, "% Invalid input detected at '^' marker.\n");
  } },
  { words: ["show", "ip", "rip", "database"], modes: SHOW, kinds: ["l3"], run: (s, d) => ({ state: s, output: showRipDatabase(s, d), code: 0 }) },
  { words: ["show", "ip", "interface", "brief"], modes: SHOW, kinds: ["l3", "switch"], run: (s, d) => ({ state: s, output: showIpInterfaceBrief(s, d), code: 0 }) },
  { words: ["show", "ip", "route"], modes: SHOW, kinds: ["l3", "switch"], run: (s, d) => ({ state: s, output: showIpRoute(d, s), code: 0 }) },
  { words: ["show", "ip", "route", "static"], modes: SHOW, kinds: ["l3", "switch"], run: (s, d) => ({ state: s, output: showIpRoute(d, s, "static"), code: 0 }) },
  { words: ["show", "vrf"], modes: SHOW, kinds: ["l3"], run: (s, d) => ({ state: s, output: showVrf(d), code: 0 }) },
  { words: ["show", "ip", "vrf"], modes: SHOW, kinds: ["l3"], run: (s, d) => ({ state: s, output: showVrf(d), code: 0 }) },
  { words: ["show", "ip", "vrf", "interfaces"], modes: SHOW, kinds: ["l3"], run: (s, d) => ({ state: s, output: showIpVrfInterfaces(s, d), code: 0 }) },
  { words: ["show", "ip", "route", "vrf", "<name>"], modes: SHOW, kinds: ["l3"], run: (s, d, a) => ({ state: s, output: showIpRouteVrf(s, d, a[0]), code: 0 }) },
  { words: ["show", "ip", "route", "vrf", "<name>", "<ip>"], modes: SHOW, kinds: ["l3"], run: (s, d, a) => ({ state: s, output: showIpRouteVrf(s, d, a[0], a[1]), code: 0 }) },
  { words: ["show", "ip", "route", "<ip>"], modes: SHOW, kinds: ["l3", "switch"], run: (s, d, a) => ({ state: s, output: showRouteFor(d, s, a[0]), code: 0 }) },
  { words: ["ping", "<ip>"], modes: SHOW, kinds: ["l3", "switch"], run: (s, d, a) => iosPing(s, d, a[0]) },
  { words: ["ping", "vrf", "<name>", "<ip>"], modes: SHOW, kinds: ["l3"], run: (s, d, a) => iosPing(s, d, a[1], a[0]) },
  { words: ["ping", "vrf", "<name>", "<ip>", "source", "<ip>"], modes: SHOW, kinds: ["l3"], run: (s, d, a) => iosPing(s, d, a[1], a[0], a[2]) },
  { words: ["traceroute", "<ip>"], modes: SHOW, kinds: ["l3", "switch"], run: (s, d, a) => iosTrace(s, d, a[0]) },
  // IPv6 on routers and firewalls
  { words: ["ipv6", "unicast-routing"], modes: ["config"], kinds: ["l3"], run: (s, d) => ok(s, { ...d, ipv6Routing: true }) },
  { words: ["no", "ipv6", "unicast-routing"], modes: ["config"], kinds: ["l3"], run: (s, d) => ok(s, { ...d, ipv6Routing: false }) },
  { words: ["ipv6", "address", "<v6p>"], modes: ["config-if"], kinds: ["l3"], run: (s, d, a) => {
    const wanted = parsePrefix6(a[0])!;
    const port = d.session.iface!;
    for (const other of portsOf(d.kind)) {
      if (other === port) continue;
      const clash = (d.ifaces[other]?.ip6 ?? []).map(parsePrefix6).find((item) => item !== null && sameNet6(item.ip, wanted.ip, Math.min(item.length, wanted.length)));
      if (clash) return fail(s, `% ${upper(networkOf6(wanted.ip, wanted.length))}/${wanted.length} overlaps with ${other}\n`);
    }
    const text = `${formatIp6(wanted.ip)}/${wanted.length}`;
    const have = d.ifaces[port]?.ip6 ?? [];
    return ok(s, withIface(d, port, { ip6: have.includes(text) ? have : [...have, text] }));
  } },
  { words: ["no", "ipv6", "address", "<v6p>"], modes: ["config-if"], kinds: ["l3"], run: (s, d, a) => {
    const wanted = parsePrefix6(a[0])!;
    const text = `${formatIp6(wanted.ip)}/${wanted.length}`;
    return ok(s, withIface(d, d.session.iface!, { ip6: (d.ifaces[d.session.iface!]?.ip6 ?? []).filter((item) => item !== text) }));
  } },
  { words: ["ipv6", "nd", "ra", "suppress"], modes: ["config-if"], kinds: ["l3"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { raSuppress: true })) },
  { words: ["ipv6", "nd", "ra", "suppress", "all"], modes: ["config-if"], kinds: ["l3"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { raSuppress: true })) },
  { words: ["no", "ipv6", "nd", "ra", "suppress"], modes: ["config-if"], kinds: ["l3"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { raSuppress: false })) },
  { words: ["no", "ipv6", "nd", "ra", "suppress", "all"], modes: ["config-if"], kinds: ["l3"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { raSuppress: false })) },
  { words: ["show", "ipv6", "interface", "brief"], modes: SHOW, kinds: ["l3"], run: (s, d) => ({ state: s, output: showIpv6InterfaceBrief(s, d), code: 0 }) },
  { words: ["show", "ipv6", "route"], modes: SHOW, kinds: ["l3"], run: (s, d) => ({ state: s, output: showIpv6Route(s, d), code: 0 }) },
  { words: ["ping", "<v6>"], modes: SHOW, kinds: ["l3"], run: (s, d, a) => iosPing6(s, d, a[0]) },
  { words: ["ping", "ipv6", "<v6>"], modes: SHOW, kinds: ["l3"], run: (s, d, a) => iosPing6(s, d, a[0]) },
  // switches
  { words: ["ip", "routing"], modes: ["config"], kinds: ["switch"], run: (s, d) => ok(s, { ...d, ipRouting: true }) },
  { words: ["no", "ip", "routing"], modes: ["config"], kinds: ["switch"], run: (s, d) => ok(s, { ...d, ipRouting: false }) },
  { words: ["interface", "vlan", "<n>"], modes: ["config", "config-if", "config-vlan"], kinds: ["switch"], run: (s, d, a) => {
    const id = Number(a[0]);
    if (id < 1 || id > 4094) return fail(s, "% Invalid input detected at '^' marker.\n");
    const port = `Vlan${id}`;
    const have = d.ifaces[port] ?? { ip: "", mask: "", shutdown: true, mode: "access" as const, vlan: id };
    return ok(s, setSession({ ...d, ifaces: { ...d.ifaces, [port]: have } }, "config-if", port));
  } },
  { words: ["no", "interface", "vlan", "<n>"], modes: ["config"], kinds: ["switch"], run: (s, d, a) => {
    const ifaces = { ...d.ifaces };
    delete ifaces[`Vlan${Number(a[0])}`];
    return ok(s, { ...d, ifaces });
  } },
  { words: ["vlan", "<n>"], modes: ["config", "config-vlan"], kinds: ["switch"], run: (s, d, a) => {
    const id = Number(a[0]);
    if (id < 1 || id > 4094) return fail(s, "% Invalid input detected at '^' marker.\n");
    const known = d.vlans[a[0]];
    return ok(s, setSession({ ...d, vlans: { ...d.vlans, [a[0]]: known ?? `VLAN${a[0].padStart(4, "0")}` } }, "config-vlan", a[0]));
  } },
  { words: ["name", "<name>"], modes: ["config-vlan"], kinds: ["switch"], run: (s, d, a) => ok(s, { ...d, vlans: { ...d.vlans, [d.session.iface!]: a[0] } }) },
  { words: ["switchport", "mode", "access"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { mode: "access" })) },
  { words: ["switchport", "mode", "trunk"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { mode: "trunk" })) },
  { words: ["switchport", "mode", "dynamic", "auto"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { mode: "auto", nonegotiate: false })) },
  { words: ["switchport", "mode", "dynamic", "desirable"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { mode: "desirable", nonegotiate: false })) },
  { words: ["switchport", "nonegotiate"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => {
    const bad = d.session.iface!.split(",").find((port) => ["auto", "desirable"].includes(d.ifaces[port]?.mode));
    if (bad) return fail(s, `Command rejected: Conflict between 'nonegotiate' and 'dynamic' status on this interface: ${shortPort(bad)}\n`);
    return ok(s, withIface(d, d.session.iface!, { nonegotiate: true }));
  } },
  { words: ["no", "switchport", "nonegotiate"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { nonegotiate: false })) },
  { words: ["switchport", "trunk", "native", "vlan", "<n>"], modes: ["config-if"], kinds: ["switch"], run: (s, d, a) => {
    const id = Number(a[0]);
    if (id < 1 || id > 4094) return fail(s, "% Invalid input detected at '^' marker.\n");
    return ok(s, withIface(d, d.session.iface!, { native: id }));
  } },
  { words: ["no", "switchport", "trunk", "native", "vlan"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { native: undefined })) },
  { words: ["switchport", "trunk", "allowed", "vlan", "<vlans>"], modes: ["config-if"], kinds: ["switch"], run: (s, d, a) => setAllowed(s, d, () => parseVlanList(a[0])!) },
  { words: ["switchport", "trunk", "allowed", "vlan", "add", "<vlans>"], modes: ["config-if"], kinds: ["switch"], run: (s, d, a) => setAllowed(s, d, (now) => [...new Set([...now, ...parseVlanList(a[0])!])].sort((x, y) => x - y)) },
  { words: ["switchport", "trunk", "allowed", "vlan", "remove", "<vlans>"], modes: ["config-if"], kinds: ["switch"], run: (s, d, a) => setAllowed(s, d, (now) => now.filter((id) => !parseVlanList(a[0])!.includes(id))) },
  { words: ["switchport", "trunk", "allowed", "vlan", "except", "<vlans>"], modes: ["config-if"], kinds: ["switch"], run: (s, d, a) => setAllowed(s, d, () => ALL_VLANS.filter((id) => !parseVlanList(a[0])!.includes(id))) },
  { words: ["switchport", "trunk", "allowed", "vlan", "all"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => setAllowed(s, d, () => ALL_VLANS) },
  { words: ["switchport", "trunk", "allowed", "vlan", "none"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => setAllowed(s, d, () => []) },
  { words: ["no", "switchport", "trunk", "allowed", "vlan"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => setAllowed(s, d, () => ALL_VLANS) },
  { words: ["show", "interfaces", "trunk"], modes: SHOW, kinds: ["switch"], run: (s, d) => ({ state: s, output: showInterfacesTrunk(s, d), code: 0 }) },
  { words: ["show", "logging"], modes: SHOW, kinds: ["switch"], run: (s, d) => ({ state: s, output: showLogging(s, d), code: 0 }) },
  { words: ["switchport", "access", "vlan", "<n>"], modes: ["config-if"], kinds: ["switch"], run: (s, d, a) => {
    const id = Number(a[0]);
    if (id < 1 || id > 4094) return fail(s, "% Invalid input detected at '^' marker.\n");
    const created = d.vlans[a[0]] === undefined;
    const next = withIface({ ...d, vlans: created ? { ...d.vlans, [a[0]]: `VLAN${a[0].padStart(4, "0")}` } : d.vlans }, d.session.iface!, { vlan: id });
    return ok(s, next, created ? `% Access VLAN does not exist. Creating vlan ${a[0]}\n` : "");
  } },
  { words: ["switchport", "voice", "vlan", "<n>"], modes: ["config-if"], kinds: ["switch"], run: (s, d, a) => {
    const id = Number(a[0]);
    if (id < 1 || id > 4094) return fail(s, "% Invalid input detected at '^' marker.\n");
    return ok(s, withIface(d, d.session.iface!, { voiceVlan: id }));
  } },
  { words: ["no", "switchport", "voice", "vlan"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { voiceVlan: undefined })) },
  { words: ["show", "interfaces", "<if>", "switchport"], modes: SHOW, kinds: ["switch"], run: (s, d, a) => {
    const port = portFor(d, a[0]);
    return port ? { state: s, output: showSwitchport(s, d, port), code: 0 } : fail(s, "% Invalid input detected at '^' marker.\n");
  } },
  { words: ["copy", "running-config", "startup-config"], modes: ["privileged"], run: (s) => ({ state: s, output: "Destination filename [startup-config]? \nBuilding configuration...\n[OK]\n", code: 0 }) },
  { words: ["show", "vlan", "brief"], modes: SHOW, kinds: ["switch"], run: (s, d) => ({ state: s, output: showVlanBrief(s, d), code: 0 }) },
  { words: ["show", "interfaces", "status"], modes: SHOW, kinds: ["switch"], run: (s, d) => ({ state: s, output: showInterfacesStatus(s, d), code: 0 }) },
  // spanning tree
  { words: ["spanning-tree", "mode", "pvst"], modes: ["config"], kinds: ["switch"], run: (s, d) => ok(s, withStp(d, { mode: "pvst" })) },
  { words: ["spanning-tree", "mode", "rapid-pvst"], modes: ["config"], kinds: ["switch"], run: (s, d) => ok(s, withStp(d, { mode: "rapid-pvst" })) },
  { words: ["spanning-tree", "vlan", "<vlist>", "priority", "<n>"], modes: ["config"], kinds: ["switch"], run: (s, d, a) => {
    const ids = vlanList(a[0]);
    const value = Number(a[1]);
    if (!ids) return fail(s, "% Invalid input detected at '^' marker.\n");
    if (value % 4096 !== 0 || value > 61440) return fail(s, PRIORITY_HELP);
    return setPriority(s, d, ids, () => value);
  } },
  { words: ["spanning-tree", "vlan", "<vlist>", "root", "primary"], modes: ["config"], kinds: ["switch"], run: (s, d, a) => {
    const ids = vlanList(a[0]);
    return ids ? setPriority(s, d, ids, (id) => rootPriority(s, d, id, "primary")) : fail(s, "% Invalid input detected at '^' marker.\n");
  } },
  { words: ["spanning-tree", "vlan", "<vlist>", "root", "secondary"], modes: ["config"], kinds: ["switch"], run: (s, d, a) => {
    const ids = vlanList(a[0]);
    return ids ? setPriority(s, d, ids, () => 28672) : fail(s, "% Invalid input detected at '^' marker.\n");
  } },
  { words: ["no", "spanning-tree", "vlan", "<vlist>"], modes: ["config"], kinds: ["switch"], run: (s, d, a) => {
    const ids = vlanList(a[0]);
    return ids ? ok(s, withStp(d, { off: [...new Set([...(d.stp?.off ?? []), ...ids])].sort((x, y) => x - y) })) : fail(s, "% Invalid input detected at '^' marker.\n");
  } },
  { words: ["spanning-tree", "vlan", "<vlist>"], modes: ["config"], kinds: ["switch"], run: (s, d, a) => {
    const ids = vlanList(a[0]);
    return ids ? ok(s, withStp(d, { off: (d.stp?.off ?? []).filter((id) => !ids.includes(id)) })) : fail(s, "% Invalid input detected at '^' marker.\n");
  } },
  { words: ["spanning-tree", "portfast", "default"], modes: ["config"], kinds: ["switch"], run: (s, d) => ok(s, withStp(d, { portfastDefault: true })) },
  { words: ["no", "spanning-tree", "portfast", "default"], modes: ["config"], kinds: ["switch"], run: (s, d) => ok(s, withStp(d, { portfastDefault: false })) },
  { words: ["spanning-tree", "portfast", "bpduguard", "default"], modes: ["config"], kinds: ["switch"], run: (s, d) => ok(s, withStp(d, { bpduguardDefault: true })) },
  { words: ["no", "spanning-tree", "portfast", "bpduguard", "default"], modes: ["config"], kinds: ["switch"], run: (s, d) => ok(s, withStp(d, { bpduguardDefault: false })) },
  { words: ["spanning-tree", "portfast"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => {
    const first = d.session.iface!.split(",")[0];
    const warning = `%Warning: portfast should only be enabled on ports connected to a single\n host. Connecting hubs, concentrators, switches, bridges, etc... to this\n interface  when portfast is enabled, can cause temporary bridging loops.\n Use with CAUTION\n\n%Portfast has been configured on ${first} but will only\n have effect when the interface is in a non-trunking mode.\n`;
    return ok(s, withIface(d, d.session.iface!, { portfast: true }), warning);
  } },
  { words: ["no", "spanning-tree", "portfast"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { portfast: false })) },
  { words: ["spanning-tree", "bpduguard", "enable"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { bpduguard: true })) },
  { words: ["spanning-tree", "bpduguard", "disable"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { bpduguard: false })) },
  { words: ["no", "spanning-tree", "bpduguard"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { bpduguard: undefined })) },
  { words: ["no", "spanning-tree", "bpduguard", "enable"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { bpduguard: undefined })) },
  { words: ["spanning-tree", "guard", "root"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { guardRoot: true })) },
  { words: ["no", "spanning-tree", "guard"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { guardRoot: false })) },
  { words: ["spanning-tree", "cost", "<n>"], modes: ["config-if"], kinds: ["switch"], run: (s, d, a) => {
    const value = Number(a[0]);
    if (value < 1 || value > 200000000) return fail(s, "% Invalid input detected at '^' marker.\n");
    return ok(s, setCost(d, d.session.iface!, "*", value));
  } },
  { words: ["spanning-tree", "vlan", "<vlist>", "cost", "<n>"], modes: ["config-if"], kinds: ["switch"], run: (s, d, a) => {
    const ids = vlanList(a[0]);
    const value = Number(a[1]);
    if (!ids || value < 1 || value > 200000000) return fail(s, "% Invalid input detected at '^' marker.\n");
    return ok(s, ids.reduce((next, id) => setCost(next, d.session.iface!, String(id), value), d));
  } },
  { words: ["show", "spanning-tree"], modes: SHOW, kinds: ["switch"], run: (s, d) => ({ state: s, output: showSpanningTree(s, d), code: 0 }) },
  { words: ["show", "spanning-tree", "vlan", "<n>"], modes: SHOW, kinds: ["switch"], run: (s, d, a) => ({ state: s, output: showSpanningTreeVlan(s, d, Number(a[0])), code: 0 }) },
  { words: ["show", "spanning-tree", "summary"], modes: SHOW, kinds: ["switch"], run: (s, d) => ({ state: s, output: showSpanningTreeSummary(s, d), code: 0 }) },
  { words: ["show", "spanning-tree", "inconsistentports"], modes: SHOW, kinds: ["switch"], run: (s, d) => ({ state: s, output: showInconsistentPorts(s, d), code: 0 }) },
  { words: ["show", "interfaces", "status", "err-disabled"], modes: SHOW, kinds: ["switch"], run: (s, d) => ({ state: s, output: showInterfacesStatus(s, d, true), code: 0 }) },
  { words: ["show", "interfaces", "<if>"], modes: SHOW, kinds: ["switch", "l3"], run: (s, d, a) => {
    const port = portFor(d, a[0]);
    return port ? { state: s, output: showInterface(s, d, port), code: 0 } : fail(s, "% Invalid input detected at '^' marker.\n");
  } },
  // ---- layer 2 security (switches)
  { words: ["switchport", "port-security"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => {
    const refused = d.session.iface!.split(",").find((port) => (d.ifaces[port]?.mode ?? "access") !== "access");
    if (refused) return fail(s, `Command rejected: ${refused} is ${d.ifaces[refused].mode === "trunk" ? "a trunk" : "a dynamic"} port.\n`);
    return ok(s, mapIfaces(d, (cfg) => ({ psec: cfg.psec ?? { max: 1, violation: "shutdown", sticky: false, macs: [] } })));
  } },
  { words: ["no", "switchport", "port-security"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => ok(s, mapIfaces(d, () => ({ psec: undefined, psecErr: false }))) },
  { words: ["switchport", "port-security", "maximum", "<n>"], modes: ["config-if"], kinds: ["switch"], run: (s, d, a) => {
    const value = Number(a[0]);
    if (value < 1 || value > 4097) return fail(s, "% Invalid input detected at '^' marker.\n");
    const bad = d.session.iface!.split(",").find((port) => !d.ifaces[port]?.psec);
    if (bad) return fail(s, "% Port security is not enabled on this interface. Use switchport port-security first.\n");
    const tooMany = d.session.iface!.split(",").find((port) => d.ifaces[port].psec!.macs.length > value);
    if (tooMany) return fail(s, `% Cannot set the maximum below the ${d.ifaces[tooMany].psec!.macs.length} secured addresses already on ${tooMany}.\n`);
    return ok(s, mapIfaces(d, (cfg) => ({ psec: { ...cfg.psec!, max: value } })));
  } },
  { words: ["switchport", "port-security", "violation", "<word>"], modes: ["config-if"], kinds: ["switch"], run: (s, d, a) => {
    const mode = a[0].toLowerCase();
    if (mode !== "protect" && mode !== "restrict" && mode !== "shutdown") return fail(s, "% Invalid input detected at '^' marker.\n");
    if (d.session.iface!.split(",").some((port) => !d.ifaces[port]?.psec)) return fail(s, "% Port security is not enabled on this interface. Use switchport port-security first.\n");
    return ok(s, mapIfaces(d, (cfg) => ({ psec: { ...cfg.psec!, violation: mode } })));
  } },
  { words: ["switchport", "port-security", "mac-address", "sticky"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => {
    if (d.session.iface!.split(",").some((port) => !d.ifaces[port]?.psec)) return fail(s, "% Port security is not enabled on this interface. Use switchport port-security first.\n");
    return ok(s, mapIfaces(d, (cfg) => ({ psec: { ...cfg.psec!, sticky: true } })));
  } },
  { words: ["switchport", "port-security", "mac-address", "<mac>"], modes: ["config-if"], kinds: ["switch"], run: (s, d, a) => {
    if (d.session.iface!.split(",").some((port) => !d.ifaces[port]?.psec)) return fail(s, "% Port security is not enabled on this interface. Use switchport port-security first.\n");
    const mac = a[0].toLowerCase();
    const full = d.session.iface!.split(",").find((port) => d.ifaces[port].psec!.macs.length >= d.ifaces[port].psec!.max && !d.ifaces[port].psec!.macs.some((item) => item.mac === mac));
    if (full) return fail(s, "% Maximum number of secure MAC addresses reached on this interface. Raise the maximum first.\n");
    return ok(s, mapIfaces(d, (cfg) => ({ psec: { ...cfg.psec!, macs: [...cfg.psec!.macs.filter((item) => item.mac !== mac), { mac, sticky: false }] } })));
  } },
  { words: ["no", "switchport", "port-security", "mac-address", "<mac>"], modes: ["config-if"], kinds: ["switch"], run: (s, d, a) => ok(s, mapIfaces(d, (cfg) => (cfg.psec ? { psec: { ...cfg.psec, macs: cfg.psec.macs.filter((item) => item.mac !== a[0].toLowerCase()) } } : {}))) },
  { words: ["ip", "dhcp", "snooping"], modes: ["config"], kinds: ["switch"], run: (s, d) => ok(s, withSec(d, { snooping: true })) },
  { words: ["no", "ip", "dhcp", "snooping"], modes: ["config"], kinds: ["switch"], run: (s, d) => ok(s, withSec(d, { snooping: false })) },
  { words: ["ip", "dhcp", "snooping", "vlan", "<vlist>"], modes: ["config"], kinds: ["switch"], run: (s, d, a) => {
    const ids = vlanList(a[0]);
    return ids ? ok(s, withSec(d, { snoopVlans: [...new Set([...secOf(d).snoopVlans, ...ids])].sort((x, y) => x - y) })) : fail(s, "% Invalid input detected at '^' marker.\n");
  } },
  { words: ["no", "ip", "dhcp", "snooping", "vlan", "<vlist>"], modes: ["config"], kinds: ["switch"], run: (s, d, a) => {
    const ids = vlanList(a[0]);
    return ids ? ok(s, withSec(d, { snoopVlans: secOf(d).snoopVlans.filter((id) => !ids.includes(id)) })) : fail(s, "% Invalid input detected at '^' marker.\n");
  } },
  { words: ["ip", "dhcp", "snooping", "trust"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { dhcpTrust: true })) },
  { words: ["no", "ip", "dhcp", "snooping", "trust"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { dhcpTrust: false })) },
  { words: ["ip", "dhcp", "snooping", "limit", "rate", "<n>"], modes: ["config-if"], kinds: ["switch"], run: (s, d, a) => {
    const value = Number(a[0]);
    return value >= 1 && value <= 2048 ? ok(s, withIface(d, d.session.iface!, { dhcpRate: value })) : fail(s, "% Invalid input detected at '^' marker.\n");
  } },
  { words: ["ip", "arp", "inspection", "vlan", "<vlist>"], modes: ["config"], kinds: ["switch"], run: (s, d, a) => {
    const ids = vlanList(a[0]);
    return ids ? ok(s, withSec(d, { daiVlans: [...new Set([...secOf(d).daiVlans, ...ids])].sort((x, y) => x - y) })) : fail(s, "% Invalid input detected at '^' marker.\n");
  } },
  { words: ["no", "ip", "arp", "inspection", "vlan", "<vlist>"], modes: ["config"], kinds: ["switch"], run: (s, d, a) => {
    const ids = vlanList(a[0]);
    return ids ? ok(s, withSec(d, { daiVlans: secOf(d).daiVlans.filter((id) => !ids.includes(id)) })) : fail(s, "% Invalid input detected at '^' marker.\n");
  } },
  { words: ["ip", "arp", "inspection", "validate", "<word>"], modes: ["config"], kinds: ["switch"], run: (s, d, a) => ok(s, withSec(d, { validate: [a[0].toLowerCase()] })) },
  { words: ["ip", "arp", "inspection", "validate", "<word>", "<word>"], modes: ["config"], kinds: ["switch"], run: (s, d, a) => ok(s, withSec(d, { validate: a.map((word) => word.toLowerCase()) })) },
  { words: ["ip", "arp", "inspection", "validate", "<word>", "<word>", "<word>"], modes: ["config"], kinds: ["switch"], run: (s, d, a) => ok(s, withSec(d, { validate: a.map((word) => word.toLowerCase()) })) },
  { words: ["ip", "arp", "inspection", "trust"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { arpTrust: true })) },
  { words: ["no", "ip", "arp", "inspection", "trust"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { arpTrust: false })) },
  { words: ["arp", "access-list", "<name>"], modes: ["config"], kinds: ["switch"], run: (s, d, a) => {
    const sec = secOf(d);
    return ok(s, setSession(withSec(d, { arpAcls: { ...sec.arpAcls, [a[0]]: sec.arpAcls[a[0]] ?? [] } }), "config-arp-nac", a[0]));
  } },
  { words: ["permit", "ip", "host", "<ip>", "mac", "host", "<mac>"], modes: ["config-arp-nac"], kinds: ["switch"], run: (s, d, a) => {
    const name = d.session.iface!;
    const sec = secOf(d);
    const entries = (sec.arpAcls[name] ?? []).filter((entry) => entry.ip !== a[0]);
    return ok(s, withSec(d, { arpAcls: { ...sec.arpAcls, [name]: [...entries, { ip: a[0], mac: a[1].toLowerCase() }] } }));
  } },
  { words: ["ip", "arp", "inspection", "filter", "<name>", "vlan", "<vlist>"], modes: ["config"], kinds: ["switch"], run: (s, d, a) => {
    const ids = vlanList(a[1]);
    const sec = secOf(d);
    if (!ids) return fail(s, "% Invalid input detected at '^' marker.\n");
    if (!sec.arpAcls[a[0]]) return fail(s, `% ARP access list ${a[0]} does not exist. Create it with arp access-list ${a[0]} first.\n`);
    return ok(s, withSec(d, { arpFilters: { ...sec.arpFilters, ...Object.fromEntries(ids.map((id) => [String(id), a[0]])) } }));
  } },
  { words: ["storm-control", "broadcast", "level", "<dec>"], modes: ["config-if"], kinds: ["switch"], run: (s, d, a) => ok(s, mapIfaces(d, (cfg) => ({ storm: { ...cfg.storm, broadcast: Number(a[0]) } }))) },
  { words: ["storm-control", "multicast", "level", "<dec>"], modes: ["config-if"], kinds: ["switch"], run: (s, d, a) => ok(s, mapIfaces(d, (cfg) => ({ storm: { ...cfg.storm, multicast: Number(a[0]) } }))) },
  { words: ["storm-control", "action", "<word>"], modes: ["config-if"], kinds: ["switch"], run: (s, d, a) => {
    const action = a[0].toLowerCase();
    return action === "shutdown" || action === "trap" ? ok(s, mapIfaces(d, (cfg) => ({ storm: { ...cfg.storm, action } }))) : fail(s, "% Invalid input detected at '^' marker.\n");
  } },
  { words: ["show", "port-security"], modes: SHOW, kinds: ["switch"], run: (s, d) => ({ state: s, output: showPortSecurity(s, d), code: 0 }) },
  { words: ["show", "port-security", "address"], modes: SHOW, kinds: ["switch"], run: (s, d) => ({ state: s, output: showPortSecurityAddress(d), code: 0 }) },
  { words: ["show", "port-security", "interface", "<if>"], modes: SHOW, kinds: ["switch"], run: (s, d, a) => {
    const port = portFor(d, a[0]);
    return port ? { state: s, output: showPortSecurityInterface(s, d, port), code: 0 } : fail(s, "% Invalid input detected at '^' marker.\n");
  } },
  { words: ["show", "mac", "address-table"], modes: SHOW, kinds: ["switch"], run: (s, d) => ({ state: s, output: showMacAddressTable(s, d), code: 0 }) },
  { words: ["show", "ip", "dhcp", "snooping"], modes: SHOW, kinds: ["switch"], run: (s, d) => ({ state: s, output: showSnooping(d), code: 0 }) },
  { words: ["show", "ip", "dhcp", "snooping", "binding"], modes: SHOW, kinds: ["switch"], run: (s, d) => ({ state: s, output: showSnoopingBinding(s, d), code: 0 }) },
  { words: ["show", "ip", "arp", "inspection"], modes: SHOW, kinds: ["switch"], run: (s, d) => ({ state: s, output: showArpInspection(d), code: 0 }) },
  { words: ["show", "arp", "access-list"], modes: SHOW, kinds: ["switch"], run: (s, d) => ({ state: s, output: showArpAcl(d, null), code: 0 }) },
  { words: ["show", "storm-control"], modes: SHOW, kinds: ["switch"], run: (s, d) => ({ state: s, output: showStormControl(d), code: 0 }) },
  // link aggregation
  { words: ["interface", "port-channel", "<n>"], modes: ["config", "config-if", "config-vlan"], kinds: ["switch"], run: (s, d, a) => {
    const port = portFor(d, `po${a[0]}`);
    if (!port) return fail(s, "% Invalid input detected at '^' marker.\n");
    const made = d.ifaces[port] ? d : { ...d, ifaces: { ...d.ifaces, [port]: { ip: "", mask: "", shutdown: false, mode: "access" as const, vlan: 1 } } };
    return ok(s, setSession(made, "config-if", port));
  } },
  { words: ["channel-group", "<n>", "mode", "<word>"], modes: ["config-if"], kinds: ["switch"], run: (s, d, a) => {
    const group = Number(a[0]);
    const mode = a[1].toLowerCase();
    if (group < 1 || group > 8 || !["active", "passive", "on"].includes(mode)) return fail(s, "% Invalid input detected at '^' marker.\n");
    if (d.session.iface!.split(",").some((port) => port.startsWith("Port-channel"))) return fail(s, "% Invalid input detected at '^' marker.\n");
    const name = channelName(group);
    const made = d.ifaces[name] ? d : { ...d, ifaces: { ...d.ifaces, [name]: { ip: "", mask: "", shutdown: false, mode: "access" as const, vlan: 1 } } };
    return ok(s, withIface(made, d.session.iface!, { channel: { group, mode: mode as "active" | "passive" | "on" } }), d.ifaces[name] ? "" : `Creating a port-channel interface ${name}\n`);
  } },
  { words: ["no", "channel-group"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { channel: undefined })) },
  { words: ["speed", "<n>"], modes: ["config-if"], kinds: ["switch"], run: (s, d, a) => {
    const value = Number(a[0]);
    const bad = d.session.iface!.split(",").find((port) => port.startsWith("Port-channel") || value > defaultSpeed(port) || ![10, 100, 1000].includes(value));
    if (bad) return fail(s, "% Invalid input detected at '^' marker.\n");
    return ok(s, withIface(d, d.session.iface!, { speed: value }));
  } },
  { words: ["no", "speed"], modes: ["config-if"], kinds: ["switch"], run: (s, d) => ok(s, withIface(d, d.session.iface!, { speed: undefined })) },
  { words: ["port-channel", "load-balance", "<word>"], modes: ["config"], kinds: ["switch"], run: (s, d, a) => {
    const method = a[0].toLowerCase();
    if (!(METHODS as readonly string[]).includes(method)) return fail(s, "% Invalid input detected at '^' marker.\n");
    return ok(s, { ...d, lag: { ...(d.lag ?? {}), loadBalance: method } });
  } },
  { words: ["show", "etherchannel", "summary"], modes: SHOW, kinds: ["switch"], run: (s, d) => ({ state: s, output: showSummary(s, d), code: 0 }) },
  { words: ["show", "etherchannel", "load-balance"], modes: SHOW, kinds: ["switch"], run: (s, d) => ({ state: s, output: showLoadBalance(d), code: 0 }) },
  { words: ["show", "etherchannel", "<n>", "port-channel"], modes: SHOW, kinds: ["switch"], run: (s, d, a) => ({ state: s, output: showPortChannel(s, d, Number(a[0])), code: 0 }) },
  { words: ["show", "etherchannel", "<n>", "detail"], modes: SHOW, kinds: ["switch"], run: (s, d, a) => ({ state: s, output: showPortChannel(s, d, Number(a[0])), code: 0 }) },
  { words: ["show", "lacp", "neighbor"], modes: SHOW, kinds: ["switch"], run: (s, d) => ({ state: s, output: showLacpNeighbor(s, d), code: 0 }) },
  { words: ["test", "etherchannel", "load-balance", "interface", "port-channel", "<n>", "<word>", "<addr>", "<addr>"], modes: SHOW, kinds: ["switch"], run: (s, d, a) => testLoadBalance(s, d, Number(a[0]), a[1].toLowerCase(), a[2], a[3]) },
  { words: ["show", "processes", "cpu"], modes: SHOW, kinds: ["switch"], run: (s, d) => ({ state: s, output: showProcessesCpu(s, d), code: 0 }) },
];

/** `test etherchannel load-balance interface port-channel N ip|mac <source> <destination>`: which member the flow would use. */
function testLoadBalance(state: BuilderState, device: BDevice, number: number, kind: string, src: string, dst: string): CommandResult {
  const group = groupsOf(state, device).find((item) => item.group === number);
  if (!group) return fail(state, `% Port-channel${number} does not exist.\n`);
  const isIp = kind === "ip";
  const valid = (text: string) => (isIp ? parseIp(text) !== null : normaliseMac(text) !== null);
  if ((kind !== "ip" && kind !== "mac") || !valid(src) || !valid(dst)) return fail(state, "% Invalid input detected at '^' marker.\n");
  const method = methodOf(device);
  if (usesIp(method) !== isIp) return fail(state, `% The load-balance method on ${device.name} is ${method}, which hashes ${usesIp(method) ? "IP" : "MAC"} addresses. Test it with the ${usesIp(method) ? "ip" : "mac"} keyword.\n`);
  const port = selectMember(device, group, isIp ? "ip" : "mac", isIp ? src : normaliseMac(src)!, isIp ? dst : normaliseMac(dst)!);
  if (!port) return fail(state, `% Port-channel${number} has no bundled members.\n`);
  const probe = `lb|${device.id}|${number}|${method}|${src}|${dst}|${port}`;
  const next = { ...state, probes: [...(state.probes ?? []).filter((item) => item !== probe), probe].slice(-40) };
  return { state: next, output: `Would select ${shortPort(port)} of Po${number}\n`, code: 0 };
}

function matches(word: string, token: string, raw: string): string | null {
  const placeholder = PLACEHOLDERS[word];
  if (placeholder) return placeholder(raw);
  if (word === token) return word;
  if (/^\d+$/.test(token)) return null;
  return word.startsWith(token) ? word : null;
}

const POLICY = "POLICY";

/** The firewall's rule list: `access-list POLICY ...`, `no access-list POLICY line <n>` and `show access-list`. */
function runFirewallRules(state: BuilderState, device: BDevice, tokens: string[]): CommandResult | null {
  const lower = tokens.map((token) => token.toLowerCase());
  const rules = device.rules ?? [];
  if (lower[0] === "show" && (lower[1] === "access-list" || lower[1] === "access-lists") && SHOW.includes(device.session.mode)) {
    const rows = [`Standard rule list ${POLICY} (${rules.length} ${rules.length === 1 ? "rule" : "rules"}; traffic that matches no rule is dropped)`];
    rules.forEach((rule, index) => rows.push(`  ${index + 1} ${formatRule(rule)}`));
    if (!rules.length) rows.push("  (empty)");
    return { state, output: `${rows.join("\n")}\n`, code: 0 };
  }
  const configuring = device.session.mode === "config";
  if (lower[0] === "access-list" && configuring) {
    if (tokens.length < 2) return fail(state, "% Incomplete command.\n");
    if (tokens[1] !== POLICY) return fail(state, `% Rule list ${tokens[1]} does not exist here. This firewall uses the list ${POLICY}.\n`);
    const parsed = parseRule(tokens.slice(2));
    if ("error" in parsed) return fail(state, parsed.error);
    const text = formatRule(parsed.rule);
    if (rules.some((rule) => formatRule(rule) === text)) return ok(state, device, "% That rule is already in the list.\n");
    return ok(state, { ...device, rules: [...rules, parsed.rule] });
  }
  if (lower[0] === "no" && lower[1] === "access-list" && configuring) {
    if (tokens[2] !== POLICY || lower[3] !== "line" || !/^\d{1,3}$/.test(tokens[4] ?? "") || tokens.length !== 5) return fail(state, `% Usage: no access-list ${POLICY} line <number>\n`);
    const line = Number(tokens[4]);
    if (line < 1 || line > rules.length) return fail(state, `% There is no line ${line}. Use show access-list to see the numbers.\n`);
    return ok(state, { ...device, rules: rules.filter((_, index) => index !== line - 1) });
  }
  return null;
}

export function runIos(state: BuilderState, device: BDevice, line: string): CommandResult {
  const trimmed = line.trim();
  if (!trimmed) return { state, output: "", code: 0 };
  const kind = device.kind === "switch" ? "switch" : "l3";
  const tokens = trimmed.split(/\s+/);
  if (device.kind === "firewall") {
    const handled = runFirewallRules(state, device, tokens);
    if (handled) return handled;
  }
  const lower = tokens.map((token) => token.toLowerCase());
  let alive = patterns.filter((pattern) => pattern.modes.includes(device.session.mode) && (!pattern.kinds || pattern.kinds.includes(kind)));
  const chosen: string[] = [];
  const promptText = prompt(device);
  let offset = 0;
  for (let index = 0; index < tokens.length; index += 1) {
    const start = trimmed.indexOf(tokens[index], offset);
    offset = start + tokens[index].length;
    const fitting = alive.filter((pattern) => pattern.words.length > index && matches(pattern.words[index], lower[index], tokens[index]) !== null);
    if (fitting.length === 0) return fail(state, `${" ".repeat(promptText.length + start)}^\n% Invalid input detected at '^' marker.\n`);
    const exact = fitting.filter((pattern) => pattern.words[index] === lower[index] || PLACEHOLDERS[pattern.words[index]]);
    const pool = exact.length ? exact : fitting;
    if (!exact.length && new Set(pool.map((pattern) => pattern.words[index])).size > 1) return fail(state, `% Ambiguous command:  "${tokens.slice(0, index + 1).join(" ")}"\n`);
    chosen.push(matches(pool[0].words[index], lower[index], tokens[index])!);
    alive = pool;
  }
  const full = alive.filter((pattern) => pattern.words.length === tokens.length);
  if (!full.length) return fail(state, "% Incomplete command.\n");
  const pattern = full[0];
  const args = tokens.filter((_, index) => PLACEHOLDERS[pattern.words[index]]);
  return pattern.run(state, device, args);
}

export function runDeviceCommand(state: BuilderState, id: string, line: string): CommandResult {
  const device = state.devices.find((item) => item.id === id);
  if (!device) return { state, output: "", code: 1 };
  if (device.unmanaged) return { state, output: `${device.name} is an unmanaged switch. It has no command line and no spanning tree settings: it passes frames and BPDUs between its ports.\n`, code: 1 };
  const result = isHost(device.kind) ? runHost(state, device, line) : runIos(state, device, line);
  // A switch reacts by itself: sticky ports learn what is behind them and a violation shuts the port.
  const typing = !isHost(device.kind) && ["config", "config-if", "config-vlan", "config-arp-nac", "config-router", "config-route-map", "config-vrf"].includes(result.state.devices.find((item) => item.id === id)?.session.mode ?? "user");
  return { ...result, state: refreshSecurity(result.state, !typing) };
}
