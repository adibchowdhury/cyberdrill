"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapZone } from "@/components/visuals/network-map";

// A head office and a branch: two LANs joined by a provider's WAN, with the head office's internet link.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "Laptop", wide: { x: 70, y: 90 }, narrow: { x: 55, y: 168 } },
  { id: "files", glyph: "server", label: "File server", wide: { x: 200, y: 90 }, narrow: { x: 165, y: 168 } },
  { id: "switch", glyph: "switch", label: "Switch", wide: { x: 135, y: 190 }, narrow: { x: 110, y: 258 } },
  { id: "hqr", glyph: "router", label: "HQ router", wide: { x: 200, y: 290 }, narrow: { x: 262, y: 258 } },
  { id: "inet", glyph: "cloud", label: "Internet", wide: { x: 370, y: 74 }, narrow: { x: 170, y: 56 } },
  { id: "wan", glyph: "cloud", label: "Provider WAN", wide: { x: 370, y: 262 }, narrow: { x: 262, y: 372 } },
  { id: "br", glyph: "router", label: "Branch router", wide: { x: 540, y: 290 }, narrow: { x: 262, y: 486 } },
  { id: "bswitch", glyph: "switch", label: "Switch", wide: { x: 605, y: 190 }, narrow: { x: 110, y: 486 } },
  { id: "bpc", glyph: "host", label: "PC", wide: { x: 540, y: 90 }, narrow: { x: 55, y: 576 } },
  { id: "blaptop", glyph: "laptop", label: "Laptop", wide: { x: 670, y: 90 }, narrow: { x: 165, y: 576 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "switch" },
  { from: "files", to: "switch" },
  { from: "switch", to: "hqr" },
  { from: "hqr", to: "inet" },
  { from: "hqr", to: "wan", kind: "wan" },
  { from: "wan", to: "br", kind: "wan" },
  { from: "br", to: "bswitch" },
  { from: "bpc", to: "bswitch" },
  { from: "blaptop", to: "bswitch" },
];

const zones: MapZone[] = [
  { label: "Head office LAN", tone: "lan", wide: { x: 14, y: 14, w: 252, h: 332 }, narrow: { x: 8, y: 118, w: 324, h: 196 } },
  { label: "Internet", tone: "internet", wide: { x: 290, y: 14, w: 160, h: 112 }, narrow: { x: 8, y: 8, w: 324, h: 100 } },
  { label: "WAN", tone: "wan", wide: { x: 290, y: 150, w: 160, h: 196 }, narrow: { x: 8, y: 324, w: 324, h: 96 } },
  { label: "Branch LAN", tone: "lan2", wide: { x: 474, y: 14, w: 252, h: 332 }, narrow: { x: 8, y: 430, w: 324, h: 196 } },
];

const flows: MapFlow[] = [
  { path: ["laptop", "switch", "files"], roundTrip: true, color: COLORS.amber, label: "Inside one LAN", at: 0 },
  { path: ["bpc", "bswitch", "br", "wan", "hqr", "switch", "files"], roundTrip: true, speed: 170, color: COLORS.green, label: "Branch to head office over the WAN", at: 1 },
  { path: ["laptop", "switch", "hqr", "inet"], roundTrip: true, color: COLORS.violet, label: "Out to the internet", at: 3.2 },
  { path: ["blaptop", "bswitch", "bpc"], roundTrip: true, color: COLORS.amber, label: "Inside one LAN", at: 4.6 },
];

export function LanWanMap() {
  return (
    <NetworkMap
      title="Two offices, one WAN"
      description="A head office LAN and a branch LAN, each with its own switch and router, joined through a provider's WAN. Traffic stays inside each LAN, crosses the WAN between the offices, and leaves the head office for the internet."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      size={{ wide: [740, 360], narrow: [340, 636] }}
    />
  );
}
