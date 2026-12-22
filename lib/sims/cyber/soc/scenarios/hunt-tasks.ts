import { clock } from "../query";
import type { LogEvent } from "../types";

/** Northwind Freight Ltd. A hunt through scheduled task creation (Security 4698) and process creation (4688). */
export const SUSPECT_TASK = "OneDriveSyncHelper";
export const SUSPECT_HOST = "APP-07";
export const SUSPECT_ACCOUNT = "jlee";
export const OWNED_TASK = "Cleanup_Temp_Files";
export const OWNED_HOST = "HR-APP-01";
export const OWNED_ACCOUNT = "jordan.admin";

const PS = "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe";
let nextId = 1;
const h = (hours: number, minutes = 0, seconds = 0) => hours * 3600 + minutes * 60 + seconds;

function task(date: string, ts: number, host: string, creator: string, name: string, program: string, args = ""): LogEvent {
  return {
    id: nextId++,
    ts,
    source: "windows_security",
    host,
    fields: { event_id: "4698", user: creator, src_ip: "", logon_type: "", process: program, task: name },
    raw: `${date} ${clock(ts)} ${host} Security 4698 A scheduled task was created. Account: ${creator}. Task name: ${name}. Action: ${program}${args ? ` ${args}` : ""}`,
  };
}
function proc(date: string, ts: number, host: string, user: string, image: string, parent: string, command: string): LogEvent {
  return {
    id: nextId++,
    ts,
    source: "windows_security",
    host,
    fields: { event_id: "4688", user, src_ip: "", logon_type: "", process: image, parent },
    raw: `${date} ${clock(ts)} ${host} Security 4688 New process: ${image}. Parent: ${parent}. Account: ${user}. Command line: ${command}`,
  };
}

function build(): LogEvent[] {
  nextId = 1;
  const events: LogEvent[] = [];
  const fleet = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => `${prefix}-${String(i + 1).padStart(2, "0")}`);
  fleet("FS", 8).forEach((host, i) => events.push(task(`Nov ${17 + (i % 6)}`, h(1, 5 + i, 12), host, "svc-backup", "BackupNightly", "C:\\Program Files\\BackupAgent\\run.exe")));
  fleet("DB", 8).forEach((host, i) => events.push(task(`Nov ${18 + (i % 5)}`, h(3, 10 + i, 40), host, "SYSTEM", "AVUpdate", "C:\\Program Files\\AVSuite\\update.exe")));
  fleet("WEB", 6).forEach((host, i) => events.push(task(`Dec ${2 + (i % 4)}`, h(22, 30 + i, 8), host, "svc-patching", "PatchWindow", "C:\\Windows\\System32\\patchtool.exe")));
  events.push(task("Dec 9", h(14, 22, 31), OWNED_HOST, OWNED_ACCOUNT, OWNED_TASK, PS, "-File D:\\Tools\\cleanup.ps1"));
  events.push(task("Dec 12", h(2, 14, 7), SUSPECT_HOST, SUSPECT_ACCOUNT, SUSPECT_TASK, PS, "-NoP -W Hidden -enc SQBFAFgAIAAoAEcAZQB0AC0AUAByAG8AYwBlAHMAcwApAA=="));
  // What the suspect task ran when it fired the next night.
  events.push(proc("Dec 13", h(2, 14, 7) + 1, SUSPECT_HOST, SUSPECT_ACCOUNT, PS, "C:\\Windows\\System32\\svchost.exe", "powershell.exe -NoP -W Hidden -enc SQBFAFgAIAAoAEcAZQB0AC0AUAByAG8AYwBlAHMAcwApAA=="));
  events.push(proc("Dec 13", h(2, 14, 9), SUSPECT_HOST, SUSPECT_ACCOUNT, "C:\\Windows\\System32\\whoami.exe", PS, "whoami.exe /all"));
  events.push(proc("Dec 13", h(2, 14, 12), SUSPECT_HOST, SUSPECT_ACCOUNT, "C:\\Windows\\System32\\net.exe", PS, "net.exe group \"Domain Admins\" /domain"));
  events.push(proc("Dec 13", h(1, 5, 14), "FS-01", "svc-backup", "C:\\Program Files\\BackupAgent\\run.exe", "C:\\Windows\\System32\\svchost.exe", "run.exe --nightly"));
  events.sort((a, b) => a.ts - b.ts);
  return events.map((event, index) => ({ ...event, id: index + 1 }));
}

export const HUNT_EVENTS = build();

export const HUNT_ASSETS = [
  { ip: "10.20.1.30", name: "Vendor report REP-2026-120", note: "Attackers are creating scheduled tasks to survive reboots (ATT&CK T1053.005 Scheduled Task). Scope for the hunt: the Windows servers, one day of time." },
  { ip: "10.20.1.31", name: "Data coverage", note: "Security 4698 (task created) is collected from 80 of the 120 servers. On the other 40 the audit policy Other Object Access Events is off, so those servers show nothing for task creation. The Task Scheduler Operational log is off and not collected. Process creation (4688) is collected from all 120 servers. In this lab the SIEM holds a sample of the 80 servers that log 4698." },
  { ip: "10.20.1.32", name: "Baseline", note: "Known tasks: BackupNightly (backup service account), AVUpdate (SYSTEM), PatchWindow (patching service account). Anything else needs an owner." },
  { ip: "10.20.30.80", name: "HR-APP-01", note: "Owner reply: jordan.admin created Cleanup_Temp_Files last week to clear old export files; the script lives in D:\\Tools." },
  { ip: "10.20.30.81", name: "APP-07", note: "Application server. Its owner knows nothing about the OneDriveSyncHelper task." },
];
