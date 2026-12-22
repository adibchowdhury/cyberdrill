import { defaultRecovery, RECOVERY_HOSTNAME, seedRecoveryDrives } from "../recovery";
import type { MachineState } from "../types";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const FAILED_SERVER_HOSTNAME = "MININT-4F2K9";
export const FAILED_SERVER_MACHINE_ID = "failed-server";

// HQ-APP01 after its system drive died: the replacement drive is empty and the server is booted from the Windows Server
// installation media into the recovery environment (a temporary name, no domain). The data drives D: and E: are healthy and the
// backup disk F: holds two nightly system backups. The restored server comes back as HQ-APP01 with its old settings.
export function createFailedServer(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = FAILED_SERVER_HOSTNAME;
  state.env.COMPUTERNAME = FAILED_SERVER_HOSTNAME;
  state.domain = "";
  seedRecoveryDrives(state);
  state.recovery = defaultRecovery();
  return state;
}

export const failedServer = {
  id: FAILED_SERVER_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createFailedServer,
};

export { RECOVERY_HOSTNAME };
