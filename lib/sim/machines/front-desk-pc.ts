import { defaultAccounts } from "../accounts";
import type { MachineState } from "../types";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const FRONT_DESK_HOSTNAME = "FRONTDESK-PC";
export const FRONT_DESK_MACHINE_ID = "front-desk-pc";

export function createFrontDeskPc(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = FRONT_DESK_HOSTNAME;
  state.env.COMPUTERNAME = FRONT_DESK_HOSTNAME;
  state.accounts = defaultAccounts([{ name: "gkim", rid: 1001, fullName: "Grace Kim", description: "Office Manager", enabled: true, passwordLength: 14 }]);
  state.registry["HKLM:\\SOFTWARE\\Microsoft\\Policies\\LAPS"] = { BackupDirectory: 0 };
  return state;
}

export const frontDeskPc = {
  id: FRONT_DESK_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createFrontDeskPc,
};
