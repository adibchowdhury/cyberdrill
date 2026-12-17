import { createInstallState, SETUP_HOSTNAME } from "../install";
import type { MachineState } from "../types";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const NEW_PC_MACHINE_ID = "new-pc";

// A new PC with a blank drive, started from the Windows installation media. Windows Setup is its console;
// the rest of the desktop stands in for the installed Windows that the learner finishes setting up.
export function createNewPc(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = SETUP_HOSTNAME;
  state.env.COMPUTERNAME = SETUP_HOSTNAME;
  state.install = createInstallState();
  return state;
}

export const newPc = {
  id: NEW_PC_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createNewPc,
};
