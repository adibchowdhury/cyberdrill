import type { ConnectionInfo, DnsRow, FirewallRow, ProcessInfo, Scenario } from "../types";

/**
 * Module 4 scenario. Every address comes from the ranges reserved for documentation
 * (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24) or from private ranges, and every name is under
 * example.com, example.net or example.org (RFC 2606), as the module's lessons do.
 *
 * LAPTOP-JLEE (10.0.4.23) checks in to telemetry-sync.example.net (203.0.113.45) every minute.
 * Two decoys keep the learner honest: a vendor updater that also repeats, and ordinary traffic.
 */
export const HOST = "10.0.4.23";
export const HOST_NAME = "LAPTOP-JLEE";
export const SUSPICIOUS_DESTINATION = "203.0.113.45";
export const SUSPICIOUS_NAME = "telemetry-sync.example.net";
export const SUSPICIOUS_PID = 4812;
export const DECOY_NAME = "updates.vendor-example.com";
export const DECOY_DESTINATION = "192.0.2.80";

const RESOLVER = "10.0.0.2";
const DAY = "2026-12-15";
const START = 8 * 3600;
const END = 10 * 3600;

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clock(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${DAY} ${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

type Draft = Omit<FirewallRow, "id" | "time"> & { at: number };
type DnsDraft = Omit<DnsRow, "id" | "time"> & { at: number };

const NORMAL_NAMES: { name: string; answer: string; ttl: number; port: number }[] = [
  { name: "intranet.example.com", answer: "198.51.100.10", ttl: 300, port: 443 },
  { name: "mail.example.com", answer: "198.51.100.20", ttl: 300, port: 443 },
  { name: "files.example.com", answer: "10.0.0.5", ttl: 600, port: 445 },
];

export function createSuspiciousConnectionScenario(): Scenario {
  const rng = mulberry32(4004);
  const pick = (low: number, high: number) => low + Math.floor(rng() * (high - low + 1));
  const rows: Draft[] = [];
  const lookups: DnsDraft[] = [];

  function query(at: number, client: string, name: string, answer: string, ttl: number) {
    const nx = answer === "";
    lookups.push({ at, client, type: "A", name, rcode: nx ? "NXDOMAIN" : "NOERROR", answer: nx ? "-" : answer, ttl: nx ? 0 : ttl });
    rows.push({ at, action: "ALLOW", protocol: "UDP", src: client, sport: pick(49200, 65000), dst: RESOLVER, dport: 53, bytesOut: pick(60, 90), bytesIn: nx ? pick(100, 120) : pick(90, 130), source: "dns" });
  }

  // The suspicious beacon: one lookup and one connection a minute, nearly the same size each time.
  for (let at = START + 2, n = 0; at < END; at += 60, n += 1) {
    const jitter = at === 9 * 3600 + 14 * 60 + 2 ? 0 : pick(0, 1);
    query(at - 1, HOST, SUSPICIOUS_NAME, SUSPICIOUS_DESTINATION, 60);
    rows.push({
      at: at + jitter,
      action: "ALLOW",
      protocol: "TCP",
      src: HOST,
      sport: at === 9 * 3600 + 14 * 60 + 2 ? 51544 : 49800 + n * 13 + pick(0, 9),
      dst: SUSPICIOUS_DESTINATION,
      dport: 443,
      bytesOut: at === 9 * 3600 + 14 * 60 + 2 ? 5120 : pick(5080, 5160),
      bytesIn: at === 9 * 3600 + 14 * 60 + 2 ? 1480 : pick(1440, 1500),
      source: "beacon",
    });
  }

  // Decoy: a vendor updater on a print server host that also repeats, every five minutes.
  for (let at = START + 25; at < END; at += 300) {
    query(at - 1, "10.0.4.57", DECOY_NAME, DECOY_DESTINATION, 300);
    rows.push({ at, action: "ALLOW", protocol: "TCP", src: "10.0.4.57", sport: pick(49200, 65000), dst: DECOY_DESTINATION, dport: 443, bytesOut: pick(800, 1100), bytesIn: pick(60000, 90000), source: "decoy" });
  }

  // Ordinary working traffic from a dozen hosts, including the laptop's own browsing.
  const hosts = ["10.0.4.12", "10.0.4.15", "10.0.4.18", "10.0.4.23", "10.0.4.23", "10.0.4.27", "10.0.4.31", "10.0.4.34", "10.0.4.40", "10.0.4.44"];
  for (let index = 0; index < 180; index += 1) {
    const at = pick(START, END - 1);
    const client = hosts[pick(0, hosts.length - 1)];
    const target = NORMAL_NAMES[pick(0, NORMAL_NAMES.length - 1)];
    if (rng() < 0.4) query(at - 1, client, target.name, target.answer, target.ttl);
    rows.push({ at, action: "ALLOW", protocol: "TCP", src: client, sport: pick(49200, 65000), dst: target.answer, dport: target.port, bytesOut: pick(600, 24000), bytesIn: pick(2000, 480000), source: "normal" });
  }
  for (let at = START + 40; at < END; at += 1800) {
    for (const client of hosts.slice(0, 6)) {
      rows.push({ at: at + pick(0, 20), action: "ALLOW", protocol: "UDP", src: client, sport: 123, dst: RESOLVER, dport: 123, bytesOut: 76, bytesIn: 76, source: "ntp" });
    }
  }
  // A mistyped name or two: NXDOMAIN on its own is not an attack.
  query(START + 1630, "10.0.4.31", "intarnet.example.com", "", 0);
  query(START + 4210, "10.0.4.18", "mial.example.com", "", 0);
  // The firewall also denies a little unsolicited inbound traffic from the internet.
  for (let index = 0; index < 5; index += 1) {
    rows.push({ at: pick(START, END - 1), action: "DENY", protocol: "TCP", src: "203.0.113.9", sport: pick(40000, 60000), dst: "198.51.100.2", dport: 3389, bytesOut: 0, bytesIn: 0, source: "denied" });
  }

  const firewall: FirewallRow[] = rows
    .sort((left, right) => left.at - right.at)
    .map(({ at, ...row }, index) => ({ ...row, id: index + 1, time: clock(at) }));
  const dns: DnsRow[] = lookups
    .sort((left, right) => left.at - right.at)
    .map(({ at, ...row }, index) => ({ ...row, id: index + 1, time: clock(at) }));

  const processes: ProcessInfo[] = [
    { id: SUSPICIOUS_PID, name: "winupdsvc", path: "C:\\Users\\jlee\\AppData\\Local\\Temp\\winupdsvc.exe", company: "", startTime: "12/15/2026 7:58:41 AM", handles: 212, npm: 9, pm: 9840, ws: 17420, cpu: 41.3, session: 1 },
    { id: 3320, name: "msedge", path: "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe", company: "Microsoft Corporation", startTime: "12/15/2026 8:03:12 AM", handles: 1584, npm: 61, pm: 182000, ws: 241300, cpu: 512.9, session: 1 },
    { id: 2764, name: "OUTLOOK", path: "C:\\Program Files\\Microsoft Office\\root\\Office16\\OUTLOOK.EXE", company: "Microsoft Corporation", startTime: "12/15/2026 8:01:57 AM", handles: 2210, npm: 88, pm: 214300, ws: 289100, cpu: 188.2, session: 1 },
    { id: 4, name: "System", path: "", company: "", startTime: "12/15/2026 7:51:03 AM", handles: 4590, npm: 0, pm: 192, ws: 148, cpu: 96.7, session: 0 },
  ];
  const connections: ConnectionInfo[] = [
    { localAddress: HOST, localPort: 52210, remoteAddress: SUSPICIOUS_DESTINATION, remotePort: 443, state: "Established", owningProcess: SUSPICIOUS_PID },
    { localAddress: HOST, localPort: 50122, remoteAddress: "198.51.100.10", remotePort: 443, state: "Established", owningProcess: 3320 },
    { localAddress: HOST, localPort: 50388, remoteAddress: "198.51.100.20", remotePort: 443, state: "Established", owningProcess: 2764 },
    { localAddress: HOST, localPort: 50405, remoteAddress: "10.0.0.5", remotePort: 445, state: "Established", owningProcess: 4 },
  ];

  const records: Scenario["records"] = {
    [SUSPICIOUS_NAME]: {
      address: SUSPICIOUS_DESTINATION,
      lines: [
        `Domain:            ${SUSPICIOUS_NAME}`,
        "Registered:        2026-12-09 (6 days ago)",
        "Registrant:        Privacy protected",
        "Name servers:      ns1.freedns-host.example, ns2.freedns-host.example",
        "Category:          Uncategorised",
        "Seen on this network: first 2026-12-09, from 1 host (10.0.4.23)",
      ],
    },
    [DECOY_NAME]: {
      address: DECOY_DESTINATION,
      lines: [
        `Domain:            ${DECOY_NAME}`,
        "Registered:        2011-03-02 (15 years ago)",
        "Registrant:        Vendor Example Ltd",
        "Name servers:      ns1.vendor-example.com, ns2.vendor-example.com",
        "Category:          Software updates (approved vendor)",
        "Seen on this network: first 2025-02-11, from 1 host (10.0.4.57)",
      ],
    },
    "intranet.example.com": {
      address: "198.51.100.10",
      lines: ["Domain:            intranet.example.com", "Registered:        2004-06-18 (22 years ago)", "Registrant:        Example Company (our own domain)", "Category:          Business application"],
    },
    "mail.example.com": {
      address: "198.51.100.20",
      lines: ["Domain:            mail.example.com", "Registered:        2004-06-18 (22 years ago)", "Registrant:        Example Company (our own domain)", "Category:          Business application"],
    },
    "files.example.com": {
      address: "10.0.0.5",
      lines: ["Domain:            files.example.com", "Registrant:        Example Company (our own domain)", "Category:          Internal file server"],
    },
    [SUSPICIOUS_DESTINATION]: {
      lines: [
        `Address:           ${SUSPICIOUS_DESTINATION}`,
        "Reverse DNS (PTR): none",
        "Network:           203.0.113.0/24, shared virtual server hosting",
        "Seen on this network: first 2026-12-09, from 1 host (10.0.4.23)",
      ],
    },
    [DECOY_DESTINATION]: {
      lines: [
        `Address:           ${DECOY_DESTINATION}`,
        `Reverse DNS (PTR): ${DECOY_NAME}`,
        "Network:           192.0.2.0/24, Vendor Example Ltd",
        "Seen on this network: first 2025-02-11, from 1 host (10.0.4.57)",
      ],
    },
  };

  return { host: HOST, hostName: HOST_NAME, resolverName: "dc01.example.com", resolverAddress: RESOLVER, firewall, dns, processes, connections, records };
}
