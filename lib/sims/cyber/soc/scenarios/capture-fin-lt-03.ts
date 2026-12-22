import { clock } from "../query";
import type { LogEvent, LogSource, Packet } from "../types";

/** Northwind Freight Ltd. All addresses are private or documentation ranges (RFC 1918, RFC 5737). */
export const HOST = "FIN-LT-03";
export const HOST_IP = "10.20.60.14";
export const DAY = "Dec 17";

export const DC_IP = "10.20.30.5";
export const FILE_IP = "10.20.30.40";
export const PRINTER_IP = "10.20.60.40";
export const OTHER_PC_IP = "10.20.60.22";
export const UPDATE_IP = "203.0.113.200";
export const BEACON_IP = "203.0.113.45";
export const BEACON_NAME = "cdn-sync.example.net";
export const BEACON_INTERVAL = 60;
export const DOWNLOAD_IP = "198.51.100.9";
export const DOWNLOAD_STREAM = 7;
export const UPLOAD_IP = "192.0.2.77";
export const UPLOAD_NAME = "files-share.example.org";
export const UPLOAD_MB = 180;

let nextNo = 1;
const packets: Packet[] = [];

function add(time: number, src: string, sport: number, dst: string, dport: number, proto: Packet["proto"], app: Packet["app"], stream: number, info: string, payload = "") {
  packets.push({ no: nextNo++, time: time.toFixed(3), src, sport, dst, dport, proto, app, stream, info, payload });
}

/** One TCP connection from the laptop: handshake, then the packets the caller lists. */
function tcp(stream: number, start: number, dst: string, dport: number, app: Packet["app"], port: number, rest: [number, "out" | "in", string, string?][]) {
  add(start, HOST_IP, port, dst, dport, "TCP", "none", stream, `${port} → ${dport} [SYN] Seq=0 Win=64240 Len=0`);
  add(start + 0.021, dst, dport, HOST_IP, port, "TCP", "none", stream, `${dport} → ${port} [SYN, ACK] Seq=0 Ack=1 Win=65535 Len=0`);
  for (const [offset, direction, info, payload] of rest) {
    if (direction === "out") add(start + offset, HOST_IP, port, dst, dport, "TCP", app, stream, info, payload);
    else add(start + offset, dst, dport, HOST_IP, port, "TCP", app, stream, info, payload);
  }
}

function build() {
  nextNo = 1;
  packets.length = 0;
  // Normal start: the laptop asks the domain controller's resolver for internal names and an update check.
  add(0.002, HOST_IP, 53112, DC_IP, 53, "UDP", "dns", 0, "Standard query 0x31a2 A fileserver.northwind.example", "A fileserver.northwind.example");
  add(0.006, DC_IP, 53, HOST_IP, 53112, "UDP", "dns", 0, `Standard query response 0x31a2 A ${FILE_IP}`, `fileserver.northwind.example A ${FILE_IP}`);
  add(0.4, PRINTER_IP, 137, "10.20.60.255", 137, "UDP", "none", 1, "NBNS Name query NB FINANCE-PRN", "");
  add(0.9, HOST_IP, 53113, DC_IP, 53, "UDP", "dns", 2, "Standard query 0x4c07 A updates.vendor-example.com", "A updates.vendor-example.com");
  add(0.904, DC_IP, 53, HOST_IP, 53113, "UDP", "dns", 2, `Standard query response 0x4c07 A ${UPDATE_IP}`, `updates.vendor-example.com A ${UPDATE_IP}`);
  tcp(3, 1.3, UPDATE_IP, 443, "tls", 50210, [
    [0.05, "out", "Client Hello (SNI=updates.vendor-example.com)", "TLS Client Hello. Server name: updates.vendor-example.com"],
    [0.09, "in", "Server Hello, Certificate, Server Hello Done", "TLS Server Hello. Certificate issued to updates.vendor-example.com"],
    [0.15, "out", "Application Data Len=212"],
    [0.2, "in", "Application Data Len=388"],
  ]);
  add(2.6, OTHER_PC_IP, 53200, DC_IP, 53, "UDP", "dns", 4, "Standard query 0x7718 A intranet.northwind.example", "A intranet.northwind.example");
  tcp(5, 3.1, FILE_IP, 445, "none", 50220, [[0.04, "out", "SMB2 Tree Connect Request \\\\fileserver\\finance"], [0.07, "in", "SMB2 Tree Connect Response"]]);

  // The unknown name and the cleartext download that started it.
  add(8.2, HOST_IP, 53130, DC_IP, 53, "UDP", "dns", 6, "Standard query 0x2b9e A dl.invoice-tools.example.org", "A dl.invoice-tools.example.org");
  add(8.31, DC_IP, 53, HOST_IP, 53130, "UDP", "dns", 6, `Standard query response 0x2b9e A ${DOWNLOAD_IP}`, `dl.invoice-tools.example.org A ${DOWNLOAD_IP}`);
  tcp(DOWNLOAD_STREAM, 8.6, DOWNLOAD_IP, 80, "http", 50301, [
    [0.04, "out", "GET /get/viewer-update.exe HTTP/1.1", "GET /get/viewer-update.exe HTTP/1.1\nHost: dl.invoice-tools.example.org\nUser-Agent: python-requests/2.28.1\nAccept: */*"],
    [0.31, "in", "HTTP/1.1 200 OK (application/x-msdownload)", "HTTP/1.1 200 OK\nContent-Type: application/x-msdownload\nContent-Length: 482304\n\nMZ\u0090 ... This program cannot be run in DOS mode (482,304 bytes: file saved as viewer-update.exe)"],
  ]);

  // The beacon: the name is asked for once, then a short TLS connection to the same address about every minute.
  add(11.9, HOST_IP, 53140, DC_IP, 53, "UDP", "dns", 8, `Standard query 0x6d11 A ${BEACON_NAME}`, `A ${BEACON_NAME}`);
  add(12.01, DC_IP, 53, HOST_IP, 53140, "UDP", "dns", 8, `Standard query response 0x6d11 A ${BEACON_IP}`, `${BEACON_NAME} A ${BEACON_IP}`);
  const beaconTimes = [12.4, 72.9, 132.5, 193.2, 252.8];
  beaconTimes.forEach((at, index) => {
    tcp(10 + index, at, BEACON_IP, 443, "tls", 50400 + index, [
      [0.05, "out", `Client Hello (SNI=${BEACON_NAME})`, `TLS Client Hello. Server name: ${BEACON_NAME}`],
      [0.11, "in", "Server Hello, Certificate, Server Hello Done", `TLS Server Hello. Certificate issued to ${BEACON_NAME}`],
      [0.2, "out", "Application Data Len=96"],
      [0.28, "in", "Application Data Len=64"],
    ]);
  });

  // The upload: a long TLS connection to a new address. The capture ends before it does.
  add(95.0, HOST_IP, 53150, DC_IP, 53, "UDP", "dns", 20, `Standard query 0x0a3c A ${UPLOAD_NAME}`, `A ${UPLOAD_NAME}`);
  add(95.1, DC_IP, 53, HOST_IP, 53150, "UDP", "dns", 20, `Standard query response 0x0a3c A ${UPLOAD_IP}`, `${UPLOAD_NAME} A ${UPLOAD_IP}`);
  tcp(21, 95.4, UPLOAD_IP, 443, "tls", 50500, [
    [0.05, "out", `Client Hello (SNI=${UPLOAD_NAME})`, `TLS Client Hello. Server name: ${UPLOAD_NAME}`],
    [0.12, "in", "Server Hello, Certificate, Server Hello Done", `TLS Server Hello. Certificate issued to ${UPLOAD_NAME}`],
    ...[0.2, 0.21, 0.22, 0.23, 0.24, 0.25].map((offset): [number, "out", string] => [offset, "out", "Application Data [TCP segment of a reassembled PDU] Len=1448"]),
  ]);
  packets.sort((a, b) => Number(a.time) - Number(b.time));
  return packets.map((packet, index) => ({ ...packet, no: index + 1 }));
}

export const CAPTURE_PACKETS: Packet[] = build();
/** Numbers of every packet sent to or from the laptop. */
export const LAPTOP_PACKET_NOS = CAPTURE_PACKETS.filter((packet) => packet.src === HOST_IP || packet.dst === HOST_IP).map((packet) => packet.no);
/** Packets the laptop sends to an address outside 10.0.0.0/8. A correct outside-only filter shows at least these. */
export const OUTSIDE_SENT_NOS = CAPTURE_PACKETS.filter((packet) => packet.src === HOST_IP && !packet.dst.startsWith("10.")).map((packet) => packet.no);
/** Every packet between the laptop and an outside address, replies included. A correct filter shows nothing beyond these. */
export const OUTSIDE_PACKET_NOS = CAPTURE_PACKETS.filter((packet) => (packet.src === HOST_IP && !packet.dst.startsWith("10.")) || (packet.dst === HOST_IP && !packet.src.startsWith("10."))).map((packet) => packet.no);

let nextId = 1;
function other(source: LogSource, ts: number, host: string, fields: Record<string, string>, raw: string): LogEvent {
  return { id: nextId++, ts, source, host, fields, raw: `${DAY} ${clock(ts)} ${raw}` };
}
const fw = (ts: number, src: string, dst: string, port: string, bytes: string) =>
  other("firewall", ts, "nfs-fw01", { action: "allow", src_ip: src, dst_ip: dst, dst_port: port, proto: "tcp" }, `nfs-fw01 ACCEPT tcp ${src} -> ${dst}:${port} bytes=${bytes}`);
const dnsLog = (ts: number, ip: string, query: string) => other("dns", ts, "nfs-dns01", { src_ip: ip, query, rcode: "NOERROR" }, `nfs-dns01 query ${ip} ${query} A NOERROR`);
const h = (hours: number, minutes = 0, seconds = 0) => hours * 3600 + minutes * 60 + seconds;

/** The capture starts at 10:00:00. Flow records come from the firewall, which also saw the whole morning. */
function buildEvents(): LogEvent[] {
  nextId = 1;
  const events: LogEvent[] = [];
  // Baseline: this laptop normally talks to the domain controller, the file server, and the vendor update server.
  for (let i = 0; i < 14; i++) events.push(fw(h(8, 5) + i * 420, HOST_IP, FILE_IP, "445", `${2 + (i % 4)}M`));
  for (let i = 0; i < 6; i++) events.push(fw(h(8, 20) + i * 900, HOST_IP, DC_IP, "389", "40K"));
  for (let i = 0; i < 4; i++) events.push(fw(h(8, 30) + i * 1800, HOST_IP, UPDATE_IP, "443", "1M"));
  for (let i = 0; i < 18; i++) events.push(fw(h(8, 0) + i * 600, OTHER_PC_IP, FILE_IP, "445", `${1 + (i % 3)}M`));
  for (let i = 0; i < 6; i++) events.push(fw(h(8, 40) + i * 1200, OTHER_PC_IP, UPDATE_IP, "443", "1M"));
  for (const name of ["fileserver.northwind.example", "intranet.northwind.example", "updates.vendor-example.com"]) events.push(dnsLog(h(8, 10), HOST_IP, name));
  for (const name of ["intranet.northwind.example", "updates.vendor-example.com"]) events.push(dnsLog(h(8, 12), OTHER_PC_IP, name));
  // The capture window.
  events.push(dnsLog(h(10, 0, 8), HOST_IP, "dl.invoice-tools.example.org"));
  events.push(fw(h(10, 0, 9), HOST_IP, DOWNLOAD_IP, "80", "470K"));
  events.push(dnsLog(h(10, 0, 12), HOST_IP, BEACON_NAME));
  for (let i = 0; i < 12; i++) events.push(fw(h(10, 0, 12) + i * 60 + (i % 3), HOST_IP, BEACON_IP, "443", "3K"));
  events.push(dnsLog(h(10, 1, 35), HOST_IP, UPLOAD_NAME));
  events.push(fw(h(10, 1, 36), HOST_IP, UPLOAD_IP, "443", "58M"));
  events.push(fw(h(10, 3, 5), HOST_IP, UPLOAD_IP, "443", "61M"));
  events.push(fw(h(10, 4, 40), HOST_IP, UPLOAD_IP, "443", "61M"));
  events.sort((a, b) => a.ts - b.ts || a.id - b.id);
  return events.map((event, index) => ({ ...event, id: index + 1 }));
}

export const CAPTURE_EVENTS = buildEvents();

export const CAPTURE_ASSETS = [
  { ip: HOST_IP, name: HOST, note: "Finance laptop used by Maria Costa. Baseline: talks to the domain controller, the file server on SMB (445) and the vendor update server. It never uses the proxy for downloads." },
  { ip: DC_IP, name: "nfs-dc01", note: "Domain controller and the company's DNS resolver." },
  { ip: FILE_IP, name: "nfs-fs01", note: "Main file server." },
  { ip: UPDATE_IP, name: "Vendor update server", note: "Approved: updates.vendor-example.com." },
  { ip: PRINTER_IP, name: "finance-prn", note: "Floor 2 printer. Its broadcast traffic is normal." },
];
