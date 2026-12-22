import { clock } from "../query";
import type { FwRule, LogEvent, Probe } from "../types";

/** Northwind Freight Ltd's web shop. Every address is private (RFC 1918) or reserved for documentation (RFC 5737). */
export const DAY = "Dec 18";
export const WEB_IP = "10.20.70.20";
export const PROXY_IP = "10.20.71.10";
export const TOP_PATH = "/search";
/** The most requests any single attacking address sent. Many addresses sent almost as many, so blocking the busiest does nothing. */
export const MAX_PER_ADDRESS = 6;

let nextId = 1;
function req(ts: number, ip: string, path: string): LogEvent {
  return {
    id: nextId++,
    ts,
    source: "proxy",
    host: "shop-proxy01",
    fields: { src_ip: ip, user: "-", url_host: "shop.example.com", url_path: path, method: "GET", status: "200", day: "today" },
    raw: `${DAY} ${clock(ts)} shop-proxy01 [today] ${ip} GET https://shop.example.com${path} 200`,
  };
}

function build(): LogEvent[] {
  nextId = 1;
  const events: LogEvent[] = [];
  const h = (hours: number, minutes = 0, seconds = 0) => hours * 3600 + minutes * 60 + seconds;
  // Customers: a few dozen addresses browsing, a handful of checkouts.
  const pages: [string, number][] = [["/", 150], ["/product/114", 80], ["/checkout", 30]];
  let c = 0;
  for (const [path, count] of pages) for (let i = 0; i < count; i++) events.push(req(h(18, 0) + (c++ % 3600), `203.0.113.${100 + (i % 40)}`, path));
  // The flood: 120 outside addresses each ask for the expensive search page 3 to 6 times.
  for (let a = 1; a <= 120; a++) {
    const count = 3 + (a % 4);
    for (let i = 0; i < count; i++) events.push(req(h(19, 10) + ((a * 7 + i * 131) % 2400), `198.51.100.${a}`, "/search"));
  }
  events.sort((a, b) => a.ts - b.ts || a.id - b.id);
  return events.map((event, index) => ({ ...event, id: index + 1 }));
}

export const FLOOD_EVENTS = build();

export const FLOOD_RULES: FwRule[] = [
  { id: 1, action: "allow", proto: "tcp", src: "any", dst: WEB_IP, port: "443", comment: "Shop HTTPS, direct from the internet" },
  { id: 2, action: "allow", proto: "tcp", src: "10.20.70.0/24", dst: "any", port: "443", comment: "Servers: outbound web, unrestricted" },
];

export const FLOOD_PROBES: Probe[] = [
  { id: "customer-proxy", label: "A customer to the reverse proxy on HTTPS", proto: "tcp", src: "203.0.113.104", dst: PROXY_IP, port: 443 },
  { id: "flood-direct", label: "An attacking address straight to the web server on HTTPS", proto: "tcp", src: "198.51.100.77", dst: WEB_IP, port: 443 },
  { id: "proxy-backend", label: "The reverse proxy to the web server on 8080", proto: "tcp", src: PROXY_IP, dst: WEB_IP, port: 8080 },
  { id: "server-egress", label: "The web server to an unknown outside host on HTTPS", proto: "tcp", src: WEB_IP, dst: "192.0.2.50", port: 443 },
];

export const FLOOD_ASSETS = [
  { ip: WEB_IP, name: "shop-web01", note: "The shop web server. Built to sit behind the reverse proxy and listen on 8080." },
  { ip: PROXY_IP, name: "shop-proxy01", note: "Reverse proxy and WAF in the DMZ, already installed. It logs every request as source proxy. Customers should reach it on 443." },
  { ip: "10.20.30.1", name: "nfs-fw01", note: "Firewall. Rules are read top to bottom, the first match wins, and anything with no match is dropped." },
];
