import { clock } from "../query";
import type { LogEvent, Probe, SocAlert } from "../types";

/** Northwind Freight Ltd. Every address is private (RFC 1918) or reserved for documentation (RFC 5737). */
export const SENSOR = "nfs-zeek01";
export const DAY = "Dec 16";
export const LAPTOP_IP = "10.20.30.41";
export const BEACON_IP = "203.0.113.50";
export const BEACON_NAME = "files.example.net";
export const UPDATER_IP = "10.20.30.17";
export const UPDATE_DST = "198.51.100.10";
export const BROWSER_IP = "10.20.30.22";
export const BROWSE_DST = "192.0.2.80";

export const ALERT_ID = "NSM-3107";
export const UPDATER_ALERT_ID = "NSM-3110";

/** Invented JA4-style fingerprints. The shapes follow the JA4 format; the values are made up for this exercise. */
export const JA4_BROWSER = "t13d1516h2_8daaf6152771_b0da82dd1658";
export const JA4_EDGE = "t13d1517h2_8daaf6152771_7a1f6e0c2b94";
export const JA4_BACKUP = "t13d1011h1_5f2c7b9a4e18_c3d9a02e71f5";
export const JA4_ODD = "t13d0910h1_3e91d4a7c2b6_91ab7e04d3c8";

let seed = 20261216;
const random = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const between = (low: number, high: number) => low + Math.floor(random() * (high - low + 1));

let nextId = 1;
let uidCounter = 0;
const uid = () => `C${(++uidCounter).toString(36).padStart(5, "0")}q4mXw`;

function conn(ts: number, src: string, dst: string, port: number, gap: number | null, orig: number, resp: number, duration: string): LogEvent {
  const id = uid();
  return {
    id: nextId++,
    ts,
    source: "zeek_conn",
    host: SENSOR,
    fields: { uid: id, src_ip: src, dst_ip: dst, dst_port: String(port), proto: "tcp", service: port === 443 ? "ssl" : "-", duration, orig_bytes: String(orig), resp_bytes: String(resp), gap: gap === null ? "-" : String(gap) },
    raw: `${DAY} ${clock(ts)} ${SENSOR} conn.log uid=${id} id.orig_h=${src} id.resp_h=${dst} id.resp_p=${port} proto=tcp service=${port === 443 ? "ssl" : "-"} duration=${duration} orig_bytes=${orig} resp_bytes=${resp} conn_state=SF`,
  };
}

function ssl(base: LogEvent, name: string, ja4: string): LogEvent {
  return {
    id: nextId++,
    ts: base.ts,
    source: "zeek_ssl",
    host: SENSOR,
    fields: { uid: base.fields.uid, src_ip: base.fields.src_ip, dst_ip: base.fields.dst_ip, server_name: name, version: "TLSv13", ja4 },
    raw: `${DAY} ${clock(base.ts)} ${SENSOR} ssl.log uid=${base.fields.uid} id.orig_h=${base.fields.src_ip} id.resp_h=${base.fields.dst_ip} server_name=${name} version=TLSv13 ja4=${ja4}`,
  };
}

function dns(ts: number, src: string, query: string, answer: string): LogEvent {
  return { id: nextId++, ts, source: "dns", host: SENSOR, fields: { src_ip: src, query, rcode: "NOERROR" }, raw: `${DAY} ${clock(ts)} ${SENSOR} dns.log id.orig_h=${src} query=${query} qtype=A rcode=NOERROR answers=${answer}` };
}

/** How many connections the laptop made to the beacon address in the 24 hours. Filled in by build(). */
export let BEACON_COUNT = 0;
export const PAIR_B_GAP = 300;

function build(): LogEvent[] {
  nextId = 1;
  uidCounter = 0;
  seed = 20261216;
  const events: LogEvent[] = [];
  const pair = (ts: number, src: string, dst: string, name: string, ja4: string, gap: number | null, orig: number, resp: number, duration: string) => {
    const c = conn(ts, src, dst, 443, gap, orig, resp, duration);
    events.push(c, ssl(c, name, ja4));
    return c;
  };

  // Pair A: the finance laptop calls an outside address about every minute with jitter, all day and night.
  let ts = 25;
  let previous: number | null = null;
  BEACON_COUNT = 0;
  while (ts < 86400) {
    pair(ts, LAPTOP_IP, BEACON_IP, BEACON_NAME, JA4_ODD, previous === null ? null : ts - previous, between(290, 330), between(1150, 1210), `0.${between(6, 9)}`);
    BEACON_COUNT += 1;
    if (BEACON_COUNT % 30 === 1) events.push(dns(ts - 1, LAPTOP_IP, BEACON_NAME, BEACON_IP));
    previous = ts;
    ts += between(49, 71);
  }

  // Pair B: the operating system update check, every 300 seconds almost exactly. Regular, and approved.
  previous = null;
  for (ts = 12; ts < 86400; ts += PAIR_B_GAP + between(-1, 1)) {
    pair(ts, UPDATER_IP, UPDATE_DST, "updates.example.org", JA4_BACKUP, previous === null ? null : ts - previous, 1500, 9000, "1.2");
    previous = ts;
  }
  events.push(dns(11, UPDATER_IP, "updates.example.org", UPDATE_DST));

  // Pair C: a person browsing, in office hours, with no rhythm and varied sizes.
  previous = null;
  let t = 8 * 3600 + 30 * 60;
  for (let i = 0; i < 41; i++) {
    pair(t, BROWSER_IP, BROWSE_DST, "docs.example.com", JA4_BROWSER, previous === null ? null : t - previous, between(800, 4200), between(2000, 40000), `${between(1, 30)}.${between(0, 9)}`);
    previous = t;
    t += between(2, 1500);
    if (t > 17 * 3600 + 45 * 60) break;
  }

  // The rest of the office: each host calls a few sites in the usual way, with the usual fingerprints.
  for (let host = 1; host <= 60; host++) {
    const src = `10.20.${host < 31 ? 30 : 31}.${100 + (host % 31)}`;
    if (src === LAPTOP_IP || src === BROWSER_IP || src === UPDATER_IP) continue;
    const ja4 = host <= 44 ? JA4_BROWSER : host <= 54 ? JA4_EDGE : JA4_BACKUP;
    const name = host > 54 ? "backup.example.com" : ["mail.example.com", "intranet.example.com", "docs.example.com"][host % 3];
    const dst = host > 54 ? "198.51.100.77" : `192.0.2.${10 + (host % 5)}`;
    for (let i = 0; i < 3; i++) pair(8 * 3600 + 900 * host + i * 1900 + between(0, 400), src, dst, name, ja4, null, between(500, 3000), between(1000, 30000), `${between(0, 9)}.${between(0, 9)}`);
  }

  events.sort((a, b) => a.ts - b.ts || a.id - b.id);
  return events.map((event, index) => ({ ...event, id: index + 1 }));
}

export const ZEEK_EVENTS = build();

export const ZEEK_ASSETS = [
  { ip: LAPTOP_IP, name: "FIN-LT-04", note: "Finance laptop used by mia.chen. The Suricata alert names this address. Its TLS fingerprint was not seen on any other host." },
  { ip: UPDATER_IP, name: "SRV-PATCH01", note: "Patch server. Checks the vendor's update site every five minutes. Change CHG-0990 approved it, and it is on the allow list." },
  { ip: BROWSER_IP, name: "FIN-PC-09", note: "Finance workstation used by a person, office hours only." },
  { ip: BEACON_IP, name: BEACON_NAME, note: "Outside address. Domain registered 6 days ago. No other Northwind host contacts it. Not on any allow list." },
  { ip: UPDATE_DST, name: "updates.example.org", note: "Vendor update service. On the allow list as the operating system update check." },
  { ip: "fingerprints", name: "How to read the ja4 values", note: `${JA4_BROWSER} is the managed Chrome build, ${JA4_EDGE} is Edge, ${JA4_BACKUP} is the approved backup and patch agent. These values are invented for the exercise. A fingerprint names a client program, not a person or a malware family.` },
];

export const ZEEK_ALERTS: SocAlert[] = [
  {
    id: ALERT_ID,
    title: "Rare TLS client fingerprint on a finance laptop",
    severity: "low",
    time: "yesterday",
    pivot: `source=zeek_conn src_ip=${LAPTOP_IP} | stats count by dst_ip`,
    detail: [
      `Source: Suricata on the core switch SPAN port.   Host: ${LAPTOP_IP}`,
      `Reason: the TLS fingerprint on this host's outbound connections matches no other host in the last 30 days.`,
      "Dana Whitfield's note: decide whether this is a beacon and write down the evidence. Do not block anything until the team agrees a plan.",
    ],
    answer: "escalate",
  },
  {
    id: UPDATER_ALERT_ID,
    title: "Periodic outbound connections every 300 seconds",
    severity: "medium",
    time: "yesterday",
    pivot: `source=zeek_conn src_ip=${UPDATER_IP}`,
    detail: [
      `Source: the beaconing analytic over conn.log.   Host: ${UPDATER_IP}`,
      "Reason: 288 connections to one destination, gaps within one second of 300.",
      "Context: see the asset list for this host and the destination.",
    ],
    answer: "false-positive",
  },
];

export const ZEEK_PROBES: Probe[] = [];
