import { prefixToMask } from "./format";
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

export function canReach(state: MachineState, target: string) {
  const needle = target.trim().toLowerCase();
  if (state.adapters.some((adapter) => adapter.ipv4.toLowerCase() === needle)) return true;
  // On an office network, a device answers only when this machine has an address on its subnet.
  if (state.lan) return state.lan.peers.includes(needle) && state.adapters.some((adapter) => onSubnet(adapter, needle));
  return ALWAYS.has(needle);
}

export function ipconfigLines(state: MachineState, all: boolean) {
  const adapter = state.adapters[0];
  const lines = ["", "Windows IP Configuration", ""];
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

export function pingLines(target: string, ok: boolean) {
  const lines = ["", `Pinging ${target} with 32 bytes of data:`];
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
