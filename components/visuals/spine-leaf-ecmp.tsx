"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Server A talks to server B on another rack. Three flows take three
// different spines at once (ECMP). Then spine 2 fails and the fabric keeps
// working on the two spines that are left.
const nodes: MapNode[] = [
  { id: "s1", glyph: "switch", label: "Spine 1", wide: { x: 140, y: 66 }, narrow: { x: 60, y: 56 } },
  { id: "s2", glyph: "switch", label: "Spine 2", wide: { x: 360, y: 66 }, narrow: { x: 170, y: 56 } },
  { id: "s3", glyph: "switch", label: "Spine 3", wide: { x: 580, y: 66 }, narrow: { x: 280, y: 56 } },
  { id: "l1", glyph: "switch", label: "Leaf 1", wide: { x: 200, y: 196 }, narrow: { x: 90, y: 196 } },
  { id: "l2", glyph: "switch", label: "Leaf 2", wide: { x: 520, y: 196 }, narrow: { x: 250, y: 196 } },
  { id: "a", glyph: "server", label: "Server A", wide: { x: 200, y: 296 }, narrow: { x: 90, y: 306 } },
  { id: "b", glyph: "server", label: "Server B", wide: { x: 520, y: 296 }, narrow: { x: 250, y: 306 } },
];

const links: MapLink[] = [
  { from: "l1", to: "s1", kind: "fiber" },
  { from: "l1", to: "s2", kind: "fiber" },
  { from: "l1", to: "s3", kind: "fiber" },
  { from: "l2", to: "s1", kind: "fiber" },
  { from: "l2", to: "s2", kind: "fiber" },
  { from: "l2", to: "s3", kind: "fiber" },
  { from: "a", to: "l1" },
  { from: "b", to: "l2" },
];

const zones: MapZone[] = [
  { label: "Spine layer", tone: "internet", wide: { x: 60, y: 10, w: 600, h: 106 }, narrow: { x: 8, y: 8, w: 324, h: 100 } },
  { label: "Rack 1", tone: "lan", wide: { x: 90, y: 146, w: 220, h: 218 }, narrow: { x: 8, y: 146, w: 156, h: 238 } },
  { label: "Rack 2", tone: "lan2", wide: { x: 410, y: 146, w: 220, h: 218 }, narrow: { x: 176, y: 146, w: 156, h: 238 } },
];

const one = { color: COLORS.cyan, label: "Flow via spine 1", speed: 200 };
const two = { color: COLORS.orange, label: "Flow via spine 2", speed: 200 };
const three = { color: COLORS.green, label: "Flow via spine 3", speed: 200 };

const flows: MapFlow[] = [
  { path: ["a", "l1", "s1", "l2", "b"], at: 0.3, ...one },
  { path: ["a", "l1", "s2", "l2", "b"], at: 0.9, ...two },
  { path: ["a", "l1", "s3", "l2", "b"], at: 1.5, ...three },
  // Spine 2 has failed: the packet sent to it is lost, then it is no longer used.
  { path: ["a", "l1", "s2"], at: 6.6, drop: true, ...two },
  { path: ["a", "l1", "s1", "l2", "b"], at: 8.6, ...one },
  { path: ["a", "l1", "s3", "l2", "b"], at: 9.4, ...three },
];

const tags: MapTag[] = [
  { node: "l1", text: "3 equal paths", place: "right", color: COLORS.green, to: 6, narrowShift: { x: -4, y: -34 } },
  { node: "l1", text: "2 paths left", place: "right", color: COLORS.amber, from: 8, narrowShift: { x: -4, y: -34 } },
  { node: "s2", text: "Failed", place: "below", color: COLORS.red, from: 6 },
];

export function SpineLeafEcmp() {
  return (
    <NetworkMap
      title="Spine-leaf: equal paths, and a failed spine"
      description="Server A in rack 1 sends traffic to server B in rack 2. Each flow goes leaf, spine, leaf, and three flows use three different spines at the same time. Spine 2 then fails and a packet sent to it is lost. Leaf 1 stops using it and sends traffic over the two remaining spines, so the fabric keeps working with less capacity."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={13}
      size={{ wide: [720, 372], narrow: [340, 396] }}
    />
  );
}
