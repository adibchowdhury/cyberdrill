import { clock } from "../query";
import type { LogEvent } from "../types";

/** Northwind Freight Ltd. Replayed process-creation events for the encoded PowerShell rule. */
export const DAY = "Dec 18";
const PS = "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe";
const PWSH = "C:\\Program Files\\PowerShell\\7\\pwsh.exe";
const CMD = "C:\\Windows\\System32\\cmd.exe";
/** What the draft rule alerts on, what the finished rule alerts on, and last month's precision in percent. */
export const DRAFT_ALERTS = 6;
export const FINISHED_ALERTS = 3;
export const PRECISION_PERCENT = 20;
export const EXCLUDED_PARENT = "ManageAgent.exe";

function proc(id: number, ts: number, host: string, user: string, image: string, parent: string, command: string): LogEvent {
  return {
    id,
    ts,
    source: "windows_security",
    host,
    fields: { event_id: "4688", user, src_ip: "", logon_type: "", process: image, parent, command_line: command },
    raw: `${DAY} ${clock(ts)} ${host} Security 4688 New process: ${image}. Parent: ${parent}. Account: ${user}. Command line: ${command}`,
  };
}

const h = (hours: number, minutes = 0, seconds = 0) => hours * 3600 + minutes * 60 + seconds;

export const SIGMA_EVENTS: LogEvent[] = [
  // A look-alike: the file name contains "powershell" but it is not PowerShell.
  proc(1, h(9, 4, 10), "WS-AMY03", "amy", "C:\\Users\\amy\\Downloads\\powershell-notes.exe", "C:\\Windows\\explorer.exe", "powershell-notes.exe -enc notes.txt"),
  // The lab atomic test: a real encoded PowerShell command.
  proc(2, h(10, 15, 2), "LAB-WIN01", "lab.tester", PS, CMD, "powershell.exe -enc SQBFAFgA"),
  // The approved deployment tool also uses an encoded command.
  proc(3, h(10, 30, 41), "SRV-APP02", "svc.deploy", PS, "C:\\Program Files\\ManageAgent\\ManageAgent.exe", "powershell.exe -EncodedCommand UwB0AGEAcgB0AC0AUwBlAHIAdgBpAGMAZQA="),
  // A normal backup script whose name happens to contain "enc".
  proc(4, h(11, 0, 0), "SRV-APP02", "svc.backup", PS, "C:\\Windows\\System32\\svchost.exe", "powershell.exe -File C:\\Scripts\\encrypt-backup.ps1"),
  // PowerShell 7 with the slash style of switch, another lab atomic test.
  proc(5, h(11, 20, 33), "LAB-WIN01", "lab.tester", PWSH, CMD, "pwsh.exe /enc SQBFAFgA"),
  // Word starts a hidden, encoded PowerShell on a finance laptop.
  proc(6, h(14, 2, 18), "FIN-LT-09", "c.ortega", PS, "C:\\Program Files\\Microsoft Office\\root\\Office16\\WINWORD.EXE", "powershell.exe -w hidden -enc JABjAD0ATgBlAHcALQBPAGIAagBlAGMAdAA="),
];

/** Event ids by what they are, for the project's checks. */
export const REPLAY = { notes: 1, lab: 2, deploy: 3, backup: 4, pwsh: 5, attack: 6 };

export const SIGMA_ASSETS = [
  { ip: "10.20.90.5", name: "LAB-WIN01", note: "Isolated detection lab VM we own. Atomic tests run here only, after a snapshot." },
  { ip: "10.20.30.12", name: "SRV-APP02", note: "Application server. ManageAgent, the approved deployment tool, runs PowerShell here." },
  { ip: "10.20.60.9", name: "FIN-LT-09", note: "Finance laptop." },
  { ip: "10.20.60.3", name: "WS-AMY03", note: "Amy's workstation." },
  { ip: "10.20.1.9", name: "SIEM field names", note: "Process events: process (full path of the program), parent (full path of the parent program), command_line, user, host. Sigma Image maps to process, CommandLine to command_line, ParentImage to parent, User to user." },
  { ip: "10.20.1.10", name: "Last month's numbers", note: "The draft rule raised 25 alerts last month. 5 were real attacks." },
];
