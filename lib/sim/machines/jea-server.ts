import { lookup } from "../fs";
import type { MachineState } from "../types";
import { child } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const JEA_SERVER_HOSTNAME = "SRV01";
export const JEA_SERVER_MACHINE_ID = "jea-server";

// The unsafe draft a colleague started. It hands the help desk a shell and Invoke-Expression.
export const DRAFT_ROLE = [
  "@{",
  "    VisibleCmdlets = 'Restart-Service', 'Unlock-ADAccount', 'Set-ADAccountPassword'",
  "    VisibleExternalCommands = 'C:\\Windows\\System32\\cmd.exe'",
  "    VisibleFunctions = 'Invoke-Expression'",
  "}",
  "",
].join("\r\n");

// SRV01: the file and print server. The help desk keeps asking for domain admin rights to restart the
// print spooler, unlock accounts and reset passwords, and no endpoint exists for them yet.
export function createJeaServer(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = JEA_SERVER_HOSTNAME;
  state.env.COMPUTERNAME = JEA_SERVER_HOSTNAME;
  state.domain = "corp.harborline.example";
  const root = lookup(state.fs, "C:\\").node;
  if (root) {
    const drafts = child(state, root, "C:\\JEA", "directory");
    child(state, drafts, "C:\\JEA\\Draft-HelpDesk.psrc", "file", { content: DRAFT_ROLE });
  }
  state.jea = {
    groups: {
      "CORP\\HelpDesk": ["CORP\\jsmith", "CORP\\apatel"],
      "CORP\\Domain Admins": ["CORP\\Administrator"],
    },
    accounts: [
      { name: "lchen", locked: true, passwordResets: 0 },
      { name: "mortiz", locked: false, passwordResets: 0 },
    ],
    endpoints: [],
    session: null,
    log: [],
  };
  return state;
}

export const jeaServer = {
  id: JEA_SERVER_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createJeaServer,
};
