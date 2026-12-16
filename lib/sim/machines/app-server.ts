import { lookup } from "../fs";
import type { MachineState } from "../types";
import { child } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const APP_SERVER_HOSTNAME = "HQ-APP01";
export const APP_SERVER_MACHINE_ID = "app-server";

// A new server that still has the Print Server role installed from testing.
export function createAppServer(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = APP_SERVER_HOSTNAME;
  state.env.COMPUTERNAME = APP_SERVER_HOSTNAME;
  for (const feature of state.features) if (feature.name === "Print-Services" || feature.name === "Print-Server") feature.installed = true;
  const root = lookup(state.fs, "C:\\").node;
  if (root) child(state, root, "C:\\IT", "directory");
  return state;
}

export const appServer = {
  id: APP_SERVER_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createAppServer,
};
