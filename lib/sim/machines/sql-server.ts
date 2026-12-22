import { defaultDefender, SIM_THREAT_MARKER } from "../defender";
import { GIB } from "../storage";
import { aclTemplate, P } from "../security";
import type { MachineState } from "../types";
import { child, createNode } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";
import { lookup } from "../fs";

export const SQL_SERVER_MACHINE_ID = "sql-endpoint-server";
export const PLANTED_THREAT_PATH = "C:\\Users\\Public\\Downloads\\invoice_1209.exe";

// SQL01, the database server, with Microsoft Defender Antivirus drifted from the company standard: real-time protection
// switched off "because the app was slow", tamper protection off, exclusions for all of C:\ and D:\Shares and for every
// .exe file, a quick scan every Monday at 10 AM, signatures a week old and no update interval. A simulated (harmless)
// threat sits in a public downloads folder that the C:\ exclusion hides from Defender.
export function createSqlServer(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = "SQL01";
  state.env.COMPUTERNAME = "SQL01";
  const root = createNode(state, null, "D:\\", "directory", { acl: aclTemplate("root").filter((item) => item.principal !== P.creatorOwner), inherit: false });
  state.fs.volumes.push({ letter: "D", fileSystem: "NTFS", label: "Data", total: 500 * GIB, used: 90 * GIB, rootId: root.id });
  const data = child(state, root, "D:\\SQLData", "directory");
  child(state, data, "D:\\SQLData\\Orders.mdf", "file", { content: "SQL data file" });
  child(state, data, "D:\\SQLData\\Orders_log.ldf", "file", { content: "SQL log file" });
  const shares = child(state, root, "D:\\Shares", "directory");
  child(state, shares, "D:\\Shares\\Readme.txt", "file", { content: "Shared reports" });
  child(state, root, "D:\\IT", "directory");
  const c = lookup(state.fs, "C:\\").node!;
  child(state, c, "C:\\IT", "directory");
  const downloads = lookup(state.fs, "C:\\Users\\Public\\Downloads").node ?? child(state, lookup(state.fs, "C:\\Users\\Public").node!, "C:\\Users\\Public\\Downloads", "directory");
  child(state, downloads, PLANTED_THREAT_PATH, "file", { content: `${SIM_THREAT_MARKER} ${"Trojan:Win32/Wacatac.B!ml"} (a harmless stand-in used by the simulation)` });

  const defender = defaultDefender();
  defender.realTime = false;
  defender.scanDay = 2;
  defender.scanTime = "10:00:00";
  defender.exclusionPath = ["C:\\", "D:\\Shares"];
  defender.exclusionExtension = [".exe"];
  defender.known = [PLANTED_THREAT_PATH.toLowerCase()];
  state.defender = defender;
  return state;
}

export const sqlServer = {
  id: SQL_SERVER_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createSqlServer,
};
