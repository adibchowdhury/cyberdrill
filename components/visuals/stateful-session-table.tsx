"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// An outbound request creates a state table entry, the reply matches it and is
// allowed, and an unsolicited inbound packet matches nothing and is dropped.
const nodes: MapNode[] = [
  { id: "pc", glyph: "laptop", label: "Inside host", detail: "10.0.0.5", mono: true, wide: { x: 80, y: 190 }, narrow: { x: 170, y: 340 } },
  { id: "fw", glyph: "firewall", label: "Firewall", wide: { x: 340, y: 190 }, narrow: { x: 170, y: 190 } },
  { id: "web", glyph: "server", label: "Web server", detail: "203.0.113.10", mono: true, wide: { x: 620, y: 90 }, narrow: { x: 70, y: 60 } },
  { id: "odd", glyph: "host", label: "Unknown host", detail: "198.51.100.77", mono: true, wide: { x: 620, y: 300 }, narrow: { x: 270, y: 60 } },
];

const links: MapLink[] = [
  { from: "pc", to: "fw" },
  { from: "fw", to: "web", kind: "wan" },
  { from: "fw", to: "odd", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "Inside network", tone: "lan", wide: { x: 14, y: 14, w: 200, h: 334 }, narrow: { x: 8, y: 290, w: 324, h: 100 } },
  { label: "Internet", tone: "internet", wide: { x: 500, y: 14, w: 206, h: 334 }, narrow: { x: 8, y: 8, w: 324, h: 120 } },
];

const out = { color: COLORS.orange, label: "Outbound request", speed: 170 };
const back = { color: COLORS.green, label: "Reply that matches an entry", speed: 170 };
const blocked = { color: COLORS.red, label: "Unsolicited inbound packet", speed: 170 };

const flows: MapFlow[] = [
  { path: ["pc", "fw", "web"], at: 0.4, ...out },
  { path: ["web", "fw", "pc"], at: 4.2, ...back },
  { path: ["odd", "fw"], at: 8, drop: true, ...blocked },
];

const tables: MapTable[] = [
  {
    node: "fw",
    title: "State table",
    rows: [{ text: "10.0.0.5 > 203.0.113.10:443", from: 1.9 }],
    place: "below",
    width: 190,
    narrowShift: { x: 0, y: 0 },
    only: "wide",
  },
];

const tags: MapTag[] = [
  { node: "fw", text: "New entry", place: "above", color: COLORS.amber, from: 1.9, to: 4 },
  { node: "fw", text: "Match: allow", place: "above", color: COLORS.green, from: 5, to: 7.6 },
  { node: "fw", text: "No entry: drop", place: "above", color: COLORS.red, from: 8.8 },
  { node: "fw", text: "State table", place: "right", color: COLORS.amber, only: "narrow", from: 1.9 },
];

export function StatefulSessionTable() {
  return (
    <NetworkMap
      title="A stateful firewall remembers connections"
      description="An inside host sends a request to a web server through a firewall. The firewall adds the connection to its state table. The server's reply matches that entry and is allowed back in. Later a packet from an unknown host on the internet matches no entry, so the firewall drops it."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={11.5}
      size={{ wide: [720, 362], narrow: [340, 404] }}
    />
  );
}
