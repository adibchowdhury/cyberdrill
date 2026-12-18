import { defaultAccounts } from "../accounts";
import { lookup } from "../fs";
import type { MachineState } from "../types";
import { child } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const HQ_FS02_HOSTNAME = "HQ-FS02";
export const HQ_FS02_MACHINE_ID = "hq-fs02";

export const HIRES_CSV = [
  "FullName,Username,Department",
  "Ana Torres,atorres,Sales",
  "Ben Okoye,bokoye,Finance",
  "Dev Patel,dpatel,Marketing",
  "Grace White,gwhite,Finance",
  "Chloe Martin,cmartin,Operations",
  "Eli Brooks,ebrooks,Sales",
].join("\r\n");

// The hires whose rows are fine, and the two whose rows are not: Marketing is not a group on this
// server, and gwhite already has an account.
export const GOOD_HIRES = ["atorres", "bokoye", "cmartin", "ebrooks"];
export const BAD_HIRES = ["dpatel", "gwhite"];

// A file server that has no onboarding script yet: scripts are blocked by the execution policy, the
// department groups exist, and a list of new hires waits in C:\Scripts.
export function createHqFs02(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = HQ_FS02_HOSTNAME;
  state.env.COMPUTERNAME = HQ_FS02_HOSTNAME;
  state.accounts = defaultAccounts([{ name: "gwhite", rid: 1001, fullName: "Grace White", description: "Finance", enabled: true, passwordLength: 14 }]);
  state.accounts.groups.push(
    { name: "Sales", description: "Sales department", members: [] },
    { name: "Finance", description: "Finance department", members: ["gwhite"] },
    { name: "Operations", description: "Operations department", members: [] },
  );
  state.fs.principals.push(
    { name: "gwhite", kind: "user", members: [] },
    { name: "Sales", kind: "group", members: [] },
    { name: "Finance", kind: "group", members: ["gwhite"] },
    { name: "Operations", kind: "group", members: [] },
  );
  const root = lookup(state.fs, "C:\\").node;
  if (root) {
    const scripts = child(state, root, "C:\\Scripts", "directory");
    child(state, scripts, "C:\\Scripts\\hires.csv", "file", { content: HIRES_CSV });
    // People browse to their folder from here, so every signed-in user can read what the folders inherit.
    child(state, root, "C:\\Homes", "directory", {
      explicit: [{ principal: "NT AUTHORITY\\Authenticated Users", access: "Allow", rights: ["ReadAndExecute"], thisFolder: true, subfolders: true, files: true, inheritOnly: false, inherited: false }],
    });
  }
  state.scripting = { policy: "Restricted", runs: 0, whatIfRuns: 0 };
  return state;
}

export const hqFs02 = {
  id: HQ_FS02_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createHqFs02,
};
