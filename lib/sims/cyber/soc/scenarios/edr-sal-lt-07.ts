import { clock } from "../query";
import type { Conn, FwRule, LogEvent, LogSource, Probe, Proc, SocAlert } from "../types";

/** Northwind Freight Ltd. All addresses are private or documentation ranges (RFC 1918, RFC 5737). */
export const HOST = "SAL-LT-07";
export const HOST_IP = "10.20.50.17";
export const DAY = "Dec 17";

export const OTHER_HOST = "SAL-LT-12";
export const OTHER_IP = "10.20.50.44";
export const FINANCE_HOST = "FIN-PC-03";
export const FINANCE_IP = "10.20.60.12";
export const EDR_IP = "10.20.30.90";
export const FILE_SERVER_IP = "10.20.30.40";
export const DC_IP = "10.20.30.5";
export const C2_IP = "203.0.113.23";
export const UPDATE_IP = "203.0.113.200";
/** The process that loaded the Temp DLL and made the new outbound connection. */
export const DLL_PID = 4260;
/** Devices other than the first laptop that have already contacted the outside address. */
export const OTHER_DEVICES = 1;

export const ALERT_ID = "EDR-8841";
export const FINANCE_ALERT_ID = "EDR-8790";

let nextId = 1;

function win(ts: number, host: string, user: string, image: string, command: string): LogEvent {
  return {
    id: nextId++,
    ts,
    source: "windows_security",
    host,
    fields: { event_id: "4688", user, src_ip: "", logon_type: "", process: image },
    raw: `${DAY} ${clock(ts)} ${host} Security 4688 A new process has been created. Account: ${user}. New Process: ${image}. Command line: ${command}`,
  };
}

function other(source: LogSource, ts: number, host: string, fields: Record<string, string>, raw: string): LogEvent {
  return { id: nextId++, ts, source, host, fields, raw: `${DAY} ${clock(ts)} ${raw}` };
}

const proxy = (ts: number, ip: string, user: string, host: string, path = "/") =>
  other("proxy", ts, "nfs-proxy01", { src_ip: ip, user, url_host: host, method: "GET", status: "200" }, `nfs-proxy01 ${ip} ${user} GET https://${host}${path} 200`);
const fw = (ts: number, src: string, dst: string, port: string) =>
  other("firewall", ts, "nfs-fw01", { action: "allow", src_ip: src, dst_ip: dst, dst_port: port, proto: "tcp" }, `nfs-fw01 ACCEPT tcp ${src} -> ${dst}:${port}`);

const h = (hours: number, minutes = 0, seconds = 0) => hours * 3600 + minutes * 60 + seconds;

function build(): LogEvent[] {
  nextId = 1;
  const events: LogEvent[] = [];
  const staff = [
    ["10.20.50.22", "priya.nair"],
    ["10.20.50.31", "tomas.novak"],
    [HOST_IP, "sam.okoye"],
    [OTHER_IP, "dana.lee"],
  ];
  const sites = ["intranet.example.com", "mail.example.com", "docs.example.com"];
  for (let i = 0; i < 30; i++) {
    const [ip, user] = staff[i % staff.length];
    events.push(proxy(h(8, 5) + i * 800, ip, user, sites[i % sites.length]));
  }
  // The finance team's signed add-in runs a helper script every morning. It looks like the alert pattern but is approved.
  for (let day = 0; day < 6; day++) {
    events.push(win(h(7, 30) + day * 90, FINANCE_HOST, "mia.chen", "cscript.exe", 'cscript.exe "C:\\Program Files\\Northwind Finance\\FinanceReports.vbs" /refresh'));
  }
  // 09:11 to 09:14: Sam opens the emailed document, which runs hidden encoded PowerShell and loads a library from Temp.
  events.push(proxy(h(9, 4, 20), HOST_IP, "sam.okoye", "quotes-portal.example.net", "/q4"));
  events.push(win(h(9, 12, 41), HOST, "sam.okoye", "powershell.exe", "powershell.exe -nop -w hidden -enc SQBFAFgA..."));
  events.push(win(h(9, 14, 2), HOST, "sam.okoye", "rundll32.exe", "rundll32.exe C:\\Users\\sam.okoye\\AppData\\Local\\Temp\\x.dll,Run"));
  events.push(win(h(9, 40, 55), OTHER_HOST, "dana.lee", "powershell.exe", "powershell.exe -nop -w hidden -enc SQBFAFgA..."));
  // The laptop calls the outside address every five minutes. A second laptop started calling it half an hour later.
  for (let ts = h(9, 14, 30); ts < h(10, 30); ts += 300) events.push(fw(ts, HOST_IP, C2_IP, "443"));
  for (let ts = h(9, 41, 30); ts < h(10, 30); ts += 300) events.push(fw(ts, OTHER_IP, C2_IP, "443"));
  // Normal outbound traffic to the approved update server.
  for (let i = 0; i < 10; i++) events.push(fw(h(8, 30) + i * 900, HOST_IP, UPDATE_IP, "443"));
  events.sort((a, b) => a.ts - b.ts || a.id - b.id);
  return events.map((event, index) => ({ ...event, id: index + 1 }));
}

export const EDR_EVENTS = build();

export const EDR_ASSETS = [
  { ip: HOST_IP, name: HOST, note: "Sales laptop used by sam.okoye. Sales staff have no administrator tasks. No change ticket is open for this laptop." },
  { ip: OTHER_IP, name: OTHER_HOST, note: "Sales laptop used by dana.lee. Received the same emailed document as three other staff." },
  { ip: FINANCE_IP, name: FINANCE_HOST, note: "Finance PC. Runs the approved, signed FinanceReports add-in (change CHG-1180)." },
  { ip: EDR_IP, name: "EDR service", note: "Where every agent reports. An isolated host keeps this connection." },
  { ip: UPDATE_IP, name: "Update server", note: "Approved vendor update server." },
];

export const EDR_ALERTS: SocAlert[] = [
  {
    id: ALERT_ID,
    title: "Suspicious PowerShell launched by Office application",
    severity: "medium",
    time: "09:12",
    pivot: `host=${HOST} process=powershell.exe`,
    detail: [
      `Host: ${HOST}   User: sam.okoye   Technique: T1059.001 PowerShell`,
      "Process: powershell.exe   Parent: WINWORD.EXE (Quote_Q4.docm)",
      "Action taken by the agent: none (detect only)",
      "File source: arrived by email from an outside sender 8 minutes earlier. x.dll is unsigned and seen on no other machine.",
    ],
    answer: "escalate",
  },
  {
    id: FINANCE_ALERT_ID,
    title: "Office application started a script host",
    severity: "high",
    time: "07:30",
    pivot: `host=${FINANCE_HOST} process=cscript.exe`,
    detail: [
      `Host: ${FINANCE_HOST}   User: mia.chen`,
      "Process: cscript.exe   Parent: EXCEL.EXE (FinanceReports.xlam, signed by Northwind Finance IT)",
      "Same command line on every hit; 212 hits in 30 days; change CHG-1180 approved the add-in.",
    ],
    answer: "false-positive",
  },
];

export const EDR_PROCESSES: Proc[] = [
  { pid: 4, ppid: 0, user: "SYSTEM", cmd: "System", started: "08:40" },
  { pid: 880, ppid: 4, user: "SYSTEM", cmd: "EDR agent service (reports to the EDR console)", started: "08:40" },
  { pid: 612, ppid: 4, user: "sam.okoye", cmd: "explorer.exe", started: "08:45" },
  { pid: 5010, ppid: 612, user: "sam.okoye", cmd: "chrome.exe", started: "08:50" },
  { pid: 4120, ppid: 612, user: "sam.okoye", cmd: 'WINWORD.EXE "Quote_Q4.docm"', started: "09:12" },
  { pid: 4188, ppid: 4120, user: "sam.okoye", cmd: "powershell.exe -nop -w hidden -enc SQBFAFgA...", started: "09:12" },
  { pid: DLL_PID, ppid: 4188, user: "sam.okoye", cmd: "rundll32.exe C:\\Users\\sam.okoye\\AppData\\Local\\Temp\\x.dll,Run", started: "09:14" },
];

export const EDR_CONNECTIONS: Conn[] = [
  { proto: "tcp", local: `${HOST_IP}:50122`, remote: `${C2_IP}:443`, state: "ESTABLISHED", pid: DLL_PID },
  { proto: "tcp", local: `${HOST_IP}:50301`, remote: `${UPDATE_IP}:443`, state: "ESTABLISHED", pid: 5010 },
  { proto: "tcp", local: `${HOST_IP}:50340`, remote: `${EDR_IP}:443`, state: "ESTABLISHED", pid: 880 },
];

export const EDR_RULES: FwRule[] = [
  { id: 1, action: "allow", proto: "tcp", src: "10.20.50.0/24", dst: EDR_IP, port: "443", comment: "Agents to the EDR service" },
  { id: 2, action: "allow", proto: "tcp", src: "10.20.50.0/24", dst: "10.20.30.0/24", port: "445", comment: "Staff to file shares" },
  { id: 3, action: "allow", proto: "tcp", src: "10.20.50.0/24", dst: "any", port: "443", comment: "Staff web browsing" },
];

export const EDR_PROBES: Probe[] = [
  { id: "laptop-dc", label: "The first laptop to the domain controller (SMB)", proto: "tcp", src: HOST_IP, dst: DC_IP, port: 445 },
  { id: "laptop-fs", label: "The first laptop to the file server (SMB)", proto: "tcp", src: HOST_IP, dst: FILE_SERVER_IP, port: 445 },
  { id: "laptop-c2", label: "The first laptop to its outside caller", proto: "tcp", src: HOST_IP, dst: C2_IP, port: 443 },
  { id: "other-c2", label: "The second laptop to the same outside address", proto: "tcp", src: OTHER_IP, dst: C2_IP, port: 443 },
  { id: "laptop-edr", label: "The first laptop to the EDR service (so you can still investigate it)", proto: "tcp", src: HOST_IP, dst: EDR_IP, port: 443 },
  { id: "staff-fs", label: "Another member of staff to the file server (SMB)", proto: "tcp", src: "10.20.50.22", dst: FILE_SERVER_IP, port: 445 },
  { id: "staff-web", label: "Another member of staff browsing the web", proto: "tcp", src: "10.20.50.22", dst: UPDATE_IP, port: 443 },
];
