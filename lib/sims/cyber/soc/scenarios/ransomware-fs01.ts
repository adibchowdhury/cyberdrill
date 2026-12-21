import { clock } from "../query";
import type { Conn, FwRule, LogEvent, LogSource, Probe, Proc } from "../types";

/** Northwind Freight Ltd. All addresses are private or documentation ranges (RFC 1918, RFC 5737). */
export const HOST = "SAL-LT-07";
export const HOST_IP = "10.20.50.17";
export const DAY = "Dec 17";

export const FILE_SERVER = "nfs-fs01";
export const FILE_SERVER_IP = "10.20.30.40";
export const DC_IP = "10.20.30.5";
export const APP_IP = "10.20.30.41";
export const BACKUP_IP = "10.20.30.60";
export const JUMP_IP = "10.20.8.34";
export const C2_IP = "203.0.113.23";
export const EXFIL_IP = "198.51.100.77";
export const OFFSITE_IP = "192.0.2.50";
export const UPDATE_IP = "203.0.113.200";
export const STOLEN_ACCOUNT = "svc-backup";
export const SERVERS_REACHED = 4;
export const PATIENT_ZERO = "SAL-LT-07";
export const BEACON_DOMAIN = "cdn-sync.example.net";
export const PERSIST_PID = 4302;

let nextId = 1;

function win(ts: number, host: string, eventId: string, user: string, srcIp: string, logonType: string, process: string, text: string): LogEvent {
  return {
    id: nextId++,
    ts,
    source: "windows_security",
    host,
    fields: { event_id: eventId, user, src_ip: srcIp, logon_type: logonType, process },
    raw: `${DAY} ${clock(ts)} ${host} Security ${eventId} ${text}`,
  };
}

const logon = (ts: number, host: string, user: string, srcIp: string, type = "3") =>
  win(ts, host, "4624", user, srcIp, type, "", `An account was successfully logged on. Logon Type: ${type}. Account: ${user}. Source Network Address: ${srcIp}`);

const process = (ts: number, host: string, user: string, image: string, command: string) =>
  win(ts, host, "4688", user, "", "", image, `A new process has been created. Account: ${user}. New Process: ${image}. Command line: ${command}`);

const task = (ts: number, host: string, user: string, name: string, action: string, image: string) =>
  win(ts, host, "4698", user, "", "", image, `A scheduled task was created. Account: ${user}. Task Name: \\${name}. Action: ${action}`);

function other(source: LogSource, ts: number, host: string, fields: Record<string, string>, raw: string): LogEvent {
  return { id: nextId++, ts, source, host, fields, raw: `${DAY} ${clock(ts)} ${raw}` };
}

const proxy = (ts: number, ip: string, user: string, host: string, method: string, status: string, path = "/") =>
  other("proxy", ts, "nfs-proxy01", { src_ip: ip, user, url_host: host, method, status }, `nfs-proxy01 ${ip} ${user} ${method} https://${host}${path} ${status}`);
const dns = (ts: number, ip: string, query: string) => other("dns", ts, "nfs-dns01", { src_ip: ip, query, rcode: "NOERROR" }, `nfs-dns01 query ${ip} ${query} A NOERROR`);
const fw = (ts: number, src: string, dst: string, port: string, extra = "") =>
  other("firewall", ts, "nfs-fw01", { action: "allow", src_ip: src, dst_ip: dst, dst_port: port, proto: "tcp" }, `nfs-fw01 ACCEPT tcp ${src} -> ${dst}:${port}${extra}`);

const h = (hours: number, minutes = 0, seconds = 0) => hours * 3600 + minutes * 60 + seconds;

function build(): LogEvent[] {
  nextId = 1;
  const events: LogEvent[] = [];

  // Ordinary working day: staff browse, the proxy and DNS log it, admins log on from the jump host.
  const staff = [
    ["10.20.50.22", "priya.nair"],
    ["10.20.50.31", "tomas.novak"],
    ["10.20.50.17", "sam.okoye"],
  ];
  const sites = ["intranet.example.com", "mail.example.com", "docs.example.com", "news.example.org"];
  for (let i = 0; i < 36; i++) {
    const [ip, user] = staff[i % staff.length];
    events.push(proxy(h(8, 5) + i * 760, ip, user, sites[i % sites.length], "GET", "200"));
    events.push(dns(h(8, 5) + i * 760 - 1, ip, sites[i % sites.length]));
  }
  events.push(logon(h(8, 45), HOST, "sam.okoye", HOST_IP, "2"));
  events.push(logon(h(8, 10), FILE_SERVER, "ben.alvarez", JUMP_IP));
  events.push(logon(h(8, 12), "nfs-dc01", "ben.alvarez", JUMP_IP));
  // A routine admin check of shadow copies, so the process name alone is not proof of an attack.
  events.push(process(h(8, 20), FILE_SERVER, "ben.alvarez", "vssadmin.exe", "vssadmin.exe list shadows"));
  // The nightly backup job, from the backup server, with its own scheduled task.
  for (const [i, host] of [FILE_SERVER, "nfs-app02", "nfs-dc01"].entries()) events.push(logon(h(1, 0) + i * 120, host, STOLEN_ACCOUNT, BACKUP_IP));
  events.push(task(h(1, 0, 5), "nfs-bk01", STOLEN_ACCOUNT, "Nightly Backup", "C:\\Program Files\\Northwind Backup\\run-backup.exe", "schtasks.exe"));
  events.push(task(h(6, 30), "nfs-app02", "SYSTEM", "Windows Update Cleanup", "C:\\Windows\\System32\\cleanmgr.exe /autoclean", "taskeng.exe"));
  for (let i = 0; i < 12; i++) events.push(fw(h(1, 30) + i * 30, FILE_SERVER_IP, OFFSITE_IP, "443"));
  for (let i = 0; i < 20; i++) events.push(fw(h(7, 0) + i * 1500, FILE_SERVER_IP, UPDATE_IP, "443"));

  // 08:58: Sam follows a link in an email to a lookalike quotes site, then downloads a macro document.
  events.push(proxy(h(8, 58, 10), HOST_IP, "sam.okoye", "quotes-portal.example.net", "GET", "200", "/q4"));
  events.push(dns(h(8, 58, 9), HOST_IP, "quotes-portal.example.net"));
  events.push(proxy(h(9, 11, 40), HOST_IP, "sam.okoye", "quotes-portal.example.net", "GET", "200", "/files/Quote_Q4.docm"));
  // 09:12-09:16: the document runs PowerShell, which loads a library and creates a scheduled task to come back.
  events.push(process(h(9, 12, 41), HOST, "sam.okoye", "powershell.exe", "powershell.exe -nop -w hidden -enc SQBFAFgA..."));
  events.push(process(h(9, 14, 2), HOST, "sam.okoye", "rundll32.exe", "rundll32.exe C:\\Users\\sam.okoye\\AppData\\Local\\Temp\\x.dll,Run"));
  events.push(process(h(9, 16, 12), HOST, "sam.okoye", "schtasks.exe", 'schtasks.exe /create /tn "OneDrive Sync Helper" /sc onlogon'));
  events.push(task(h(9, 16, 12), HOST, "sam.okoye", "OneDrive Sync Helper", "rundll32.exe C:\\Users\\sam.okoye\\AppData\\Roaming\\sync\\x.dll,Run", "schtasks.exe"));
  // The foothold calls home every five minutes all day.
  for (let ts = h(9, 14, 30); ts < h(17, 41); ts += 300) {
    events.push(dns(ts, HOST_IP, BEACON_DOMAIN));
    events.push(fw(ts + 1, HOST_IP, C2_IP, "443"));
  }
  // 13:22-13:41: the backup service account, which Sam's laptop has no business using, logs on to four servers.
  for (const [i, host] of ["nfs-dc01", "nfs-app02", FILE_SERVER, "nfs-bk01"].entries()) events.push(logon(h(13, 22) + i * 380, host, STOLEN_ACCOUNT, HOST_IP));
  // 15:02-16:30: the file server sends data to an address nobody uses.
  for (let i = 0; i < 264; i++) events.push(fw(h(15, 2) + i * 20, FILE_SERVER_IP, EXFIL_IP, "443", " bytes=48M"));
  // 17:31-17:34: the backup service is stopped and the shadow copies are deleted. Encryption has not started.
  events.push(process(h(17, 31, 20), "nfs-bk01", STOLEN_ACCOUNT, "net.exe", 'net.exe stop "Northwind Backup Service"'));
  events.push(process(h(17, 34, 11), FILE_SERVER, STOLEN_ACCOUNT, "vssadmin.exe", "vssadmin.exe delete shadows /all /quiet"));

  events.sort((a, b) => a.ts - b.ts || a.id - b.id);
  return events.map((event, index) => ({ ...event, id: index + 1 }));
}

export const RANSOM_EVENTS = build();

export const RANSOM_ASSETS = [
  { ip: HOST_IP, name: HOST, note: "Sales laptop used by sam.okoye. Sales staff have no administrator tasks." },
  { ip: FILE_SERVER_IP, name: FILE_SERVER, note: "Main file server. Staff reach it on SMB (445) only." },
  { ip: DC_IP, name: "nfs-dc01", note: "Domain controller." },
  { ip: BACKUP_IP, name: "nfs-bk01", note: "Backup server. The only machine that should use the svc-backup account, at about 01:00." },
  { ip: OFFSITE_IP, name: "Offsite backup service", note: "The company's approved backup destination." },
  { ip: UPDATE_IP, name: "Update server", note: "Approved vendor update server." },
];

export const RANSOM_PROCESSES: Proc[] = [
  { pid: 4, ppid: 0, user: "SYSTEM", cmd: "System", started: "08:40" },
  { pid: 612, ppid: 4, user: "sam.okoye", cmd: "explorer.exe", started: "08:45" },
  { pid: 5010, ppid: 612, user: "sam.okoye", cmd: "chrome.exe", started: "08:50" },
  { pid: 4120, ppid: 612, user: "sam.okoye", cmd: 'WINWORD.EXE "Quote_Q4.docm"', started: "09:12" },
  { pid: 4188, ppid: 4120, user: "sam.okoye", cmd: "powershell.exe -nop -w hidden -enc SQBFAFgA...", started: "09:12" },
  { pid: 4260, ppid: 4188, user: "sam.okoye", cmd: "rundll32.exe C:\\Users\\sam.okoye\\AppData\\Local\\Temp\\x.dll,Run", started: "09:14" },
  { pid: PERSIST_PID, ppid: 4260, user: "sam.okoye", cmd: 'schtasks.exe /create /tn "OneDrive Sync Helper" /sc onlogon', started: "09:16" },
];

export const RANSOM_CONNECTIONS: Conn[] = [
  { proto: "tcp", local: `${HOST_IP}:50122`, remote: `${C2_IP}:443`, state: "ESTABLISHED", pid: 4260 },
  { proto: "tcp", local: `${HOST_IP}:50301`, remote: `${UPDATE_IP}:443`, state: "ESTABLISHED", pid: 5010 },
];

export const RANSOM_RULES: FwRule[] = [
  { id: 1, action: "allow", proto: "tcp", src: "10.20.50.0/24", dst: "10.20.30.0/24", port: "445", comment: "Staff to file shares" },
  { id: 2, action: "allow", proto: "tcp", src: "10.20.30.0/24", dst: "any", port: "443", comment: "Servers to the internet over HTTPS" },
  { id: 3, action: "allow", proto: "tcp", src: "10.20.50.0/24", dst: "any", port: "443", comment: "Staff web browsing" },
  { id: 4, action: "allow", proto: "tcp", src: "any", dst: APP_IP, port: "443", comment: "Public customer portal" },
];

export const RANSOM_PROBES: Probe[] = [
  { id: "laptop-dc", label: "The sales laptop to the domain controller (SMB)", proto: "tcp", src: HOST_IP, dst: DC_IP, port: 445 },
  { id: "laptop-c2", label: "The sales laptop to its outside caller", proto: "tcp", src: HOST_IP, dst: C2_IP, port: 443 },
  { id: "exfil", label: "The file server to the address that received the data", proto: "tcp", src: FILE_SERVER_IP, dst: EXFIL_IP, port: 443 },
  { id: "staff-fs", label: "Another member of staff to the file server (SMB)", proto: "tcp", src: "10.20.50.22", dst: FILE_SERVER_IP, port: 445 },
  { id: "staff-web", label: "Another member of staff browsing the web", proto: "tcp", src: "10.20.50.22", dst: UPDATE_IP, port: 443 },
  { id: "customer", label: "A customer to the portal", proto: "tcp", src: "203.0.113.104", dst: APP_IP, port: 443 },
  { id: "offsite", label: "The file server to the offsite backup service", proto: "tcp", src: FILE_SERVER_IP, dst: OFFSITE_IP, port: 443 },
];
