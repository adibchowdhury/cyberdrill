"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// One write is copied across three zones and to a paired region; a zone fails and reads continue.
const nodes: MapNode[] = [
  { id: "app", glyph: "phone", label: "Application", wide: { x: 70, y: 190 }, narrow: { x: 170, y: 50 } },
  { id: "z1", glyph: "server", label: "Zone 1", wide: { x: 310, y: 70 }, narrow: { x: 65, y: 200 } },
  { id: "z2", glyph: "server", label: "Zone 2", wide: { x: 430, y: 190 }, narrow: { x: 170, y: 290 } },
  { id: "z3", glyph: "server", label: "Zone 3", wide: { x: 310, y: 310 }, narrow: { x: 275, y: 200 } },
  { id: "pair", glyph: "server", label: "Paired region", detail: "hundreds of miles away", wide: { x: 640, y: 190 }, narrow: { x: 170, y: 490 } },
];

const links: MapLink[] = [
  { from: "app", to: "z1" },
  { from: "app", to: "z2" },
  { from: "z1", to: "z2" },
  { from: "z1", to: "z3" },
  { from: "z2", to: "z3" },
  { from: "z1", to: "pair", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "Primary region", tone: "lan", wide: { x: 220, y: 14, w: 300, h: 352 }, narrow: { x: 8, y: 110, w: 324, h: 250 } },
  { label: "Secondary region", tone: "wan", wide: { x: 560, y: 120, w: 170, h: 150 }, narrow: { x: 8, y: 420, w: 324, h: 130 } },
];

const flows: MapFlow[] = [
  { path: ["app", "z1"], color: COLORS.green, label: "Write", at: 0 },
  { path: ["z1", "z2"], color: COLORS.blue, label: "Copied across zones", at: 2.4 },
  { path: ["z1", "z3"], color: COLORS.blue, label: "Copied across zones", at: 2.4 },
  { path: ["z1", "pair"], color: COLORS.amber, label: "Copied later to the paired region", at: 4 },
  { path: ["app", "z1"], drop: true, color: COLORS.red, label: "Zone 1 goes dark", at: 9 },
  { path: ["app", "z2"], roundTrip: true, color: COLORS.green, label: "Reads continue from zone 2", at: 11, count: 2, gap: 1.6 },
];

const tags: MapTag[] = [
  { node: "z1", text: "ZRS: 3 zones", place: "right", only: "wide", color: COLORS.cyan, from: 0.5, to: 8 },
  { node: "z1", text: "ZRS: 3 zones", place: "above", only: "narrow", color: COLORS.cyan, from: 0.5, to: 8 },
  { node: "z1", text: "power lost", place: "right", only: "wide", color: COLORS.red, from: 9.5, to: 15 },
  { node: "z1", text: "power lost", place: "above", only: "narrow", color: COLORS.red, from: 9.5, to: 15 },
  { node: "pair", text: "async copy", place: "above", color: COLORS.amber, from: 6, to: 15 },
];

export function StorageRedundancyCopies() {
  return (
    <NetworkMap
      title="How redundancy keeps copies of your data"
      description="A write from an application lands in zone 1, is copied to zones 2 and 3 in the primary region, and is later copied to a paired region. When zone 1 loses power, reads continue from zone 2 because a zone-redundant account has its data in all three zones."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={17}
      size={{ wide: [740, 380], narrow: [340, 570] }}
    />
  );
}
