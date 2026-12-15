import type { MachineState } from "../types";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const LEDGER_SERVER_HOSTNAME = "FIN-APP01";
export const LEDGER_SERVER_MACHINE_ID = "ledger-server";
export const LEDGER_ACCOUNT = "svc-ledger";
export const LEDGER_ACCOUNT_PASSWORD = "Ledg3r!Sync26";

// The finance application server. LedgerSync is listed before LedgerDB, so without a declared
// dependency the system tries to start it first and it exits with error 1067.
export function createLedgerServer(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = LEDGER_SERVER_HOSTNAME;
  state.env.COMPUTERNAME = LEDGER_SERVER_HOSTNAME;
  state.localAccounts = { [LEDGER_ACCOUNT]: LEDGER_ACCOUNT_PASSWORD };
  state.services.push(
    {
      name: "LedgerSync",
      displayName: "Ledger Sync",
      status: "Stopped",
      startup: "Manual",
      binaryPath: "\"C:\\Program Files\\Ledger\\LedgerSync.exe\"",
      account: ".\\svc-ledger-old",
      needsRunning: ["LedgerDB"],
      exitCode: 0,
    },
    {
      name: "LedgerDB",
      displayName: "Ledger Database",
      status: "Stopped",
      startup: "Manual",
      binaryPath: "\"C:\\Program Files\\Ledger\\LedgerDB.exe\" --service",
      account: "NT AUTHORITY\\NetworkService",
      exitCode: 0,
    },
  );
  return state;
}

export const ledgerServer = {
  id: LEDGER_SERVER_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createLedgerServer,
};
