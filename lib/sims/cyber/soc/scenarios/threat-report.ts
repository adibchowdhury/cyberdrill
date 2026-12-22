import { clock } from "../query";
import type { LogEvent, LogSource, SocAlert } from "../types";

/** Northwind Freight Ltd. Every address is private (RFC 1918) or reserved for documentation (RFC 5737). */
export const DAY = "Dec 18";
/** Indicators from the vendor report REP-2026-114. Written plainly here because the learner types them into searches. */
export const REPORT_IP = "198.51.100.77";
export const REPORT_DOMAIN = "update-check.example";
export const REPORT_AGENT = "CorpSync/1.0";
export const HIT_HOST = "FIN-PC-03";
export const HIT_IP = "10.20.60.12";
export const SHARED_HOST = "SAL-LT-02";
export const SHARED_IP = "10.20.50.31";
export const CDN_IP = "192.0.2.150";
export const RESOLVER_IP = "192.0.2.53";
/** Connections from the finance PC to the report's address across the day. */
export let HIT_CONNECTIONS = 0;

export const ALERT_HIT = "FEED-5501";
export const ALERT_SHARED = "FEED-5502";
export const ALERT_CDN = "FEED-5503";

let nextId = 1;
function ev(source: LogSource, ts: number, host: string, fields: Record<string, string>, raw: string): LogEvent {
  return { id: nextId++, ts, source, host, fields, raw: `${DAY} ${clock(ts)} ${host} ${raw}` };
}
const fw = (ts: number, src: string, dst: string) => ev("firewall", ts, "nfs-fw01", { action: "allow", src_ip: src, dst_ip: dst, dst_port: "443", proto: "tcp" }, `nfs-fw01 ACCEPT tcp ${src} -> ${dst}:443`);
const dns = (ts: number, src: string, query: string, rcode = "NOERROR") => ev("dns", ts, "nfs-dns01", { src_ip: src, query, rcode }, `nfs-dns01 ${src} query=${query} rcode=${rcode}`);
const proxy = (ts: number, src: string, user: string, host: string, path: string, agent: string) =>
  ev("proxy", ts, "nfs-proxy01", { src_ip: src, user, url_host: host, method: "GET", status: "200", user_agent: agent, path }, `nfs-proxy01 ${src} ${user} GET https://${host}${path} 200 "${agent}"`);
const proc = (ts: number, host: string, user: string, parent: string, image: string, command: string) =>
  ev("windows_security", ts, host, { event_id: "4688", user, src_ip: "", logon_type: "", process: image, parent }, `Security 4688 New process: ${image}. Parent: ${parent}. Account: ${user}. Command line: ${command}`);

const h = (hours: number, minutes = 0, seconds = 0) => hours * 3600 + minutes * 60 + seconds;

function build(): LogEvent[] {
  nextId = 1;
  const events: LogEvent[] = [];
  const staff: [string, string][] = [["10.20.50.22", "priya.nair"], [SHARED_IP, "tomas.novak"], ["10.20.50.44", "dana.lee"], [HIT_IP, "mia.chen"]];
  const sites = ["intranet.example.com", "mail.example.com", "docs.example.com", "news.example.org"];
  for (let i = 0; i < 40; i++) {
    const [ip, user] = staff[i % staff.length];
    events.push(proxy(h(8, 5) + i * 600, ip, user, sites[i % sites.length], "/", "Mozilla/5.0 (Windows NT 10.0) Chrome/120"));
  }
  // Normal Office use across the office, so a Word parent is not unique to the attack.
  for (let i = 0; i < 12; i++) events.push(proc(h(8, 10) + i * 1500, ["FIN-PC-03", "SAL-LT-02", "OPS-PC-01"][i % 3], ["mia.chen", "tomas.novak", "priya.nair"][i % 3], "explorer.exe", "WINWORD.EXE", `WINWORD.EXE "C:\\Docs\\file-${i}.docx"`));
  // The finance PC: invoice document starts PowerShell, a task runs a loader from Temp, then it calls the report's address.
  events.push(proc(h(9, 15, 5), HIT_HOST, "mia.chen", "explorer.exe", "WINWORD.EXE", 'WINWORD.EXE "C:\\Users\\mia.chen\\Downloads\\invoice-0041.docm"'));
  events.push(proc(h(9, 15, 12), HIT_HOST, "mia.chen", "WINWORD.EXE", "powershell.exe", "powershell.exe -NoProfile -WindowStyle Hidden -EncodedCommand JABjAGwAaQBl..."));
  events.push(proc(h(9, 17), HIT_HOST, "mia.chen", "powershell.exe", "schtasks.exe", 'schtasks.exe /create /tn "Sync Check" /tr C:\\Users\\mia.chen\\AppData\\Local\\Temp\\loader.exe /sc onlogon'));
  events.push(dns(h(9, 15, 40), HIT_IP, REPORT_DOMAIN));
  events.push(dns(h(9, 15, 41), RESOLVER_IP, "resolver-check.example"));
  HIT_CONNECTIONS = 0;
  for (let ts = h(9, 16); ts < h(11, 16); ts += 600) {
    events.push(fw(ts, HIT_IP, REPORT_IP));
    events.push(proxy(ts + 1, HIT_IP, "mia.chen", REPORT_DOMAIN, "/api/v2/ping", REPORT_AGENT));
    HIT_CONNECTIONS += 1;
  }
  // A salesperson's laptop reaches the same address on shared hosting, for an ordinary web app. No report domain, no agent string.
  for (let i = 0; i < 4; i++) {
    events.push(fw(h(10, 30) + i * 1800, SHARED_IP, REPORT_IP));
    events.push(proxy(h(10, 30) + i * 1800 + 1, SHARED_IP, "tomas.novak", "quotes-portal.example.net", "/q4", "Mozilla/5.0 (Windows NT 10.0) Chrome/120"));
  }
  events.push(dns(h(10, 29, 58), SHARED_IP, "quotes-portal.example.net"));
  // Feed matches that are benign: a CDN and a public resolver.
  for (let i = 0; i < 6; i++) events.push(fw(h(8, 30) + i * 3000, "10.20.50.22", CDN_IP));
  for (let i = 0; i < 6; i++) events.push(dns(h(8, 31) + i * 3000, "10.20.50.22", "cdn-assets.example.net"));
  for (let i = 0; i < 6; i++) events.push(fw(h(8, 0) + i * 5000, "10.20.50.44", RESOLVER_IP));
  events.sort((a, b) => a.ts - b.ts || a.id - b.id);
  return events.map((event, index) => ({ ...event, id: index + 1 }));
}

export const REPORT_EVENTS = build();

export const REPORT_ASSETS = [
  { ip: HIT_IP, name: HIT_HOST, note: "Finance PC used by mia.chen. Opens invoice attachments every day." },
  { ip: SHARED_IP, name: SHARED_HOST, note: "Sales laptop used by tomas.novak. Uses the supplier quotes portal." },
  { ip: REPORT_IP, name: "Report address", note: "Hosted at a shared cloud provider: other, innocent sites can sit behind the same address." },
  { ip: CDN_IP, name: "Content delivery network", note: "Serves the company's own web assets. Matched the free feed." },
  { ip: RESOLVER_IP, name: "Public DNS resolver", note: "Used by staff laptops. Matched the free feed." },
  { ip: "-", name: "Log coverage", note: "Proxy logs are kept 30 days, firewall logs 90 days, DNS logs 30 days. Only one day is loaded in this exercise." },
];

export const REPORT_ALERTS: SocAlert[] = [
  {
    id: ALERT_HIT,
    title: "Feed match: connection to a reported command-and-control address",
    severity: "high",
    time: "09:16",
    pivot: `source=dns query=${REPORT_DOMAIN}`,
    detail: [`Source: ${HIT_HOST} (${HIT_IP})   Destination: ${REPORT_IP}:443`, "Matched indicator from report REP-2026-114.", "Context to check: the domain it asked for, the User-Agent and path in the proxy log, and what the host ran just before."],
    answer: "escalate",
  },
  {
    id: ALERT_SHARED,
    title: "Feed match: connection to a reported command-and-control address",
    severity: "high",
    time: "10:30",
    pivot: `source=proxy src_ip=${SHARED_IP}`,
    detail: [`Source: ${SHARED_HOST} (${SHARED_IP})   Destination: ${REPORT_IP}:443`, "Matched indicator from report REP-2026-114.", "Context to check: the domain it asked for and what the request looked like."],
    answer: "false-positive",
  },
  {
    id: ALERT_CDN,
    title: "Feed match: address on a free threat feed",
    severity: "low",
    time: "08:30",
    pivot: `source=firewall dst_ip=${CDN_IP}`,
    detail: ["Source: staff laptop   Destination: the company's content delivery network.", "The free feed has no first-seen or expiry date for this entry."],
    answer: "false-positive",
  },
];
