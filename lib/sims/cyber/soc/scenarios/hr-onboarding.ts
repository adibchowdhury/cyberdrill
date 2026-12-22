import { clock } from "../query";
import type { LogEvent } from "../types";

/** Northwind Freight Ltd. Every address is private (RFC 1918). */
export const DAY = "Dec 18";
export const TOP_FAILED_USER = "e.fraser";
export const BULK_EXPORT_USER = "r.silva";
/** Events the parser could not read after the application update: the new format has result= where the parser expects outcome=. */
export const UNPARSED = 9;

let nextId = 1;
function ev(ts: number, fields: Record<string, string>, raw: string): LogEvent {
  return { id: nextId++, ts, source: "hr_app", host: "hr-app01", fields, raw: `${DAY} ${clock(ts)} hr-app01 audit: ${raw}` };
}

const logon = (ts: number, user: string, ok: boolean, from: string) =>
  ev(ts, { action: "logon", outcome: ok ? "success" : "failure", user, src_ip: from }, `action=logon outcome=${ok ? "success" : "failure"} user=${user} src=${from} emp=****${user.length}41`);
const exp = (ts: number, user: string, records: number) =>
  ev(ts, { action: "export", outcome: "success", user, src_ip: "10.20.60.31", records: String(records) }, `action=export outcome=success user=${user} src=10.20.60.31 records=${records} emp=****${user.length}41`);
/** After the vendor update on 14:00 the application writes result= instead of outcome=, so the parser leaves the field empty. */
const newFormat = (ts: number, user: string, action: string, result: string) =>
  ev(ts, { action, user, src_ip: "10.20.60.31" }, `action=${action} result=${result} user=${user} src=10.20.60.31 emp=****${user.length}41`);

function build(): LogEvent[] {
  nextId = 1;
  const events: LogEvent[] = [];
  const h = (hours: number, minutes = 0, seconds = 0) => hours * 3600 + minutes * 60 + seconds;
  const staff = ["e.fraser", "r.silva", "mia.chen", "j.park", "priya.nair", "t.adeyemi"];
  staff.forEach((user, i) => { for (let k = 0; k < 4; k++) events.push(logon(h(8, 10) + i * 300 + k * 1700, user, true, "10.20.60.31")); });
  for (let k = 0; k < 11; k++) events.push(logon(h(9, 2) + k * 47, TOP_FAILED_USER, false, "10.20.60.31"));
  for (const [user, n] of [["j.park", 2], ["mia.chen", 3], ["t.adeyemi", 1]] as const) for (let k = 0; k < n; k++) events.push(logon(h(10, 20) + k * 200 + user.length * 9, user, false, "10.20.60.31"));
  for (const [user, n] of [["priya.nair", 3], ["mia.chen", 2]] as const) for (let k = 0; k < n; k++) events.push(exp(h(11, 5) + k * 600 + user.length * 7, user, 12 + k));
  for (let k = 0; k < 6; k++) events.push(exp(h(12, 30) + k * 40, BULK_EXPORT_USER, 800 + k * 120));
  // After the 14:00 update the feed still arrives, but the outcome field is empty.
  for (let k = 0; k < UNPARSED; k++) events.push(newFormat(h(14, 5) + k * 330, staff[k % staff.length], k % 3 === 0 ? "logon" : "export", k % 2 ? "failure" : "success"));
  events.sort((a, b) => a.ts - b.ts || a.id - b.id);
  return events.map((event, index) => ({ ...event, id: index + 1 }));
}

export const HR_EVENTS = build();

export const HR_ASSETS = [
  { ip: "10.20.40.15", name: "hr-app01", note: "HR application. Writes /var/log/hr-app/audit.log: logon, export and role-change actions. Vendor updated it at 14:00 today." },
  { ip: "10.20.30.200", name: "nfs-siem01", note: "The SIEM. A parser turns each audit line into fields: action, outcome, user, src_ip, records. Source name: hr_app." },
  { ip: "-", name: "Onboarding checklist", note: "Purpose: detect misuse of admin accounts and bulk record exports. Events: logon success and failure, exports. Test: the events must arrive with their fields parsed." },
];
