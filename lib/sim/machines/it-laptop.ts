import { createFleet } from "../fleet";
import { lookup } from "../fs";
import type { MachineState } from "../types";
import { child } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const IT_LAPTOP_HOSTNAME = "IT-LAPTOP01";
export const IT_LAPTOP_MACHINE_ID = "it-laptop";

// The technician's laptop. The six office PCs are reached through its Firmware Setup window,
// which stands in for walking to each PC and pressing the firmware key at power-on.
export function createItLaptop(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = IT_LAPTOP_HOSTNAME;
  state.env.COMPUTERNAME = IT_LAPTOP_HOSTNAME;
  state.fleet = createFleet();
  const root = lookup(state.fs, "C:\\").node;
  if (root) child(state, root, "C:\\IT", "directory");
  return state;
}

export const itLaptop = {
  id: IT_LAPTOP_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createItLaptop,
};
