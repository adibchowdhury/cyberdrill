"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Type 1 and 2 LSAs stay in their area, the ABR makes type 3 summaries, and a stub area blocks type 5.
const nodes: MapNode[] = [
  { id: "r1", glyph: "router", label: "Router", wide: { x: 90, y: 150 }, narrow: { x: 170, y: 62 } },
  { id: "abr1", glyph: "router", label: "ABR", wide: { x: 210, y: 150 }, narrow: { x: 170, y: 150 } },
  { id: "core", glyph: "router", label: "Router", wide: { x: 330, y: 150 }, narrow: { x: 100, y: 250 } },
  { id: "asbr", glyph: "router", label: "ASBR", wide: { x: 410, y: 250 }, narrow: { x: 250, y: 250 } },
  { id: "abr2", glyph: "router", label: "ABR", wide: { x: 510, y: 150 }, narrow: { x: 170, y: 350 } },
  { id: "r2", glyph: "router", label: "Stub router", wide: { x: 630, y: 150 }, narrow: { x: 170, y: 440 } },
];

const links: MapLink[] = [
  { from: "r1", to: "abr1" },
  { from: "abr1", to: "core" },
  { from: "core", to: "abr2" },
  { from: "abr2", to: "r2" },
  { from: "core", to: "asbr" },
];

const zones: MapZone[] = [
  { label: "Area 1", tone: "lan", wide: { x: 14, y: 14, w: 176, h: 306 }, narrow: { x: 8, y: 8, w: 324, h: 112 } },
  { label: "Area 0 (backbone)", tone: "wan", wide: { x: 230, y: 14, w: 260, h: 306 }, narrow: { x: 8, y: 170, w: 324, h: 150 } },
  { label: "Stub area 2", tone: "lan2", wide: { x: 530, y: 14, w: 176, h: 306 }, narrow: { x: 8, y: 372, w: 324, h: 112 } },
];

const inside = { color: COLORS.blue, label: "Type 1 and 2 LSAs stay in the area" };
const summary = { color: COLORS.green, label: "Type 3 summaries from the ABR" };
const external = { color: COLORS.amber, label: "Type 5 external routes" };

const flows: MapFlow[] = [
  { path: ["r1", "abr1"], at: 0, speed: 160, ...inside },
  { path: ["abr1", "core", "abr2", "r2"], at: 1, speed: 160, ...summary },
  { path: ["asbr", "core", "abr2"], at: 4, drop: true, speed: 160, ...external },
  { path: ["asbr", "core", "abr1", "r1"], at: 4, speed: 160, ...external },
];

const tags: MapTag[] = [
  { node: "abr1", text: "Makes type 3", place: "above", color: COLORS.green, from: 0.8, only: "wide" },
  { node: "abr1", text: "Makes type 3", place: "right", color: COLORS.green, from: 0.8, only: "narrow" },
  { node: "abr2", text: "Stub blocks type 5", place: "below", color: COLORS.red, from: 5.3, only: "wide" },
  { node: "abr2", text: "Stub blocks type 5", place: "right", color: COLORS.red, from: 5.3, only: "narrow" },
];

export function OspfLsaTypesAreas() {
  return (
    <NetworkMap
      title="OSPF LSA types across areas"
      description="Routers in three OSPF areas. Type 1 and 2 LSAs stay inside Area 1. The area border router turns them into type 3 summaries that cross the backbone and reach the stub area. An external route from the ASBR floods to Area 1 as a type 5 LSA but is blocked at the border of the stub area."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={8}
      size={{ wide: [720, 334], narrow: [340, 498] }}
    />
  );
}
