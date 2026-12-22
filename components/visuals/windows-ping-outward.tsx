"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Test outward from the PC: the gateway answers, an outside address answers, the name lookup does not.
const nodes: MapNode[] = [
  { id: "pc", glyph: "laptop", label: "Windows PC", detail: "10.20.30.20", mono: true, wide: { x: 80, y: 130 }, narrow: { x: 60, y: 80 } },
  { id: "sw", glyph: "switch", label: "Switch", wide: { x: 225, y: 130 }, narrow: { x: 170, y: 80 } },
  { id: "gw", glyph: "router", label: "Default gateway", detail: "10.20.30.1", mono: true, wide: { x: 380, y: 130 }, narrow: { x: 280, y: 80 } },
  { id: "dns", glyph: "server", label: "DNS server", detail: "10.20.30.53", mono: true, wide: { x: 225, y: 270 }, narrow: { x: 170, y: 190 } },
  { id: "net", glyph: "cloud", label: "Internet", detail: "203.0.113.8", mono: true, wide: { x: 620, y: 130 }, narrow: { x: 280, y: 330 } },
];

const links: MapLink[] = [
  { from: "pc", to: "sw" },
  { from: "sw", to: "gw" },
  { from: "sw", to: "dns" },
  { from: "gw", to: "net", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "Office network", tone: "lan", wide: { x: 14, y: 30, w: 440, h: 300 }, narrow: { x: 8, y: 14, w: 324, h: 250 } },
];

const flows: MapFlow[] = [
  { path: ["pc", "sw", "gw"], color: COLORS.green, label: "Ping answered", at: 0.5, roundTrip: true, speed: 200 },
  { path: ["pc", "sw", "gw", "net"], color: COLORS.green, label: "Ping answered", at: 4, roundTrip: true, speed: 200 },
  { path: ["pc", "sw", "dns"], color: COLORS.red, label: "Name lookup: no answer", at: 8.5, drop: true, speed: 200 },
];

const tags: MapTag[] = [
  { node: "gw", text: "Layer 3 works", color: COLORS.green, place: "below", from: 2.5, to: 12 },
  { node: "dns", text: "Fault is here", color: COLORS.red, place: "below", from: 10.5, to: 14 },
];

const rows = [
  { text: "127.0.0.1       OK", from: 0.3 },
  { text: "10.20.30.20     OK", from: 0.5 },
  { text: "10.20.30.1      OK", from: 2.5 },
  { text: "203.0.113.8     OK", from: 6.5 },
  { text: "www.example.com FAIL", from: 10.5 },
];

const tables: MapTable[] = [
  { node: "net", title: "Tests from the PC", place: "below", width: 190, shift: { x: 0, y: 20 }, only: "wide", rows },
  { node: "net", title: "Tests from the PC", place: "left", width: 200, narrowShift: { x: -10, y: 60 }, only: "narrow", rows },
];

export function WindowsPingOutward() {
  return (
    <NetworkMap
      title="Test outward until something fails"
      description="A Windows PC tests outward step by step. Pinging its own address and the default gateway 10.20.30.1 works, and so does pinging an address on the internet. Looking up a name sends a query to the DNS server, and no answer comes back, so the fault is in name resolution, not in the network path."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={15}
      size={{ wide: [724, 360], narrow: [340, 520] }}
    />
  );
}
