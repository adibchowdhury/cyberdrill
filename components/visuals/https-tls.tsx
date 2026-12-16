"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A browser opens TCP, runs the TLS handshake, checks the server's certificate, then sends encrypted HTTP.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "Browser", detail: "10.0.10.21", mono: true, wide: { x: 90, y: 170 }, narrow: { x: 70, y: 75 } },
  { id: "router", glyph: "router", label: "Gateway", wide: { x: 290, y: 170 }, narrow: { x: 70, y: 200 } },
  { id: "web", glyph: "server", label: "Web server", detail: "www.example.com", mono: true, wide: { x: 600, y: 105 }, narrow: { x: 250, y: 330 } },
  { id: "ca", glyph: "cloud", label: "Trusted CA", detail: "signed the certificate", wide: { x: 600, y: 270 }, narrow: { x: 250, y: 200 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "router" },
  { from: "router", to: "web", kind: "wan" },
  { from: "ca", to: "web", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "Office network", tone: "lan", wide: { x: 14, y: 30, w: 360, h: 285 }, narrow: { x: 8, y: 8, w: 324, h: 270 } },
  { label: "The internet", tone: "internet", wide: { x: 440, y: 30, w: 246, h: 285 }, narrow: { x: 8, y: 296, w: 324, h: 150 } },
];

const flows: MapFlow[] = [
  { path: ["laptop", "router", "web"], roundTrip: true, at: 0, speed: 170, text: "S", color: COLORS.amber, label: "TCP connection to port 443" },
  { path: ["laptop", "router", "web"], at: 4, speed: 170, text: "Hi", color: COLORS.violet, label: "TLS handshake" },
  { path: ["web", "router", "laptop"], at: 5.2, speed: 170, text: "Cert", color: COLORS.violet, quiet: true },
  { path: ["laptop", "router", "web"], at: 9, speed: 170, text: "GET", color: COLORS.green, roundTrip: true, label: "Encrypted HTTP request" },
];

const tags: MapTag[] = [
  { node: "web", text: "Certificate: www.example.com", color: COLORS.violet, from: 5, to: 8.4, place: "above", narrowShift: { x: -20, y: 0 } },
  { node: "laptop", text: "Checking...", color: COLORS.amber, from: 6.4, to: 8.4, place: "above" },
  { node: "web", text: "200 OK", color: COLORS.green, mono: true, from: 11.6, to: 14, place: "above" },
];

const tables: MapTable[] = [
  {
    node: "laptop",
    title: "Browser checks",
    place: "below",
    width: 190,
    narrowShift: { x: 50, y: 0 },
    rows: [
      { text: "Name matches", from: 7 },
      { text: "Signed by trusted CA", from: 7.5 },
      { text: "Not expired", from: 8 },
    ],
  },
];

export function HttpsTls() {
  return (
    <NetworkMap
      title="HTTPS: TCP, then TLS, then HTTP"
      description="A browser opens a TCP connection to a web server on port 443. It starts a TLS handshake, and the server answers with its certificate for www.example.com. The browser checks that the name matches, the certificate is signed by a trusted authority and has not expired. Only then does it send its HTTP request, encrypted, and get a 200 OK back."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={15}
      size={{ wide: [700, 350], narrow: [340, 460] }}
    />
  );
}
