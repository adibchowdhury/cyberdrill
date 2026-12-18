"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// BPDUs flow from the root bridge, one redundant link is blocked, and when a
// link is cut the blocked port moves to forwarding.
const nodes: MapNode[] = [
  { id: "sw1", glyph: "switch", label: "Switch A", wide: { x: 360, y: 80 }, narrow: { x: 170, y: 80 } },
  { id: "sw2", glyph: "switch", label: "Switch B", wide: { x: 170, y: 230 }, narrow: { x: 75, y: 270 } },
  { id: "sw3", glyph: "switch", label: "Switch C", wide: { x: 550, y: 230 }, narrow: { x: 265, y: 270 } },
  // Points on cables, where a frame is refused or a cable is cut.
  { id: "blk", glyph: "switch", label: "", hidden: true, wide: { x: 490, y: 230 }, narrow: { x: 205, y: 270 } },
  { id: "cut", glyph: "switch", label: "", hidden: true, wide: { x: 455, y: 155 }, narrow: { x: 217, y: 175 } },
];

const links: MapLink[] = [
  { from: "sw1", to: "sw2" },
  { from: "sw1", to: "sw3" },
  { from: "sw2", to: "sw3" },
];

const zones: MapZone[] = [
  { label: "Switched network", tone: "lan", wide: { x: 14, y: 14, w: 692, h: 306 }, narrow: { x: 8, y: 8, w: 324, h: 372 } },
];

const bpdu = { color: COLORS.cyan, label: "BPDUs from the root bridge", speed: 200 };
const user = { color: COLORS.orange, label: "User frames" };

const flows: MapFlow[] = [
  { path: ["sw1", "sw2"], at: 0, ...bpdu },
  { path: ["sw1", "sw3"], at: 0, ...bpdu },
  { path: ["sw2", "sw3"], at: 1.4, ...bpdu },
  { path: ["sw2", "blk"], at: 3.6, drop: true, speed: 200, ...user },
  { path: ["sw1", "cut"], at: 6, drop: true, ...bpdu },
  { path: ["sw2", "sw3"], at: 7.4, quiet: true, ...bpdu },
  { path: ["sw3", "sw2", "sw1"], at: 9.6, speed: 220, ...user },
];

const tags: MapTag[] = [
  { node: "sw1", text: "Root bridge", place: "above", color: COLORS.amber },
  { node: "sw2", text: "Forwarding", place: "below", color: COLORS.green },
  { node: "sw3", text: "Port blocking", place: "below", color: COLORS.red, from: 3.3, to: 9.3 },
  { node: "sw3", text: "Port forwarding", place: "below", color: COLORS.green, from: 9.3 },
  { node: "cut", text: "Cable cut", place: "right", color: COLORS.red, from: 6.6, narrowShift: { x: 0, y: 0 } },
];

export function StpRootAndBlocking() {
  return (
    <NetworkMap
      title="Spanning tree: one root, one blocked port"
      description="Three switches joined in a triangle. Switch A is the root bridge and sends BPDUs to the other two. The port on Switch C facing Switch B is blocked, so a frame sent that way is dropped. When the cable between A and C is cut, BPDUs stop, the blocked port moves to forwarding and frames reach A through Switch B."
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
