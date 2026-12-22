import { clock } from "../query";
import type { LogEvent, LogSource, SocScenario } from "../types";

/** Northwind Freight Ltd. Every address is private (RFC 1918) or reserved for documentation (RFC 5737). */
export const DAY = "Dec 18";
export const TOP_USER = "administrator";
export const TOP_DENIED_IP = "203.0.113.50";
export const TOP_DEPARTMENT = "Sales";
/** The hour of today's proxy traffic that is far above last week's. */
export const SPIKE_HOUR = "03";

let nextId = 1;
function ev(source: LogSource, ts: number, host: string, fields: Record<string, string>, raw: string): LogEvent {
  return { id: nextId++, ts, source, host, fields, raw: `${DAY} ${clock(ts)} ${host} ${raw}` };
}

const logon = (ts: number, user: string, ok: boolean, from: string) =>
  ev("windows_security", ts, "NFS-DC01", { event_id: ok ? "4624" : "4625", user, src_ip: from, logon_type: "3", process: "" }, `Security ${ok ? "4624 An account was logged on" : "4625 An account failed to log on"}. Account: ${user}. Source address: ${from}`);

const deny = (ts: number, src: string, dst: string, port: number) =>
  ev("firewall", ts, "nfs-fw01", { action: "deny", src_ip: src, dst_ip: dst, dst_port: String(port), proto: "tcp" }, `nfs-fw01 DENY tcp ${src} -> ${dst}:${port}`);

const web = (ts: number, day: "today" | "lastweek", ip: string, user: string) =>
  ev("proxy", ts, "nfs-proxy01", { src_ip: ip, user, url_host: "intranet.example.com", method: "GET", status: "200", day }, `nfs-proxy01 [${day}] ${ip} ${user} GET https://intranet.example.com/ 200`);

/** Who is in which department. The lookup table the SOC keeps for enriching logs. */
export const HR_USERS: Record<string, Record<string, string>> = {
  "priya.nair": { department: "Operations" },
  "tomas.novak": { department: "Sales" },
  "sam.okoye": { department: "Sales" },
  "dana.lee": { department: "Sales" },
  "mia.chen": { department: "Finance" },
  "j.park": { department: "Finance" },
  "r.silva": { department: "Finance" },
  "adm.kowalski": { department: "IT" },
  "t.adeyemi": { department: "IT" },
  "e.fraser": { department: "HR" },
};

function build(): LogEvent[] {
  nextId = 1;
  const events: LogEvent[] = [];
  const h = (hours: number, minutes = 0, seconds = 0) => hours * 3600 + minutes * 60 + seconds;
  // Q1: failed Windows logons. One account is hammered from outside; a service account and a few people mistype.
  for (let i = 0; i < 38; i++) events.push(logon(h(2, 40) + i * 31, TOP_USER, false, i % 4 === 0 ? "198.51.100.7" : TOP_DENIED_IP));
  for (let i = 0; i < 9; i++) events.push(logon(h(1, 10) + i * 600, "svc.backup", false, "10.20.30.70"));
  for (const [user, count] of [["mia.chen", 3], ["sam.okoye", 2], ["j.park", 1], ["dana.lee", 2]] as const) {
    for (let i = 0; i < count; i++) events.push(logon(h(8, 5) + i * 400 + user.length * 50, user, false, "10.20.60.12"));
  }
  // Q2: successful logons. Sales signs in most; two service accounts are not in the HR table.
  const successes: [string, number][] = [["tomas.novak", 12], ["sam.okoye", 11], ["dana.lee", 9], ["mia.chen", 10], ["j.park", 7], ["r.silva", 6], ["adm.kowalski", 8], ["t.adeyemi", 5], ["priya.nair", 6], ["e.fraser", 4], ["svc.backup", 20], ["svc.print", 15]];
  for (const [user, count] of successes) {
    for (let i = 0; i < count; i++) events.push(logon(h(7, 30) + i * 900 + user.length * 13, user, true, "10.20.60.31"));
  }
  // Q4: firewall denies. Port 3389 is probed from three outside addresses; 445 noise makes another address busier overall.
  for (let i = 0; i < 14; i++) events.push(deny(h(3, 0) + i * 41, TOP_DENIED_IP, "10.20.30.5", 3389));
  for (let i = 0; i < 6; i++) events.push(deny(h(4, 20) + i * 97, "192.0.2.99", "10.20.30.5", 3389));
  for (let i = 0; i < 3; i++) events.push(deny(h(6, 5) + i * 211, "198.51.100.7", "10.20.30.5", 3389));
  for (let i = 0; i < 30; i++) events.push(deny(h(5, 0) + i * 60, "198.51.100.7", "10.20.30.40", 445));
  // Q5: intranet traffic by hour, today against the same weekday last week. Today has a spike at 03:00.
  const quiet = [0, 0, 0, 0, 0, 0, 1, 4, 12, 16, 15, 14, 9, 13, 15, 14, 12, 8, 3, 1, 0, 0, 0, 0];
  for (const day of ["lastweek", "today"] as const) {
    for (let hour = 0; hour < 24; hour++) {
      const count = quiet[hour] + (day === "today" && hour === 3 ? 41 : 0) + (day === "today" ? 1 : 0) * (hour % 5 === 0 ? 1 : 0);
      for (let i = 0; i < count; i++) events.push(web(h(hour) + 30 + i * 53, day, `10.20.50.${20 + (i % 12)}`, i % 2 ? "sam.okoye" : "tomas.novak"));
    }
  }
  events.sort((a, b) => a.ts - b.ts || a.id - b.id);
  return events.map((event, index) => ({ ...event, id: index + 1 }));
}

export const FIVE_EVENTS = build();

export const FIVE_LOOKUPS: NonNullable<SocScenario["lookups"]> = { hr_users: HR_USERS };

export const FIVE_ASSETS = [
  { ip: "10.20.30.5", name: "NFS-DC01", note: "Domain controller. Windows security events 4624 (logon) and 4625 (failed logon) for the whole domain." },
  { ip: "10.20.30.1", name: "nfs-fw01", note: "Firewall. Logs every denied connection from outside." },
  { ip: "10.20.30.250", name: "nfs-proxy01", note: "Web proxy. Events carry day=today or day=lastweek so one search can compare the two days." },
  { name: "hr_users", ip: "-", note: "Lookup table (user, department). Use: lookup hr_users user, then stats count by department. Service accounts are not in it." },
];
