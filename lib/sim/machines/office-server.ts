import { lookup } from "../fs";
import type { MachineState } from "../types";
import { child } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const OFFICE_SERVER_HOSTNAME = "HQ-FS01";
export const OFFICE_SERVER_MACHINE_ID = "office-server";

// The office is moving from 10.0.10.0/24 to 10.20.30.0/24. The server still has its old static address.
export function createOfficeServer(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = OFFICE_SERVER_HOSTNAME;
  state.env.COMPUTERNAME = OFFICE_SERVER_HOSTNAME;
  const adapter = state.adapters[0];
  adapter.dhcp = false;
  adapter.dnsFromDhcp = false;
  adapter.ipv4 = "10.0.10.20";
  adapter.gateway = "10.0.10.1";
  adapter.dns = ["10.0.10.10", "10.0.10.11"];
  // Devices on the new network answer ping once the server has an address there.
  state.lan = { peers: ["10.20.30.1", "10.20.30.10", "10.20.30.11", "10.0.10.1", "10.0.10.10", "10.0.10.11"] };
  const root = lookup(state.fs, "C:\\").node;
  if (root) child(state, root, "C:\\IT", "directory");
  return state;
}

export const officeServer = {
  id: OFFICE_SERVER_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createOfficeServer,
};
