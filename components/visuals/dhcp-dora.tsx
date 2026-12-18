"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A new laptop has no address. It broadcasts Discover; the server offers, the laptop requests, the server acknowledges.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "New laptop", detail: "no address yet", wide: { x: 90, y: 90 }, narrow: { x: 60, y: 70 } },
  { id: "pc", glyph: "laptop", label: "Other PC", detail: "10.0.10.20", mono: true, wide: { x: 90, y: 255 }, narrow: { x: 280, y: 70 } },
  { id: "switch", glyph: "switch", label: "Switch", wide: { x: 310, y: 170 }, narrow: { x: 170, y: 200 } },
  { id: "server", glyph: "server", label: "DHCP server", detail: "10.0.10.2", mono: true, wide: { x: 560, y: 95 }, narrow: { x: 60, y: 330 } },
  { id: "router", glyph: "router", label: "Gateway", detail: "10.0.10.1", mono: true, wide: { x: 560, y: 250 }, narrow: { x: 280, y: 330 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "switch" },
  { from: "pc", to: "switch" },
  { from: "switch", to: "server" },
  { from: "switch", to: "router" },
];

const zones: MapZone[] = [
  { label: "Office network 10.0.10.0/24", tone: "lan", wide: { x: 14, y: 30, w: 672, h: 285 }, narrow: { x: 8, y: 8, w: 324, h: 430 } },
];

const flows: MapFlow[] = [
  { path: ["laptop", "switch", "server"], at: 0, speed: 160, text: "D", color: COLORS.amber, label: "Discover (broadcast)" },
  { path: ["server", "switch", "laptop"], at: 3, speed: 160, text: "O", color: COLORS.violet, label: "Offer: 10.0.10.57" },
  { path: ["laptop", "switch", "server"], at: 6, speed: 160, text: "R", color: COLORS.blue, label: "Request (broadcast)" },
  { path: ["server", "switch", "laptop"], at: 9, speed: 160, text: "A", color: COLORS.green, label: "Acknowledge: lease granted" },
];

const tags: MapTag[] = [
  { node: "laptop", text: "Anyone there?", color: COLORS.amber, from: 0, to: 2.6, place: "above" },
  { node: "server", text: "Offer 10.0.10.57", color: COLORS.violet, mono: true, from: 2.4, to: 5.4, place: "above" },
  { node: "laptop", text: "I'll take it", color: COLORS.blue, from: 6, to: 8.6, place: "above" },
  { node: "server", text: "Lease 8 days", color: COLORS.green, from: 9.4, to: 12.6, place: "above" },
];

const tables: MapTable[] = [
  {
    node: "laptop",
    title: "Laptop settings",
    place: "below",
    width: 170,
    narrowShift: { x: 40, y: 0 },
    rows: [
      { text: "IP 10.0.10.57/24", from: 10.8 },
      { text: "Gateway 10.0.10.1", from: 11.2 },
      { text: "DNS 10.0.10.2", from: 11.6 },
    ],
  },
];

export function DhcpDora() {
  return (
    <NetworkMap
      title="DHCP: getting an address (DORA)"
      description="A new laptop with no address broadcasts a Discover. The DHCP server replies with an Offer of 10.0.10.57. The laptop broadcasts a Request for that offer, and the server sends an Acknowledge. The laptop then fills in its IP address, gateway and DNS server."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={13.4}
      size={{ wide: [700, 340], narrow: [340, 460] }}
    />
  );
}
