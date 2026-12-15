"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Private addresses inside, translated by NAT to one public address at the edge.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "Laptop", detail: "192.168.1.25", mono: true, wide: { x: 76, y: 70 }, narrow: { x: 70, y: 62 } },
  { id: "pc", glyph: "host", label: "PC", detail: "192.168.1.40", mono: true, wide: { x: 76, y: 280 }, narrow: { x: 250, y: 62 } },
  { id: "broken", glyph: "host", label: "No DHCP", detail: "169.254.7.12", mono: true, wide: { x: 220, y: 280 }, narrow: { x: 250, y: 176 } },
  { id: "switch", glyph: "switch", label: "Switch", wide: { x: 220, y: 170 }, narrow: { x: 100, y: 176 } },
  { id: "fw", glyph: "firewall", label: "Firewall, NAT", detail: "203.0.113.5", mono: true, wide: { x: 380, y: 170 }, narrow: { x: 170, y: 300 } },
  { id: "internet", glyph: "cloud", label: "Internet", wide: { x: 520, y: 170 }, narrow: { x: 170, y: 420 } },
  { id: "web", glyph: "server", label: "Website", detail: "198.51.100.80", mono: true, wide: { x: 650, y: 170 }, narrow: { x: 170, y: 530 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "switch" },
  { from: "pc", to: "switch" },
  { from: "broken", to: "switch" },
  { from: "switch", to: "fw" },
  { from: "fw", to: "internet", kind: "wan" },
  { from: "internet", to: "web" },
];

const zones: MapZone[] = [
  { label: "Private addresses", tone: "lan", wide: { x: 14, y: 14, w: 290, h: 336 }, narrow: { x: 8, y: 8, w: 324, h: 236 } },
  { label: "Public addresses", tone: "internet", wide: { x: 450, y: 70, w: 262, h: 190 }, narrow: { x: 8, y: 370, w: 324, h: 220 } },
];

const flows: MapFlow[] = [
  { path: ["laptop", "switch", "fw", "internet", "web"], color: COLORS.blue, label: "Private address, translated by NAT", at: 0, roundTrip: true, speed: 150 },
  { path: ["pc", "switch", "fw", "internet", "web"], color: COLORS.green, at: 6.4, roundTrip: true, speed: 150 },
  { path: ["broken", "switch", "fw"], color: COLORS.red, label: "APIPA: self-assigned, goes nowhere", at: 3.4, drop: true },
];

const tags: MapTag[] = [
  { node: "fw", text: "192.168.1.25 → 203.0.113.5", mono: true, color: COLORS.blue, place: "above", from: 1.6, to: 4.8 },
  { node: "fw", text: "192.168.1.40 → 203.0.113.5", mono: true, color: COLORS.green, place: "above", from: 8, to: 11.2 },
  { node: "laptop", text: "127.0.0.1 = itself", mono: true, color: COLORS.violet, place: "right" },
];

export function AddressClassifier() {
  return (
    <NetworkMap
      title="Private, public and special addresses"
      description="Devices inside an office use private addresses such as 192.168.1.25 and 192.168.1.40. The firewall translates them with NAT to its one public address, 203.0.113.5, to reach a website on the internet. A PC that failed to get DHCP gives itself a 169.254 APIPA address and cannot reach anything beyond its own link. Every device also has 127.0.0.1, which means itself."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [724, 366], narrow: [340, 600] }}
    />
  );
}
