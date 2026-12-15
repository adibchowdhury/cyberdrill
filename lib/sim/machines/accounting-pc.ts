import { defaultAccounts } from "../accounts";
import { lookup } from "../fs";
import type { MachineState } from "../types";
import { child } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const ACCOUNTING_PC_HOSTNAME = "ACCT-PC01";
export const ACCOUNTING_PC_MACHINE_ID = "accounting-pc";

export const LEDGER_KEY = "HKLM:\\SOFTWARE\\Harborline\\LedgerApp";

// What the key holds before the learner touches it. The rollback file has to bring these back.
export const LEDGER_ORIGINAL: Record<string, string | number> = {
  InstallDir: "C:\\Program Files\\Harborline\\Ledger",
  Version: "4.2.1",
  AutoSaveMinutes: 10,
  ExportMode: 0,
};

export function createAccountingPc(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = ACCOUNTING_PC_HOSTNAME;
  state.env.COMPUTERNAME = ACCOUNTING_PC_HOSTNAME;
  state.accounts = defaultAccounts([{ name: "ngomez", rid: 1001, fullName: "Nina Gomez", description: "Accounts Payable", enabled: true, passwordLength: 14 }]);
  state.registry[LEDGER_KEY] = { ...LEDGER_ORIGINAL };
  state.registry[`${LEDGER_KEY}\\Updates`] = { Channel: "stable", CheckDays: 7 };
  state.registry["HKLM:\\SOFTWARE\\Harborline\\Licensing"] = { Seats: 3 };
  state.registry["HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion"] = { ProductName: "Windows 11 Pro", CurrentBuild: "26100" };
  const root = lookup(state.fs, "C:\\").node;
  if (root) child(state, root, "C:\\Backup", "directory");
  return state;
}

export const accountingPc = {
  id: ACCOUNTING_PC_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createAccountingPc,
};
