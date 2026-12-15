import { defaultAccounts } from "../accounts";
import { lookup } from "../fs";
import { OLD_EXPENSETRACK } from "../software";
import type { InstalledProgram, MachineState } from "../types";
import { child } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const FINANCE_PC_HOSTNAME = "FIN-PC01";
export const FINANCE_PC_MACHINE_ID = "finance-pc";
export const FINANCE_REMOTE_PCS = ["FIN-PC02", "FIN-PC03"];

function edge(): InstalledProgram {
  return { name: "Microsoft Edge", version: "131.0.2903.112", publisher: "Microsoft Corporation", code: null, provider: "Programs", wingetId: "Microsoft.Edge", interactive: false };
}

const NOTES = ["ExpenseTrack rollout - Finance", "Installers are on \\\\FIN-PC01\\Deploy.", "ExpenseTrack-3.2.msi is the new version. The old 2.4.1 package is in the Archive folder.", ""].join("\r\n");

// The Finance pilot PC. ExpenseTrack 2.4.1 is installed on it and on FIN-PC02. FIN-PC03 is a new PC
// with no copy yet. The installers are in C:\Deploy, shared as \\FIN-PC01\Deploy.
export function createFinancePc(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = FINANCE_PC_HOSTNAME;
  state.env.COMPUTERNAME = FINANCE_PC_HOSTNAME;
  state.accounts = defaultAccounts([{ name: "ohaddad", rid: 1001, fullName: "Omar Haddad", description: "Finance Lead", enabled: true, passwordLength: 14 }]);
  const root = lookup(state.fs, "C:\\").node;
  if (root) {
    const deploy = child(state, root, "C:\\Deploy", "directory");
    child(state, deploy, "C:\\Deploy\\ExpenseTrack-3.2.msi", "file", { content: "MSI package: ExpenseTrack 3.2.0 (simulated)\r\n" });
    child(state, deploy, "C:\\Deploy\\finance-pcs.txt", "file", { content: ["FIN-PC01", "FIN-PC02", "FIN-PC03", ""].join("\r\n") });
    child(state, deploy, "C:\\Deploy\\README.txt", "file", { content: NOTES });
    const archive = child(state, deploy, "C:\\Deploy\\Archive", "directory");
    child(state, archive, "C:\\Deploy\\Archive\\ExpenseTrack-2.4.1.msi", "file", { content: "MSI package: ExpenseTrack 2.4.1 (simulated)\r\n" });
  }
  state.software = {
    programs: [edge(), { ...OLD_EXPENSETRACK }],
    pcs: [
      { name: "FIN-PC02", programs: [edge(), { ...OLD_EXPENSETRACK }], staged: [] },
      { name: "FIN-PC03", programs: [edge()], staged: [] },
    ],
    remote: null,
    verified: [],
  };
  return state;
}

export const financePc = {
  id: FINANCE_PC_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createFinancePc,
};
