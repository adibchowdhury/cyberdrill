"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A browser receives a server's certificate and follows the signatures back to a root CA it already trusts.
const nodes: MapNode[] = [
  { id: "browser", glyph: "laptop", label: "Browser", detail: "10.0.10.21", mono: true, wide: { x: 90, y: 100 }, narrow: { x: 90, y: 400 } },
  { id: "root", glyph: "server", label: "Root CA", detail: "in the trust store", wide: { x: 90, y: 290 }, narrow: { x: 250, y: 400 } },
  { id: "server", glyph: "server", label: "Web server", detail: "www.example.com", wide: { x: 580, y: 100 }, narrow: { x: 170, y: 70 } },
  { id: "inter", glyph: "server", label: "Intermediate CA", wide: { x: 580, y: 290 }, narrow: { x: 170, y: 220 } },
];

const links: MapLink[] = [
  { from: "browser", to: "server", kind: "wan" },
  { from: "server", to: "inter", label: "signed by" },
  { from: "inter", to: "root", kind: "wan", label: "signed by" },
];

const zones: MapZone[] = [
  { label: "Your computer", tone: "lan", wide: { x: 14, y: 14, w: 230, h: 332 }, narrow: { x: 8, y: 330, w: 324, h: 200 } },
  { label: "Internet", tone: "internet", wide: { x: 440, y: 14, w: 246, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 290 } },
];

const ask = { color: COLORS.amber, label: "HTTPS request" };
const present = { color: COLORS.violet, label: "Certificate chain sent back" };
const check = { color: COLORS.green, label: "Chain checked against trusted roots" };

const flows: MapFlow[] = [
  { path: ["browser", "server"], at: 0, speed: 200, ...ask },
  { path: ["server", "browser"], at: 2.2, speed: 200, ...present },
  { path: ["browser", "root"], roundTrip: true, at: 6.5, speed: 160, ...check },
];

const tags: MapTag[] = [
  { node: "browser", text: "Name matches", color: COLORS.green, place: "below", from: 4.6, to: 6.5, narrowShift: { x: 0, y: 0 } },
  { node: "browser", text: "Dates valid", color: COLORS.green, place: "below", from: 6.5, to: 8.5, narrowShift: { x: 0, y: 0 } },
  { node: "root", text: "Trusted: connection allowed", color: COLORS.green, place: "above", from: 9, to: 14, narrowShift: { x: 0, y: 0 } },
];

export function CertificateChain() {
  return (
    <NetworkMap
      title="A certificate chain: why the browser trusts a server"
      description="A browser connects to a web server over HTTPS. The server sends its certificate, which is signed by an intermediate certificate authority, which is signed by a root certificate authority. The browser checks that the name matches and the dates are valid, follows the signatures to a root already in its trust store, and then allows the connection."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={14.5}
      size={{ wide: [700, 360], narrow: [340, 540] }}
    />
  );
}
