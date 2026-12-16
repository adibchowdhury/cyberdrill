"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Two laptops use the same source port. The firewall gives each its own outside port on one public address (PAT).
const nodes: MapNode[] = [
  { id: "a", glyph: "laptop", label: "Laptop A", detail: "10.0.10.21", mono: true, wide: { x: 70, y: 90 }, narrow: { x: 60, y: 62 } },
  { id: "b", glyph: "laptop", label: "Laptop B", detail: "10.0.10.22", mono: true, wide: { x: 70, y: 240 }, narrow: { x: 60, y: 160 } },
  { id: "fw", glyph: "firewall", label: "Firewall (NAT)", detail: "198.51.100.2", mono: true, wide: { x: 290, y: 165 }, narrow: { x: 200, y: 112 } },
  { id: "web", glyph: "server", label: "Web server", detail: "203.0.113.80", mono: true, wide: { x: 580, y: 165 }, narrow: { x: 200, y: 372 } },
];

const links: MapLink[] = [
  { from: "a", to: "fw" },
  { from: "b", to: "fw" },
  { from: "fw", to: "web", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "Inside: private addresses", tone: "lan", wide: { x: 14, y: 14, w: 372, h: 310 }, narrow: { x: 8, y: 8, w: 324, h: 270 } },
  { label: "Outside: the internet", tone: "internet", wide: { x: 450, y: 14, w: 236, h: 310 }, narrow: { x: 8, y: 306, w: 324, h: 150 } },
];

const flows: MapFlow[] = [
  { path: ["a", "fw", "web"], roundTrip: true, at: 0, speed: 170, text: "A", color: COLORS.amber, label: "Laptop A's connection" },
  { path: ["b", "fw", "web"], roundTrip: true, at: 5.5, speed: 170, text: "B", color: COLORS.cyan, label: "Laptop B's connection" },
];

const tags: MapTag[] = [
  { node: "a", text: "port 50000", color: COLORS.amber, mono: true, from: 0, to: 2.4, place: "below" },
  { node: "b", text: "port 50000", color: COLORS.cyan, mono: true, from: 5.5, to: 7.9, place: "below" },
  { node: "web", text: "from :1024", color: COLORS.amber, mono: true, from: 2.8, to: 5.2, place: "above" },
  { node: "web", text: "from :1025", color: COLORS.cyan, mono: true, from: 8.3, to: 10.7, place: "above" },
];

const tables: MapTable[] = [
  {
    node: "fw",
    title: "NAT table",
    place: "below",
    width: 200,
    rows: [
      { text: "10.0.10.21:50000 → :1024", from: 1.4 },
      { text: "10.0.10.22:50000 → :1025", from: 6.9 },
    ],
  },
];

export function NatPat() {
  return (
    <NetworkMap
      title="PAT: many hosts, one public address"
      description="Two laptops on a private network both send from source port 50000. The firewall rewrites each to the one public address 198.51.100.2 with a different port, 1024 for Laptop A and 1025 for Laptop B, and records each in its NAT table. The web server sees two connections from one address, and the replies are matched through the table back to the right laptop."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={12}
      size={{ wide: [700, 340], narrow: [340, 470] }}
    />
  );
}
