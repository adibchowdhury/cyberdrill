"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Two flows between two racks take different spines (ECMP). Spine 1 fails,
// and both flows move to spine 2 with no change on the leaves or servers.
const nodes: MapNode[] = [
  { id: "sp1", glyph: "switch", label: "Spine 1", wide: { x: 240, y: 76 }, narrow: { x: 90, y: 66 } },
  { id: "sp2", glyph: "switch", label: "Spine 2", wide: { x: 480, y: 76 }, narrow: { x: 250, y: 66 } },
  { id: "la", glyph: "switch", label: "Leaf A", detail: "top of rack", wide: { x: 150, y: 206 }, narrow: { x: 86, y: 196 } },
  { id: "lb", glyph: "switch", label: "Leaf B", detail: "top of rack", wide: { x: 570, y: 206 }, narrow: { x: 254, y: 196 } },
  { id: "sa", glyph: "server", label: "Server A", detail: "10.1.1.10", mono: true, wide: { x: 150, y: 318 }, narrow: { x: 86, y: 322 } },
  { id: "sb", glyph: "server", label: "Server B", detail: "10.1.2.10", mono: true, wide: { x: 570, y: 318 }, narrow: { x: 254, y: 322 } },
];

const links: MapLink[] = [
  { from: "la", to: "sp1" },
  { from: "la", to: "sp2" },
  { from: "lb", to: "sp1" },
  { from: "lb", to: "sp2" },
  { from: "sa", to: "la" },
  { from: "sb", to: "lb" },
];

const zones: MapZone[] = [
  { label: "Spines", tone: "lan2", wide: { x: 150, y: 14, w: 420, h: 124 }, narrow: { x: 8, y: 8, w: 324, h: 110 } },
  { label: "Rack A", tone: "lan", wide: { x: 14, y: 158, w: 272, h: 202 }, narrow: { x: 8, y: 142, w: 156, h: 240 } },
  { label: "Rack B", tone: "lan", wide: { x: 434, y: 158, w: 272, h: 202 }, narrow: { x: 176, y: 142, w: 156, h: 240 } },
];

const one = { color: COLORS.cyan, label: "Flow 1 between the racks", speed: 190 };
const two = { color: COLORS.orange, label: "Flow 2 between the racks", speed: 190 };

const flows: MapFlow[] = [
  // Before the failure: each flow hashes onto a different spine.
  { path: ["sa", "la", "sp1", "lb", "sb"], at: 0.3, count: 2, gap: 2, ...one },
  { path: ["sa", "la", "sp2", "lb", "sb"], at: 1.1, count: 2, gap: 2, ...two },
  // Spine 1 has failed: flow 1 is lost at the dead spine.
  { path: ["sa", "la", "sp1"], at: 6.4, drop: true, ...one },
  // The leaves stop using the dead path: both flows now share spine 2.
  { path: ["sa", "la", "sp2", "lb", "sb"], at: 9.4, count: 2, gap: 1.4, ...one },
  { path: ["sa", "la", "sp2", "lb", "sb"], at: 10, count: 2, gap: 1.4, ...two },
];

const tags: MapTag[] = [
  { node: "sp1", text: "Up", place: "above", color: COLORS.green, to: 5.6 },
  { node: "sp1", text: "Failed", place: "above", color: COLORS.red, from: 5.6 },
  { node: "sp2", text: "Up", place: "above", color: COLORS.green, to: 8.8 },
  { node: "sp2", text: "Carries both", place: "above", color: COLORS.amber, from: 8.8 },
];

export function SpineLeafEcmp() {
  return (
    <NetworkMap
      title="Spine-leaf: two paths, one spine fails"
      description="Two racks connect through two spine switches, and every leaf has a link to both spines. Two flows from Server A to Server B take different spines at the same time. Spine 1 fails, a packet sent through it is lost, and then both flows continue through Spine 2 at reduced total capacity."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={14}
      size={{ wide: [720, 372], narrow: [340, 400] }}
    />
  );
}
