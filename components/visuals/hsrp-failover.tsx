"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Hellos pass between two gateways, the active one dies, the virtual MAC moves
// to the standby, and the host's pings keep working.
const nodes: MapNode[] = [
  { id: "host", glyph: "laptop", label: "Host", detail: "gateway 10.0.0.1", mono: true, wide: { x: 70, y: 190 }, narrow: { x: 170, y: 340 } },
  { id: "sw", glyph: "switch", label: "Switch", wide: { x: 210, y: 190 }, narrow: { x: 170, y: 250 } },
  { id: "r1", glyph: "router", label: "Router R1", detail: "10.0.0.2", mono: true, wide: { x: 390, y: 90 }, narrow: { x: 70, y: 150 } },
  { id: "r2", glyph: "router", label: "Router R2", detail: "10.0.0.3", mono: true, wide: { x: 390, y: 290 }, narrow: { x: 270, y: 150 } },
  { id: "net", glyph: "cloud", label: "Internet", wide: { x: 620, y: 190 }, narrow: { x: 170, y: 52 } },
];

const links: MapLink[] = [
  { from: "host", to: "sw" },
  { from: "sw", to: "r1" },
  { from: "sw", to: "r2" },
  { from: "r1", to: "r2" },
  { from: "r1", to: "net", kind: "wan" },
  { from: "r2", to: "net", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "Office LAN", tone: "lan", wide: { x: 14, y: 14, w: 300, h: 344 }, narrow: { x: 8, y: 106, w: 324, h: 276 } },
  { label: "Internet", tone: "internet", wide: { x: 530, y: 14, w: 176, h: 344 }, narrow: { x: 8, y: 8, w: 324, h: 80 } },
];

const hello = { color: COLORS.cyan, label: "Hello messages between gateways", speed: 200 };
const ping = { color: COLORS.orange, label: "Host traffic to the internet", speed: 230 };

const flows: MapFlow[] = [
  { path: ["r1", "r2"], at: 0.2, count: 3, gap: 1.5, ...hello },
  { path: ["host", "sw", "r1", "net"], at: 0.6, roundTrip: true, ...ping },
  // R1 has failed: this packet is lost, and the hellos have stopped.
  { path: ["host", "sw", "r1"], at: 5.6, drop: true, ...ping },
  { path: ["host", "sw", "r2", "net"], at: 9, roundTrip: true, ...ping },
];

const tags: MapTag[] = [
  { node: "r1", text: "Active", place: "right", color: COLORS.green, to: 5.2 },
  { node: "r1", text: "Failed", place: "right", color: COLORS.red, from: 5.2 },
  // On a phone R2 sits at the right edge, so its tags go below it instead.
  { node: "r2", text: "Standby", place: "right", color: COLORS.amber, to: 8.4, only: "wide" },
  { node: "r2", text: "Now active", place: "right", color: COLORS.green, from: 8.4, only: "wide" },
  { node: "r2", text: "Standby", place: "below", color: COLORS.amber, to: 8.4, only: "narrow" },
  { node: "r2", text: "Now active", place: "below", color: COLORS.green, from: 8.4, only: "narrow" },
  { node: "host", text: "Same gateway", place: "above", color: COLORS.green, from: 9.4, narrowShift: { x: 0, y: 0 } },
];

export function HsrpFailover() {
  return (
    <NetworkMap
      title="Gateway failover: the virtual gateway moves"
      description="A host uses the virtual gateway address 10.0.0.1, shared by routers R1 and R2. R1 is active and R2 is standby, and hello messages pass between them. R1 fails and the hellos stop, so a packet sent to it is lost. R2 becomes active, and the host's traffic then reaches the internet through R2 without any change on the host."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={14.6}
      size={{ wide: [720, 372], narrow: [340, 396] }}
    />
  );
}
