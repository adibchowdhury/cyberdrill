import { defaultAuditPolicy } from "../audit";
import { lookup } from "../fs";
import type { AuditState, MachineState, SecurityEvent } from "../types";
import { child, createFileServer } from "./file-server";
import { windowsServer2025 } from "./windows-server-2025";

export const AUDIT_FILE_SERVER_ID = "audit-file-server";
export const PAYROLL_PATH = "D:\\Finance\\Payroll";
export const CULPRIT_LOGON_ID = "0x5A3F21";
export const CULPRIT_ADDRESS = "10.20.4.37";

// The most recent 02:00 UTC that is at least an hour old: the night the files changed.
function lastNight(now: Date) {
  const night = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 2, 0, 0));
  if (night.getTime() > now.getTime() - 60 * 60 * 1000) night.setUTCDate(night.getUTCDate() - 1);
  return night;
}

// FS01 the morning after: files in D:\Finance\Payroll changed overnight. File auditing was half set up (Success only,
// Write and Delete on Payroll for Everyone), so the log holds the evidence, mixed in with ordinary sign-ins. Someone
// at 10.20.4.37 guessed lee's password, then signed in as priya over Remote Desktop and changed the files.
export function createAuditFileServer(now = new Date()): MachineState {
  const state = createFileServer();
  const finance = lookup(state.fs, "D:\\Finance").node!;
  const payroll = child(state, finance, PAYROLL_PATH, "directory");
  child(state, payroll, `${PAYROLL_PATH}\\December-payroll.xlsx`, "file", { content: "December payroll run, revised" });
  child(state, payroll, `${PAYROLL_PATH}\\Bank-details.xlsx`, "file", { content: "Employee bank details" });
  const c = lookup(state.fs, "C:\\").node!;
  child(state, c, "C:\\Evidence", "directory");

  const night = lastNight(now);
  const at = (hours: number, minutes: number, seconds: number, dayOffset = 0) => new Date(night.getTime() + dayOffset * 86400000 + ((hours - 2) * 60 + minutes) * 60000 + seconds * 1000).toISOString();
  const logon = (time: string, account: string, logonId: string, type: string, workstation: string, address: string): SecurityEvent => ({ id: 4624, time, fields: { Account: account, Domain: "FS01", LogonId: logonId, LogonType: type, Workstation: workstation, Address: address, Port: `49${logonId.slice(-3)}` } });
  const touch = (time: string, account: string, logonId: string, file: string, deleted: boolean, handle: string): SecurityEvent[] => {
    const fields = { Account: account, Domain: "FS01", LogonId: logonId, ObjectName: file, Handle: handle };
    const first: SecurityEvent = { id: 4663, time, fields: { ...fields, Accesses: deleted ? "DELETE" : "WriteData (or AddFile)", Mask: deleted ? "0x10000" : "0x2" } };
    return deleted ? [first, { id: 4660, time, fields }] : [first];
  };
  const events: SecurityEvent[] = [
    logon(at(14, 0, 0, -1), "lee", "0x3E91A2", "2", "FS01", "-"),
    ...touch(at(14, 5, 0, -1), "lee", "0x3E91A2", `${PAYROLL_PATH}\\December-payroll.xlsx`, false, "0x2a4"),
    { id: 4634, time: at(14, 40, 0, -1), fields: { Account: "lee", Domain: "FS01", LogonId: "0x3E91A2", LogonType: "2" } },
    logon(at(2, 0, 0), "dan", "0x5A2C90", "3", "FIN-WS05", "10.20.4.52"),
    { id: 4625, time: at(2, 8, 11), fields: { Account: "lee", Domain: "FS01", LogonType: "10", Workstation: "FIN-WS03", Address: CULPRIT_ADDRESS } },
    { id: 4625, time: at(2, 8, 49), fields: { Account: "lee", Domain: "FS01", LogonType: "10", Workstation: "FIN-WS03", Address: CULPRIT_ADDRESS } },
    { id: 4625, time: at(2, 9, 30), fields: { Account: "lee", Domain: "FS01", LogonType: "10", Workstation: "FIN-WS03", Address: CULPRIT_ADDRESS } },
    logon(at(2, 11, 42), "priya", CULPRIT_LOGON_ID, "10", "FIN-WS03", CULPRIT_ADDRESS),
    ...touch(at(2, 14, 8), "priya", CULPRIT_LOGON_ID, `${PAYROLL_PATH}\\December-payroll.xlsx`, false, "0x3b8"),
    ...touch(at(2, 14, 31), "priya", CULPRIT_LOGON_ID, `${PAYROLL_PATH}\\Bank-details.xlsx`, false, "0x3c4"),
    ...touch(at(2, 15, 21), "priya", CULPRIT_LOGON_ID, `${PAYROLL_PATH}\\Payroll-Bonuses-Q4.xlsx`, true, "0x3d0"),
    { id: 4634, time: at(2, 17, 2), fields: { Account: "priya", Domain: "FS01", LogonId: CULPRIT_LOGON_ID, LogonType: "10" } },
    logon(at(2, 55, 0), "svc-backup", "0x5B1D44", "4", "FS01", "-"),
  ];
  const policy = defaultAuditPolicy();
  policy["File System"] = { success: true, failure: false };
  policy["User Account Management"] = { success: true, failure: false };
  policy["Security Group Management"] = { success: false, failure: false };
  const audit: AuditState = {
    policy,
    sacl: [{ path: PAYROLL_PATH, rules: [{ principal: "Everyone", rights: ["Write", "Delete"], inheritance: ["ContainerInherit", "ObjectInherit"], type: "Success" }] }],
    events,
    logMaxBytes: 20 * 1024 * 1024,
    cleared: false,
    queried: [],
    exports: [],
    vars: {},
  };
  state.audit = audit;
  return state;
}

export const auditFileServer = {
  id: AUDIT_FILE_SERVER_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: () => createAuditFileServer(),
};
