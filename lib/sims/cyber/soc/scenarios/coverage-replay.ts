import { clock } from "../query";
import type { LogEvent } from "../types";

/** Northwind Dental Group. Lab replay of the techniques in a threat report. Every address is private (RFC 1918). */
export const DAY = "Dec 19";
/** The parent program of the PowerShell start that no rule alerted on. */
export const MISSED_PARENT = "wmiprvse.exe";

const WORD = "C:\\Program Files\\Microsoft Office\\root\\Office16\\WINWORD.EXE";
const PS = "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe";

let nextId = 1;
function ev(ts: number, host: string, fields: Record<string, string>, raw: string): LogEvent {
  return { id: nextId++, ts, source: "windows_security", host, fields: { event_id: "", user: "", src_ip: "", logon_type: "", process: "", parent: "", ...fields }, raw: `${DAY} ${clock(ts)} ${host} ${raw}` };
}
function failed(ts: number, user: string, from: string) {
  return ev(ts, "DC01", { event_id: "4625", user, src_ip: from, logon_type: "3" }, `Security 4625 An account failed to log on. Account: ${user}. Logon type: 3. Source network address: ${from}`);
}
function proc(ts: number, host: string, user: string, image: string, parent: string, command: string) {
  return ev(ts, host, { event_id: "4688", user, process: image, parent, command_line: command }, `Security 4688 New process: ${image}. Parent: ${parent}. Account: ${user}. Command line: ${command}`);
}
const h = (hours: number, minutes = 0, seconds = 0) => hours * 3600 + minutes * 60 + seconds;

function build(): LogEvent[] {
  nextId = 1;
  const events = [
    // Everyday failed logons: people mistyping.
    failed(h(8, 12, 4), "t.nguyen", "10.20.60.14"),
    failed(h(8, 12, 31), "t.nguyen", "10.20.60.14"),
    failed(h(9, 40, 8), "m.rossi", "10.20.60.22"),
    failed(h(13, 5, 50), "j.patel", "10.20.60.31"),
    // Lab test of T1059.001: a document starts PowerShell. Rule R3 alerted.
    proc(h(10, 41, 2), "LAB-WIN01", "lab.tester", PS, WORD, "powershell.exe -nop -w hidden -c Get-Date"),
    // The same technique, started another way: through WMI. No rule alerted.
    proc(h(10, 52, 17), "LAB-WIN02", "lab.tester", PS, `C:\\Windows\\System32\\wbem\\${MISSED_PARENT}`, "powershell.exe -nop -c Get-Date"),
    // An administrator's own PowerShell window.
    proc(h(11, 30, 40), "FS02", "adm.kowalski", PS, "C:\\Windows\\explorer.exe", "powershell.exe"),
    // Lab test of T1053.005: a scheduled task created. Nothing is collected for it except the process start.
    proc(h(11, 6, 3), "LAB-WIN02", "lab.tester", "C:\\Windows\\System32\\schtasks.exe", "C:\\Windows\\System32\\cmd.exe", "schtasks.exe /create /tn LabTest /tr calc.exe /sc once /st 23:59"),
  ];
  events.sort((a, b) => a.ts - b.ts);
  return events.map((event, index) => ({ ...event, id: index + 1 }));
}

export const COVERAGE_EVENTS = build();

export const COVERAGE_ASSETS = [
  { ip: "10.20.1.20", name: "Rule inventory", note: "R1 many failed logons for one account (Security 4625, tested 2026-09). R2 many accounts failing from one source address (4625, never tested). R3 an Office application starts PowerShell (process creation, tested 2026-10). R4 a process opens the memory of lsass.exe (data not collected, never tested). R5 a block list of 40 known malware file names (tested 2026-06). No rule exists for scheduled tasks." },
  { ip: "10.20.1.21", name: "What we collect today", note: "Security 4624/4625 logons: yes. Process creation (4688 with the command line): yes. Process access (Sysmon event 10): no, needs a Sysmon change and testing. Scheduled task created (Security 4698): no, one audit policy setting in Group Policy. PowerShell script block logging (4104): servers only; workstations need one Group Policy setting." },
  { ip: "10.20.1.22", name: "Lab replay alert log", note: "During the lab replay one alert fired: R3 at 10:41 on LAB-WIN01. No other rule alerted." },
  { ip: "10.20.1.23", name: "Threat report (dental sector)", note: "A group that targets dental and healthcare organisations: T1566.001 Spearphishing Attachment (the email gateway is partly covered and owned by the messaging team), T1059.001 PowerShell, T1053.005 Scheduled Task, T1110.003 Password Spraying, T1003.001 LSASS Memory." },
];
