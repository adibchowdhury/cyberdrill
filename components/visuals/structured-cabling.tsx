"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapZone } from "@/components/visuals/network-map";

// Desk → wall outlet → permanent cable → patch panel → switch → backbone to the main room.
const nodes: MapNode[] = [
  { id: "pc", glyph: "host", label: "PC", wide: { x: 70, y: 90 }, narrow: { x: 70, y: 64 } },
  { id: "phone", glyph: "phone", label: "IP phone", wide: { x: 70, y: 250 }, narrow: { x: 250, y: 64 } },
  { id: "o1", glyph: "outlet", label: "Wall outlet", detail: "2-14A", mono: true, wide: { x: 190, y: 90 }, narrow: { x: 70, y: 170 } },
  { id: "o2", glyph: "outlet", label: "Wall outlet", detail: "2-14B", mono: true, wide: { x: 190, y: 250 }, narrow: { x: 250, y: 170 } },
  { id: "patch", glyph: "patchpanel", label: "Patch panel", wide: { x: 380, y: 170 }, narrow: { x: 160, y: 296 } },
  { id: "access", glyph: "switch", label: "Access switch", wide: { x: 500, y: 170 }, narrow: { x: 160, y: 392 } },
  { id: "core", glyph: "switch", label: "Core switch", wide: { x: 650, y: 100 }, narrow: { x: 100, y: 534 } },
  { id: "router", glyph: "router", label: "Router", wide: { x: 650, y: 250 }, narrow: { x: 240, y: 534 } },
];

const links: MapLink[] = [
  { from: "pc", to: "o1", label: "patch cord" },
  { from: "phone", to: "o2" },
  { from: "o1", to: "patch", label: "in the walls" },
  { from: "o2", to: "patch" },
  { from: "patch", to: "access", label: "patch cord" },
  { from: "access", to: "core", kind: "fiber", label: "backbone" },
  { from: "core", to: "router" },
];

const zones: MapZone[] = [
  { label: "Office, floor 2", tone: "lan", wide: { x: 14, y: 14, w: 230, h: 316 }, narrow: { x: 8, y: 8, w: 324, h: 220 } },
  { label: "Wiring closet (IDF)", tone: "closet", wide: { x: 312, y: 84, w: 260, h: 166 }, narrow: { x: 40, y: 244, w: 260, h: 206 } },
  { label: "Main room (MDF)", tone: "lan2", wide: { x: 590, y: 14, w: 120, h: 316 }, narrow: { x: 8, y: 474, w: 324, h: 118 } },
];

const flows: MapFlow[] = [
  { path: ["pc", "o1", "patch", "access", "core", "router"], color: COLORS.blue, label: "PC traffic", at: 0, speed: 150, roundTrip: true },
  { path: ["phone", "o2", "patch", "access", "core"], color: COLORS.green, label: "Phone call", at: 2.6, speed: 150 },
];

export function StructuredCabling() {
  return (
    <NetworkMap
      title="From the desk to the main room"
      description="A PC and an IP phone plug into labelled wall outlets. Permanent cable runs inside the walls to a patch panel in the wiring closet, where short patch cords connect to the access switch. A fiber backbone links the closet to the core switch and router in the main room."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      size={{ wide: [724, 344], narrow: [340, 600] }}
    />
  );
}
