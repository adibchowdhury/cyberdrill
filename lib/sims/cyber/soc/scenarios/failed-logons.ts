import { clock } from "../query";
import type { LogEvent } from "../types";

/** Northwind Freight Ltd. Every address is private (RFC 1918) or reserved for documentation (RFC 5737). */
export const DAY = "Dec 17";
export const ATTACKER_IP = "198.51.100.23";
export const COMPROMISED_ACCOUNT = "a.khan";
/** The logon type of a remote desktop sign-in. */
export const RDP_LOGON_TYPE = "10";

let nextId = 1;
function logon(ts: number, id: "4624" | "4625", user: string, from: string, type: string, status = ""): LogEvent {
  const text = id === "4624" ? "An account was successfully logged on" : "An account failed to log on";
  return {
    id: nextId++,
    ts,
    source: "windows_security",
    host: "NFS-FS01",
    fields: { event_id: id, user, src_ip: from, logon_type: type, process: "" },
    raw: `${DAY} ${clock(ts)} NFS-FS01 Security ${id} ${text}. Account: ${user}. Logon type: ${type}. Source network address: ${from}${status ? `. Status: ${status}` : ""}`,
  };
}

function build(): LogEvent[] {
  nextId = 1;
  const events: LogEvent[] = [];
  const h = (hours: number, minutes = 0, seconds = 0) => hours * 3600 + minutes * 60 + seconds;
  // Noise: people mistyping at their desks and the backup service account, all from inside.
  events.push(logon(h(22, 5, 11), "4625", "j.patel", "-", "2", "0xC000006D / 0xC000006A"));
  for (const [user, count] of [["m.rossi", 2], ["t.nguyen", 1], ["j.patel", 3]] as const) {
    for (let i = 0; i < count; i++) events.push(logon(h(8, 40) + i * 300 + user.length * 20, "4625", user, "10.20.60.14", "2", "0xC000006D / 0xC000006A"));
  }
  for (let i = 0; i < 6; i++) events.push(logon(h(1, 15) + i * 900, "4625", "svc.backup", "10.20.30.70", "4", "0xC000006D / 0xC000006A"));
  for (let i = 0; i < 5; i++) events.push(logon(h(7, 30) + i * 1500, "4624", "svc.backup", "10.20.30.70", "5"));
  events.push(logon(h(9, 5), "4624", "adm.kowalski", "10.20.30.60", RDP_LOGON_TYPE), logon(h(9, 40), "4624", "m.rossi", "10.20.60.14", "2"));
  // The attack: a guess at common names from one outside address, then a slow retry on three real accounts, then a success.
  ["admin", "administrator", "backup", "guest", "test", "scanner"].forEach((user, i) => events.push(logon(h(1, 58, 12) + i * 2, "4625", user, ATTACKER_IP, "3", "0xC000006D / 0xC0000064")));
  ["m.rossi", "t.nguyen", "a.khan"].forEach((user, i) => events.push(logon(h(1, 58, 25) + i * 2, "4625", user, ATTACKER_IP, "3", "0xC000006D / 0xC000006A")));
  ["m.rossi", "t.nguyen", "a.khan"].forEach((user, i) => events.push(logon(h(2, 30, 41) + i * 2, "4625", user, ATTACKER_IP, "3", "0xC000006D / 0xC000006A")));
  events.push(logon(h(3, 12, 44), "4624", COMPROMISED_ACCOUNT, ATTACKER_IP, "3"), logon(h(3, 12, 46), "4624", COMPROMISED_ACCOUNT, ATTACKER_IP, RDP_LOGON_TYPE));
  events.sort((a, b) => a.ts - b.ts || a.id - b.id);
  return events.map((event, index) => ({ ...event, id: index + 1 }));
}

export const LOGON_EVENTS = build();
export const ATTACKER_FAILURES = LOGON_EVENTS.filter((e) => e.fields.event_id === "4625" && e.fields.src_ip === ATTACKER_IP).length;

export const LOGON_ASSETS = [
  { ip: "10.20.30.20", name: "NFS-FS01", note: "File server. Reachable from the internet for remote administration. Security log: 4624 logon, 4625 failed logon." },
  { ip: "10.20.60.14", name: "Finance workstation", note: "Where m.rossi, t.nguyen and j.patel sit. Logon type 2 means at the keyboard." },
  { ip: "10.20.30.70", name: "NFS-BKP01", note: "Backup server. Its service account svc.backup uses logon type 4 (batch) and 5 (service)." },
  { ip: "10.20.30.60", name: "IT admin jump host", note: "adm.kowalski signs in from here by remote desktop." },
];
