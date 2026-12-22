import { DAY_MS, ensureDir, writeFile } from "../sqlcommon";
import { defaultSql } from "../sqlserver";
import { GIB } from "../storage";
import { aclTemplate, P } from "../security";
import type { MachineState, SqlBackupSet } from "../types";
import { child, createNode } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const SQL_SERVER_HOSTNAME = "HQ-SQL01";
export const SQL_SERVER_MACHINE_ID = "sql-server";

// Old backup files the vendor's trial left in the backup folder: how many days old each was when the project started.
export const SQL_TRIAL_AGES = [40, 22, 3];
export const trialFileName = (days: number, now: number) => {
  const date = new Date(now - days * DAY_MS);
  return `Ledger_trial_${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, "0")}${String(date.getUTCDate()).padStart(2, "0")}.bak`;
};

// HQ-SQL01: a new member server with SQL Server 2022 setup on the E: media, a D: volume for backups and test restores, and
// nothing installed. The vendor's trial left old backup files in D:\SQLBackup and a firewall rule that opens port 1433 to everyone.
export function createSqlServer(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = SQL_SERVER_HOSTNAME;
  state.env.COMPUTERNAME = SQL_SERVER_HOSTNAME;
  state.domain = "corp.local";
  const fs = state.fs;

  const dataRoot = createNode(state, null, "D:\\", "directory", { acl: aclTemplate("root").filter((item) => item.principal !== P.creatorOwner), inherit: false });
  fs.volumes.push({ letter: "D", fileSystem: "NTFS", label: "Data", total: 500 * GIB, used: 40 * GIB, rootId: dataRoot.id });
  child(state, dataRoot, "D:\\SQLTest", "directory");
  child(state, dataRoot, "D:\\SQLBackup", "directory");

  const media = createNode(state, null, "E:\\", "directory", { acl: aclTemplate("root").filter((item) => item.principal !== P.creatorOwner), inherit: false });
  fs.volumes.push({ letter: "E", fileSystem: "NTFS", label: "SQL2022_ENU", total: 4 * GIB, used: 4 * GIB, rootId: media.id });
  child(state, media, "E:\\setup.exe", "file", { content: "SQL Server 2022 setup" });
  child(state, media, "E:\\README.txt", "file", { content: "SQL Server 2022 Standard Edition installation media. Run setup.exe from this drive." });

  state.sql = defaultSql();
  const now = Date.now();
  for (const days of SQL_TRIAL_AGES) {
    const time = new Date(now - days * DAY_MS).toISOString();
    const set: SqlBackupSet = { database: "LedgerTrial", type: "FULL", time, checksum: false, compressed: true, recovery: "SIMPLE", files: [{ logical: "LedgerTrial", physical: "C:\\Trial\\LedgerTrial.mdf" }, { logical: "LedgerTrial_log", physical: "C:\\Trial\\LedgerTrial_log.ldf" }], sizeMb: 80, users: [], tables: [] };
    const path = `D:\\SQLBackup\\${trialFileName(days, now)}`;
    writeFile(state, path, JSON.stringify({ hl: "sqlbackup", sets: [set] }), time, 24 * 1024 * 1024);
    state.sql.seeds.push({ path, written: time });
  }
  ensureDir(state, "D:\\SQLBackup");
  return state;
}

export const sqlServer = {
  id: SQL_SERVER_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createSqlServer,
};
