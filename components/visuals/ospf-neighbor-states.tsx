"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Two OSPF router pairs. Top: Hellos, then Down to Full. Bottom: the same,
// but the MTUs differ, so the large database packet is dropped and the pair
// stalls in ExStart.
const nodes: MapNode[] = [
  { id: "r1", glyph: "router", label: "R1", detail: "MTU 1500", wide: { x: 150, y: 90 }, narrow: { x: 70, y: 98 } },
  { id: "r2", glyph: "router", label: "R2", detail: "MTU 1500", wide: { x: 570, y: 90 }, narrow: { x: 270, y: 98 } },
  { id: "r3", glyph: "router", label: "R3", detail: "MTU 1500", wide: { x: 150, y: 250 }, narrow: { x: 70, y: 285 } },
  { id: "r4", glyph: "router", label: "R4", detail: "MTU 1400", wide: { x: 570, y: 250 }, narrow: { x: 270, y: 285 } },
];

const links: MapLink[] = [
  { from: "r1", to: "r2" },
  { from: "r3", to: "r4" },
];

const zones: MapZone[] = [
  { label: "Matching settings", tone: "lan2", wide: { x: 14, y: 12, w: 692, h: 150 }, narrow: { x: 8, y: 8, w: 324, h: 178 } },
  { label: "MTU mismatch", tone: "wan", wide: { x: 14, y: 172, w: 692, h: 150 }, narrow: { x: 8, y: 196, w: 324, h: 180 } },
];

const hello = { color: COLORS.cyan, label: "Hello", speed: 260 };
const dbd = { color: COLORS.blue, label: "Database summary (DBD)", speed: 260 };
const lsa = { color: COLORS.green, label: "LSR / LSU: missing routes", speed: 260 };
const big = { color: COLORS.red, label: "Packet too big: dropped", speed: 260 };

const flows: MapFlow[] = [
  { path: ["r1", "r2"], at: 0.2, ...hello },
  { path: ["r3", "r4"], at: 0.2, ...hello },
  { path: ["r2", "r1"], at: 2, ...hello },
  { path: ["r4", "r3"], at: 2, ...hello },
  { path: ["r1", "r2"], at: 3.8, ...dbd },
  { path: ["r3", "r4"], at: 3.8, ...dbd },
  { path: ["r2", "r1"], at: 5.4, ...dbd },
  { path: ["r4", "r3"], at: 5.4, ...big, drop: true },
  { path: ["r2", "r1"], at: 7, ...lsa },
  { path: ["r1", "r2"], at: 8.6, ...lsa },
];

const tags: MapTag[] = [
  { node: "r1", text: "Down", place: "above", color: COLORS.amber, to: 3.6 },
  { node: "r1", text: "2-Way", place: "above", color: COLORS.amber, from: 3.6, to: 5.2 },
  { node: "r1", text: "ExStart / Exchange", place: "above", color: COLORS.amber, from: 5.2, to: 7 },
  { node: "r1", text: "Loading", place: "above", color: COLORS.amber, from: 7, to: 10.2 },
  { node: "r1", text: "Full", place: "above", color: COLORS.green, from: 10.2 },
  { node: "r2", text: "Down", place: "above", color: COLORS.amber, to: 1.9 },
  { node: "r2", text: "Init", place: "above", color: COLORS.amber, from: 1.9, to: 3.6 },
  { node: "r2", text: "2-Way", place: "above", color: COLORS.amber, from: 3.6, to: 5.2 },
  { node: "r2", text: "ExStart / Exchange", place: "above", color: COLORS.amber, from: 5.2, to: 8.6 },
  { node: "r2", text: "Loading", place: "above", color: COLORS.amber, from: 8.6, to: 10.2 },
  { node: "r2", text: "Full", place: "above", color: COLORS.green, from: 10.2 },
  { node: "r3", text: "Down", place: "above", color: COLORS.amber, to: 3.6 },
  { node: "r3", text: "2-Way", place: "above", color: COLORS.amber, from: 3.6, to: 5.2 },
  { node: "r3", text: "Stuck in ExStart", place: "above", color: COLORS.red, from: 5.2 },
  { node: "r4", text: "Down", place: "above", color: COLORS.amber, to: 1.9 },
  { node: "r4", text: "Init", place: "above", color: COLORS.amber, from: 1.9, to: 3.6 },
  { node: "r4", text: "2-Way", place: "above", color: COLORS.amber, from: 3.6, to: 5.2 },
  { node: "r4", text: "Stuck in ExStart", place: "above", color: COLORS.red, from: 5.2 },
];

export function OspfNeighborStates() {
  return (
    <NetworkMap
      title="OSPF neighbour states, and a stall on MTU"
      description="Two pairs of routers exchange OSPF packets. In the top pair, Hellos move the routers from Down through Init and 2-Way, database summaries are swapped, missing routes are requested and sent, and both reach Full. In the bottom pair the interface MTUs differ, so a large database packet is dropped and both routers stay stuck in ExStart."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={13.6}
      size={{ wide: [720, 334], narrow: [340, 388] }}
    />
  );
}
