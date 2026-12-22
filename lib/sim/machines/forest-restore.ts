import { lookup } from "../fs";
import type { ForestDomain, MachineState } from "../types";
import { child } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";
import { KRBTGT_ORIGINAL } from "../forest";

export const BACKUP_RECENT = "12/18/2026-02:00";
export const BACKUP_CLEAN = "12/09/2026-02:00";
export const BACKUP_OLD = "11/11/2026-02:00";

const DRAFT = `RECOVERY PLAN DRAFT (found during last year's rehearsal)
1. Restore DC02 and EMEA-DC02 from backup onto the production network so users can reconnect quickly.
2. Reset krbtgt once in each domain, then reset it again straight away.
3. Seize the roles on the restored domain controllers only after the old holders are confirmed gone.
4. Promote fresh domain controllers.
5. Rehearse once and keep the plan in the file share on the forest.
`;

function domain(name: string, root: boolean, host: string, dcs: ForestDomain["dcs"], roles: ForestDomain["roles"]): ForestDomain {
  return { name, root, host, restoredFrom: null, restoredIsolated: false, dcs, roles, krbtgtResets: 0, waited: 0, rushed: false, passwordLastSet: KRBTGT_ORIGINAL };
}

// DC02 on an isolated recovery network after ransomware encrypted every domain controller of contoso.com and its child
// domain emea.contoso.com. The network adapter is still connected to the production network; nothing is restored yet.
export function createForestRestore(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = "DC02";
  state.env.COMPUTERNAME = "DC02";
  state.forest = {
    nicEnabled: true,
    backups: [
      { id: BACKUP_RECENT, ageDays: 3, clean: false },
      { id: BACKUP_CLEAN, ageDays: 12, clean: true },
      { id: BACKUP_OLD, ageDays: 40, clean: true },
    ],
    domains: [
      domain(
        "contoso.com",
        true,
        "DC02",
        [
          { name: "DC01", ip: "10.20.1.11", gc: true },
          { name: "DC02", ip: "10.20.1.12", gc: true },
          { name: "DC03", ip: "10.20.1.13", gc: true },
        ],
        { PDCEmulator: "DC01", RIDMaster: "DC01", InfrastructureMaster: "DC01", SchemaMaster: "DC01", DomainNamingMaster: "DC01" },
      ),
      domain(
        "emea.contoso.com",
        false,
        "EMEA-DC02",
        [
          { name: "EMEA-DC01", ip: "10.30.1.11", gc: true },
          { name: "EMEA-DC02", ip: "10.30.1.12", gc: true },
          { name: "EMEA-DC03", ip: "10.30.1.13", gc: true },
        ],
        { PDCEmulator: "EMEA-DC01", RIDMaster: "EMEA-DC01", InfrastructureMaster: "EMEA-DC01" },
      ),
    ],
  };
  const root = lookup(state.fs, "C:\\").node;
  if (root) {
    const folder = child(state, root, "C:\\Recovery", "directory");
    child(state, folder, "C:\\Recovery\\plan-draft.txt", "file", { content: DRAFT });
  }
  return state;
}

export const forestRestore = {
  id: "forest-restore",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createForestRestore,
};
