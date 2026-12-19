"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A route is redistributed from one protocol into another at boundary A, comes back out at boundary B,
// and loops until a route tag makes boundary B refuse it.
const nodes: MapNode[] = [
  { id: "rip", glyph: "router", label: "EIGRP router", detail: "10.1.0.0/16", mono: true, wide: { x: 95, y: 160 }, narrow: { x: 170, y: 55 } },
  { id: "ba", glyph: "router", label: "Boundary A", wide: { x: 300, y: 65 }, narrow: { x: 70, y: 190 } },
  { id: "bb", glyph: "router", label: "Boundary B", wide: { x: 300, y: 255 }, narrow: { x: 270, y: 190 } },
  { id: "core", glyph: "router", label: "OSPF core", wide: { x: 585, y: 160 }, narrow: { x: 170, y: 345 } },
];

const links: MapLink[] = [
  { from: "rip", to: "ba" },
  { from: "rip", to: "bb" },
  { from: "ba", to: "core" },
  { from: "bb", to: "core" },
];

const zones: MapZone[] = [
  { label: "EIGRP network", tone: "lan", wide: { x: 8, y: 95, w: 175, h: 130 }, narrow: { x: 8, y: 6, w: 324, h: 100 } },
  { label: "OSPF network", tone: "lan2", wide: { x: 480, y: 95, w: 262, h: 130 }, narrow: { x: 8, y: 285, w: 324, h: 100 } },
];

const flows: MapFlow[] = [
  { path: ["rip", "ba", "core"], at: 0.4, speed: 150, color: COLORS.amber, label: "Route into OSPF" },
  { path: ["core", "bb", "rip"], at: 3.4, speed: 150, color: COLORS.orange, label: "Same route comes back" },
  { path: ["rip", "ba", "core"], at: 6.4, speed: 150, color: COLORS.amber, quiet: true },
  { path: ["core", "bb"], at: 8.4, speed: 150, color: COLORS.red, label: "Refused: tag 100", drop: true },
];

const tags: MapTag[] = [
  { node: "ba", text: "Set tag 100", place: "above", color: COLORS.amber, from: 1.2, narrowShift: { x: 0, y: 0 } },
  { node: "rip", text: "Wrong path", place: "below", color: COLORS.orange, from: 5, to: 8, narrowShift: { x: 0, y: 0 } },
  { node: "bb", text: "Deny tag 100", place: "below", color: COLORS.green, from: 8.6, narrowShift: { x: 0, y: 0 } },
];

export function RedistributionLoopTags() {
  return (
    <NetworkMap
      title="A redistribution loop, stopped by a route tag"
      description="A route learned in EIGRP is redistributed into OSPF at boundary A with tag 100. Without a filter it is redistributed straight back into EIGRP at boundary B as a worse copy. With boundary B set to deny routes carrying tag 100, the copy is refused and the loop ends."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={12}
      size={{ wide: [750, 320], narrow: [340, 420] }}
    />
  );
}
