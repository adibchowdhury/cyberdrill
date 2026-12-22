import { defaultBackup, snapshotTree, versionOf } from "../backup";
import { GIB } from "../storage";
import { aclTemplate, P } from "../security";
import type { MachineState } from "../types";
import { child, createFileServer, createNode } from "./file-server";
import { windowsServer2025 } from "./windows-server-2025";

export const BACKUP_SERVER_MACHINE_ID = "backup-file-server";

const at = (day: number) => `2026-12-${String(day).padStart(2, "0")}T21:00:00.000Z`;

// FS01 after the Finance\Budgets folder was deleted: the file server's D: volume, a backup volume (E:) with three backups
// on it, Windows Server Backup not installed, no scheduled backup and no shadow copies. The 12/16 backup holds an older
// budget file, the 12/17 backup is the last one with the folder, and the 12/18 backup ran after the deletion.
export function createBackupServer(): MachineState {
  const state = createFileServer();
  state.features.push({ name: "Windows-Server-Backup", displayName: "Windows Server Backup", installed: false, depth: 0 });
  const before = (content: string) => {
    const copy = structuredClone(state);
    const file = copy.fs.nodes[copy.fs.index["d:\\finance\\budgets\\fy2026-budget.xlsx"]];
    file.content = content;
    return snapshotTree(copy, "D:\\");
  };
  const full16 = before("FY2026 budget draft (first version)");
  const full17 = before("FY2026 budget draft (approved by finance, December)");

  // Delete D:\Finance\Budgets and everything under it, and put the approved content back in the live tree's other files.
  const doomed = Object.values(state.fs.nodes).filter((node) => /^d:\\finance\\budgets(\\|$)/i.test(Object.keys(state.fs.index).find((key) => state.fs.index[key] === node.id) ?? ""));
  for (const node of doomed) {
    delete state.fs.nodes[node.id];
    for (const [key, id] of Object.entries(state.fs.index)) if (id === node.id) delete state.fs.index[key];
  }
  const afterDelete = snapshotTree(state, "D:\\");

  const root = createNode(state, null, "E:\\", "directory", { acl: aclTemplate("root").filter((item) => item.principal !== P.creatorOwner), inherit: false });
  state.fs.volumes.push({ letter: "E", fileSystem: "NTFS", label: "Backup", total: 1000 * GIB, used: 120 * GIB, rootId: root.id });
  const d = state.fs.nodes[state.fs.index["d:\\"]];
  child(state, d, "D:\\IT", "directory");
  state.backup = defaultBackup();
  state.backup.sets = [
    { version: versionOf(at(16)), time: at(16), target: "E:", volumes: ["D:"], items: full16 },
    { version: versionOf(at(17)), time: at(17), target: "E:", volumes: ["D:"], items: full17 },
    { version: versionOf(at(18)), time: at(18), target: "E:", volumes: ["D:"], items: afterDelete },
  ];
  return state;
}

export const backupServer = {
  id: BACKUP_SERVER_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createBackupServer,
};
