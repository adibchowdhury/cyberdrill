"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// The same VLAN 10 to VLAN 20 packet, routed two ways: up a trunk to a router
// and back down the same cable, then routed inside a Layer 3 switch.
const nodes: MapNode[] = [
  { id: "a1", glyph: "laptop", label: "PC, VLAN 10", detail: "192.168.10.20", mono: true, wide: { x: 100, y: 62 }, narrow: { x: 52, y: 50 } },
  { id: "a2", glyph: "laptop", label: "PC, VLAN 20", detail: "192.168.20.20", mono: true, wide: { x: 100, y: 160 }, narrow: { x: 52, y: 150 } },
  { id: "sw", glyph: "switch", label: "Access switch", wide: { x: 330, y: 110 }, narrow: { x: 165, y: 100 } },
  { id: "rtr", glyph: "router", label: "Router", detail: "subinterfaces", wide: { x: 590, y: 110 }, narrow: { x: 282, y: 100 } },
  { id: "b1", glyph: "laptop", label: "PC, VLAN 10", detail: "192.168.10.30", mono: true, wide: { x: 100, y: 282 }, narrow: { x: 52, y: 275 } },
  { id: "b2", glyph: "laptop", label: "PC, VLAN 20", detail: "192.168.20.30", mono: true, wide: { x: 100, y: 380 }, narrow: { x: 52, y: 375 } },
  { id: "l3", glyph: "switch", label: "Layer 3 switch", detail: "SVIs", wide: { x: 400, y: 331 }, narrow: { x: 200, y: 325 } },
];

const links: MapLink[] = [
  { from: "a1", to: "sw" },
  { from: "a2", to: "sw" },
  { from: "sw", to: "rtr", label: "Trunk" },
  { from: "b1", to: "l3" },
  { from: "b2", to: "l3" },
];

const zones: MapZone[] = [
  { label: "Router on a stick", tone: "lan", wide: { x: 14, y: 14, w: 692, h: 196 }, narrow: { x: 8, y: 8, w: 324, h: 196 } },
  { label: "Layer 3 switch", tone: "lan2", wide: { x: 14, y: 226, w: 692, h: 196 }, narrow: { x: 8, y: 218, w: 324, h: 196 } },
];

const stick = { color: COLORS.orange, label: "Routed through the router" };
const svi = { color: COLORS.cyan, label: "Routed inside the switch" };

const flows: MapFlow[] = [
  { path: ["a1", "sw", "rtr", "sw", "a2"], at: 0, speed: 150, text: "1", ...stick },
  { path: ["b1", "l3", "b2"], at: 6.8, speed: 150, text: "1", ...svi },
];

const tags: MapTag[] = [
  { node: "rtr", text: "Up and back on one cable", place: "below", color: COLORS.amber, from: 2.4, to: 6.4, narrowShift: { x: -50, y: 0 } },
  { node: "l3", text: "Never leaves the switch", place: "below", color: COLORS.green, from: 8.6, to: 12.8 },
];

export function InterVlanRouting() {
  return (
    <NetworkMap
      title="Inter-VLAN routing: router on a stick and a Layer 3 switch"
      description="A packet from a PC in VLAN 10 to a PC in VLAN 20. With router on a stick it goes up the trunk to the router and comes back down the same cable. With a Layer 3 switch it is routed between VLAN interfaces inside the switch and never leaves it."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={13.6}
      size={{ wide: [720, 436], narrow: [340, 428] }}
    />
  );
}
