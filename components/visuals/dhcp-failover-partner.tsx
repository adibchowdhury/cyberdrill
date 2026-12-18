"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows module 30, lesson 5: two DHCP servers share a scope; one loses power and the partner keeps answering DORA.
const nodes: MapNode[] = [
  { id: "dhcp1", glyph: "server", label: "HQ-DC01", detail: "DHCP partner 1", wide: { x: 115, y: 95 }, narrow: { x: 80, y: 60 } },
  { id: "dhcp2", glyph: "server", label: "HQ-DC02", detail: "DHCP partner 2", wide: { x: 115, y: 315 }, narrow: { x: 260, y: 60 } },
  { id: "switch", glyph: "switch", label: "Floor switch", wide: { x: 390, y: 205 }, narrow: { x: 170, y: 215 } },
  { id: "pc1", glyph: "laptop", label: "Existing PC", detail: "has a lease", wide: { x: 640, y: 110 }, narrow: { x: 80, y: 385 } },
  { id: "pc2", glyph: "laptop", label: "New laptop", detail: "needs an address", wide: { x: 640, y: 310 }, narrow: { x: 260, y: 385 } },
];

const links: MapLink[] = [
  { from: "dhcp1", to: "dhcp2", label: "failover link" },
  { from: "dhcp1", to: "switch" },
  { from: "dhcp2", to: "switch" },
  { from: "switch", to: "pc1" },
  { from: "switch", to: "pc2" },
];

const zones: MapZone[] = [
  { label: "Server room: one shared scope", tone: "closet", wide: { x: 14, y: 14, w: 230, h: 392 }, narrow: { x: 8, y: 8, w: 324, h: 140 } },
  { label: "Third-floor network", tone: "lan", wide: { x: 290, y: 14, w: 440, h: 392 }, narrow: { x: 8, y: 160, w: 324, h: 320 } },
];

const flows: MapFlow[] = [
  { path: ["dhcp1", "dhcp2"], roundTrip: true, color: COLORS.green, label: "Heartbeat and lease sync", at: 0, speed: 120, quiet: true, count: 2, gap: 1.6 },
  { path: ["dhcp1", "dhcp2"], drop: true, color: COLORS.red, label: "Heartbeat lost", at: 8, speed: 120 },
  { path: ["pc2", "switch", "dhcp1"], drop: true, color: COLORS.amber, label: "Discover (broadcast)", at: 7, speed: 150, text: "D" },
  { path: ["pc2", "switch", "dhcp2"], color: COLORS.amber, label: "Discover (broadcast)", at: 10.5, speed: 150, text: "D" },
  { path: ["dhcp2", "switch", "pc2"], color: COLORS.violet, label: "Offer from the partner", at: 13, speed: 150, text: "O" },
  { path: ["pc2", "switch", "dhcp2"], color: COLORS.blue, label: "Request", at: 15.5, speed: 150, text: "R" },
  { path: ["dhcp2", "switch", "pc2"], color: COLORS.green, label: "Acknowledge: lease granted", at: 18, speed: 150, text: "A" },
];

const tags: MapTag[] = [
  { node: "dhcp1", text: "power lost", place: "above", color: COLORS.red, from: 7, to: 23 },
  { node: "dhcp2", text: "takes over the scope", place: "below", color: COLORS.green, from: 11, to: 23 },
  { node: "pc2", text: "10.20.33.57 leased", place: "below", mono: true, color: COLORS.green, from: 20.5, to: 23 },
];

export function DhcpFailoverPartner() {
  return (
    <NetworkMap
      title="DHCP failover: the partner keeps answering"
      description="Two DHCP servers share one scope and exchange heartbeats and lease information over a failover link. One server loses power and its heartbeat stops, shown by a red cross. A new laptop broadcasts a Discover; the surviving partner replies with an Offer, receives the Request and sends the Acknowledge, so the laptop gets an address."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={24}
      size={{ wide: [740, 420], narrow: [340, 500] }}
    />
  );
}
