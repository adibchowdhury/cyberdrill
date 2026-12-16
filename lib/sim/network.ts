import { prefixToMask } from "./format";
import { networkDown } from "./drivers";
import type { Adapter, MachineState } from "./types";

const ALWAYS = new Set(["10.0.10.1", "10.0.10.10", "10.0.10.11"]);

function toInt(address: string) {
  const parts = address.split(".").map(Number);
  return (((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3]) >>> 0;
}

function onSubnet(adapter: Adapter, address: string) {
  if (!adapter.ipv4 || adapter.prefix < 1 || !/^\d+\.\d+\.\d+\.\d+$/.test(address)) return false;
  const mask = (0xffffffff << (32 - adapter.prefix)) >>> 0;
  return (toInt(adapter.ipv4) & mask) === (toInt(address) & mask);
}

function gatewayWorks(state: MachineState, adapter: Adapter) {
  return Boolean(adapter.gateway) && onSubnet(adapter, adapter.gateway) && Boolean(state.lan?.peers.includes(adapter.gateway));
}

export function canReach(state: MachineState, target: string) {
  const needle = target.trim().toLowerCase();
  if (networkDown(state)) return false;
  if (needle === "127.0.0.1" || needle === "localhost") return true;
  if (state.adapters.some((adapter) => adapter.ipv4.toLowerCase() === needle)) return true;
  // On an office network, a device answers only when this machine has an address on its subnet.
  if (state.lan) {
    if (state.lan.peers.includes(needle) && state.adapters.some((adapter) => onSubnet(adapter, needle))) return true;
    // Devices on other subnets answer only through a default gateway that answers.
    if (state.lan.routed?.includes(needle)) return state.adapters.some((adapter) => !onSubnet(adapter, needle) && gatewayWorks(state, adapter));
    return false;
  }
  return ALWAYS.has(needle);
}

const IPV4 = /^\d+\.\d+\.\d+\.\d+$/;

export type Resolved = { ok: true; address: string; fqdn: string; external: boolean } | { ok: false; reason: "timeout" | "missing" };

// Resolves a name through the first DNS server that answers. Only machines with a name list resolve names.
export function resolveName(state: MachineState, name: string, server?: string): Resolved {
  const names = state.lan?.names;
  const adapter = state.adapters[0];
  const servers = server ? [server] : adapter.dns;
  if (!names || !servers.some((item) => canReach(state, item))) return { ok: false, reason: "timeout" };
  const needle = name.trim().toLowerCase().replace(/\.$/, "");
  const key = Object.keys(names).find((item) => item === needle || item.startsWith(`${needle}.`));
  if (!key) return { ok: false, reason: "missing" };
  return { ok: true, address: names[key].address, fqdn: key, external: Boolean(names[key].external) };
}

// Ping, including name lookup and the "Destination host unreachable" replies a broken gateway gives.
export function pingHost(state: MachineState, target: string) {
  if (!state.lan?.names) return pingLines(target, canReach(state, target));
  let address = target;
  let display = target;
  if (!IPV4.test(target)) {
    const found = resolveName(state, target);
    if (!found.ok) return ["", `Ping request could not find host ${target}. Please check the name and try again.`];
    address = found.address;
    display = `${found.fqdn} [${found.address}]`;
  }
  if (!canReach(state, address) && state.lan.routed?.includes(address)) {
    const local = state.adapters[0].ipv4;
    return [
      "",
      `Pinging ${display} with 32 bytes of data:`,
      ...Array.from({ length: 4 }, () => `Reply from ${local}: Destination host unreachable.`),
      "",
      `Ping statistics for ${address}:`,
      "    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),",
    ];
  }
  return pingLines(address, canReach(state, address), display);
}

export function tracertLines(state: MachineState, args: string[]) {
  const target = args.filter((item) => !item.startsWith("-") && !item.startsWith("/"))[0];
  if (!target) return ["", "Usage: tracert [-d] [-h maximum_hops] [-j host-list] [-w timeout] [-R] [-S srcaddr] [-4] [-6] target_name"];
  let address = target;
  let header = `Tracing route to ${target} over a maximum of 30 hops`;
  if (state.lan?.names && !IPV4.test(target)) {
    const found = resolveName(state, target);
    if (!found.ok) return [`Unable to resolve target system name ${target}.`];
    address = found.address;
    header = `Tracing route to ${found.fqdn} [${found.address}]\nover a maximum of 30 hops:`;
  }
  const adapter = state.adapters[0];
  const lines = ["", ...header.split("\n"), ""];
  const hop = (n: number, ip: string) => `${String(n).padStart(3)}    <1 ms    <1 ms    <1 ms  ${ip}`;
  if (canReach(state, address)) {
    if (state.lan?.routed?.includes(address)) lines.push(hop(1, adapter.gateway));
    lines.push(state.lan?.routed?.includes(address) ? hop(2, address).replace(/<1 ms/g, " 1 ms") : hop(1, address));
    lines.push("", "Trace complete.");
  } else if (state.lan?.routed?.includes(address)) {
    lines.push(`${String(1).padStart(3)}  ${adapter.ipv4}  reports: Destination host unreachable.`, "", "Trace complete.");
  } else {
    for (let n = 1; n <= 30; n += 1) lines.push(`${String(n).padStart(3)}     *        *        *     Request timed out.`);
    lines.push("", "Trace complete.");
  }
  return lines;
}

export function nslookupLines(state: MachineState, args: string[]) {
  const [name, server] = args.filter((item) => !item.startsWith("-") && !item.startsWith("/"));
  if (!name) return ["Interactive nslookup is not supported in this simulation. Give a name, for example: nslookup hq-fs01"];
  const adapter = state.adapters[0];
  const dns = server ?? adapter.dns[0] ?? "";
  if (!state.lan?.names) return [`*** Can't find server name for address ${dns}: No response from server`];
  const timedOut = ["DNS request timed out.", "    timeout was 2 seconds."];
  if (!canReach(state, dns)) {
    return [...timedOut, "Server:  UnKnown", `Address:  ${dns}`, "", ...timedOut, ...timedOut, "*** Request to UnKnown timed-out"];
  }
  const serverName = state.lan.dnsNames?.[dns] ?? "UnKnown";
  const head = ["Server:  " + serverName, `Address:  ${dns}`, ""];
  if (IPV4.test(name)) {
    const found = Object.entries(state.lan.names).find(([, item]) => item.address === name);
    if (!found) return [...head, `*** ${serverName} can't find ${name}: Non-existent domain`];
    return [...head, `Name:    ${found[0]}`, `Address:  ${name}`, ""];
  }
  const found = resolveName(state, name, dns);
  if (!found.ok) return [...head, `*** ${serverName} can't find ${name}: Non-existent domain`];
  return [...head, ...(found.external ? ["Non-authoritative answer:"] : []), `Name:    ${found.fqdn}`, `Address:  ${found.address}`, ""];
}

const PORT_NAMES: Record<number, string> = { 135: "epmap", 445: "microsoft-ds", 5985: "wsman" };

export function netstatLines(state: MachineState, args: string[]) {
  const letters = args.filter((item) => /^[-/][a-z]+$/i.test(item)).join("").replace(/[-/]/g, "").toLowerCase();
  if (letters.includes("r") || letters.includes("b")) return ["netstat -r and -b are not supported in this simulation. Use ipconfig to see the default gateway."];
  const all = letters.includes("a");
  const numeric = letters.includes("n");
  const pid = letters.includes("o");
  const adapter = state.adapters[0];
  const label = (host: string, port: number) => {
    if (numeric) return `${host}:${port}`;
    const shown = host === "0.0.0.0" ? "0.0.0.0" : host === adapter.ipv4 ? state.hostname : (Object.entries(state.lan?.names ?? {}).find(([, item]) => item.address === host)?.[0].split(".")[0] ?? host);
    return `${shown}:${PORT_NAMES[port] && host !== "0.0.0.0" ? PORT_NAMES[port] : port}`;
  };
  const row = (local: string, foreign: string, status: string, id: number) => `  TCP    ${local.padEnd(23)}${foreign.padEnd(23)}${pid ? status.padEnd(16) + id : status}`;
  const lines = ["", "Active Connections", "", `  Proto  ${"Local Address".padEnd(23)}${"Foreign Address".padEnd(23)}${pid ? "State".padEnd(16) + "PID" : "State"}`];
  const connections = (state.lan?.sessions ?? []).map((item) => {
    const connected = canReach(state, item.foreign);
    return row(label(adapter.ipv4, item.localPort), label(item.foreign, item.port), connected ? "ESTABLISHED" : "SYN_SENT", item.pid);
  });
  if (all) {
    for (const [port, id] of [[135, 984], [445, 4], [5985, 4]] as const) lines.push(row(label("0.0.0.0", port), label("0.0.0.0", 0), "LISTENING", id));
  }
  lines.push(...connections);
  lines.push("");
  return lines;
}

export function ipconfigLines(state: MachineState, all: boolean) {
  const adapter = state.adapters[0];
  const lines = ["", "Windows IP Configuration", ""];
  if (networkDown(state)) return lines;
  if (all) {
    lines.push(
      `   Host Name . . . . . . . . . . . . : ${state.hostname}`,
      "   Primary Dns Suffix  . . . . . . . : ",
      "   Node Type . . . . . . . . . . . . : Hybrid",
      "   IP Routing Enabled. . . . . . . . : No",
      "   WINS Proxy Enabled. . . . . . . . : No",
      "",
    );
  }
  lines.push(`Ethernet adapter ${adapter.alias}:`, "");
  lines.push(`   Connection-specific DNS Suffix  . : ${adapter.suffix}`);
  if (all) {
    lines.push(
      `   Description . . . . . . . . . . . : ${adapter.description}`,
      `   Physical Address. . . . . . . . . : ${adapter.mac}`,
      `   DHCP Enabled. . . . . . . . . . . : ${adapter.dhcp ? "Yes" : "No"}`,
    );
  }
  if (adapter.ipv4) {
    lines.push(`   IPv4 Address. . . . . . . . . . . : ${adapter.ipv4}`);
    lines.push(`   Subnet Mask . . . . . . . . . . . : ${prefixToMask(adapter.prefix)}`);
  }
  lines.push(`   Default Gateway . . . . . . . . . : ${adapter.gateway}`);
  if (all) {
    adapter.dns.forEach((server, index) => {
      lines.push(index === 0 ? `   DNS Servers . . . . . . . . . . . : ${server}` : `                                       ${server}`);
    });
  }
  lines.push("");
  return lines;
}

export function netshLines(state: MachineState) {
  const adapter = state.adapters[0];
  const label = adapter.dnsFromDhcp ? "DNS servers configured through DHCP" : "Statically Configured DNS Servers";
  const lines = [
    `Configuration for interface "${adapter.alias}"`,
    `    DHCP enabled:                         ${adapter.dhcp ? "Yes" : "No"}`,
    `    IP Address:                           ${adapter.ipv4 || "none"}`,
    `    Subnet Prefix:                        ${networkAddress(adapter)} (mask ${prefixToMask(adapter.prefix)})`,
    `    Default Gateway:                      ${adapter.gateway || "none"}`,
    "    Gateway Metric:                       256",
    "    InterfaceMetric:                      25",
  ];
  adapter.dns.forEach((server, index) => {
    lines.push(index === 0 ? `    ${label}:  ${server}` : `                                          ${server}`);
  });
  lines.push("    Register with which suffix:           Primary only", "");
  return lines;
}

function networkAddress(adapter: Adapter) {
  if (!adapter.ipv4) return `0.0.0.0/${adapter.prefix}`;
  const parts = adapter.ipv4.split(".").map(Number);
  const ip = (((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3]) >>> 0;
  const mask = adapter.prefix <= 0 ? 0 : (0xffffffff << (32 - adapter.prefix)) >>> 0;
  const network = (ip & mask) >>> 0;
  const octets = [24, 16, 8, 0].map((shift) => (network >>> shift) & 255);
  return `${octets.join(".")}/${adapter.prefix}`;
}

export function pingLines(target: string, ok: boolean, display = target) {
  const lines = ["", `Pinging ${display} with 32 bytes of data:`];
  if (ok) {
    lines.push(
      `Reply from ${target}: bytes=32 time<1ms TTL=128`,
      `Reply from ${target}: bytes=32 time=1ms TTL=128`,
      `Reply from ${target}: bytes=32 time<1ms TTL=128`,
      `Reply from ${target}: bytes=32 time=1ms TTL=128`,
      "",
      `Ping statistics for ${target}:`,
      "    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),",
      "Approximate round trip times in milli-seconds:",
      "    Minimum = 0ms, Maximum = 1ms, Average = 0ms",
    );
  } else {
    lines.push(
      "Request timed out.",
      "Request timed out.",
      "Request timed out.",
      "Request timed out.",
      "",
      `Ping statistics for ${target}:`,
      "    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),",
    );
  }
  return lines;
}
