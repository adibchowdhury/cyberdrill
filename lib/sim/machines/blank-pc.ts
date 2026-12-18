import { createSetup } from "../setup";
import type { MachineState } from "../types";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const BLANK_PC_MACHINE_ID = "blank-pc";

// A new PC with a blank drive. Windows Setup runs first; the desktop appears once first-run setup is finished.
export function createBlankPc(): MachineState {
  const state = createWindowsServer2025();
  state.setup = createSetup();
  return state;
}

export const blankPc = {
  id: BLANK_PC_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createBlankPc,
};
