import type { MachineState } from "../types";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const FLOOR3_PRINTERS = [
  { name: "PRN-F3-01", clientId: "00-11-22-33-44-55", ip: "10.20.33.120" },
  { name: "PRN-F3-02", clientId: "00-11-22-33-44-56", ip: "10.20.33.121" },
  { name: "PRN-F3-03", clientId: "00-11-22-33-44-57", ip: "10.20.33.122" },
];

// HQ-DC02: a domain member with the DHCP Server role installed and authorized, and no scopes yet. Its partner HQ-DC01 is
// already an authorized DHCP server.
export function createDhcpServer(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = "HQ-DC02";
  state.env.COMPUTERNAME = "HQ-DC02";
  state.domain = "harborline.local";
  const adapter = state.adapters[0];
  adapter.dhcp = false;
  adapter.dnsFromDhcp = false;
  adapter.ipv4 = "10.20.30.11";
  adapter.gateway = "10.20.30.1";
  adapter.dns = ["10.20.30.10", "10.20.30.11"];
  adapter.lease = { ipv4: "10.20.30.11", prefix: 24, gateway: "10.20.30.1", dns: ["10.20.30.10", "10.20.30.11"] };
  const feature = state.features.find((item) => item.name === "DHCP");
  if (feature) feature.installed = true;
  state.lan = { peers: ["10.20.30.1", "10.20.30.10"] };
  state.dhcp = { authorized: true, scopes: [], failovers: [] };
  return state;
}

export const dhcpServer = {
  id: "dhcp-server",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createDhcpServer,
};
