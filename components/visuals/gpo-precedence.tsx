"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows module 28, lesson 3: policy layers reach a computer in LSDOU order; Enforced passes a Block Inheritance wall.
const nodes: MapNode[] = [
  { id: "site", glyph: "server", label: "Site GPO", detail: "linked to site", wide: { x: 100, y: 70 }, narrow: { x: 75, y: 60 } },
  { id: "domain", glyph: "server", label: "Domain GPO", detail: "normal link", wide: { x: 100, y: 190 }, narrow: { x: 75, y: 150 } },
  { id: "enf", glyph: "server", label: "Domain GPO", detail: "Enforced", wide: { x: 100, y: 310 }, narrow: { x: 75, y: 240 } },
  { id: "wall", glyph: "firewall", label: "Block Inheritance", detail: "set on the OU", wide: { x: 380, y: 190 }, narrow: { x: 235, y: 190 } },
  { id: "ou", glyph: "server", label: "OU GPO", detail: "linked to the OU", wide: { x: 380, y: 340 }, narrow: { x: 270, y: 335 } },
  { id: "local", glyph: "server", label: "Local policy", detail: "on the computer", wide: { x: 640, y: 70 }, narrow: { x: 270, y: 470 } },
  { id: "ws", glyph: "laptop", label: "HQ-PC01", detail: "in the OU", wide: { x: 640, y: 250 }, narrow: { x: 100, y: 470 } },
];

const links: MapLink[] = [
  { from: "site", to: "wall" },
  { from: "domain", to: "wall" },
  { from: "enf", to: "wall" },
  { from: "wall", to: "ws" },
  { from: "ou", to: "ws" },
  { from: "local", to: "ws" },
];

const zones: MapZone[] = [
  { label: "Linked above the OU", tone: "lan", wide: { x: 14, y: 14, w: 200, h: 392 }, narrow: { x: 8, y: 8, w: 150, h: 300 } },
  { label: "The OU boundary", tone: "wan", wide: { x: 270, y: 14, w: 220, h: 392 }, narrow: { x: 180, y: 110, w: 152, h: 290 } },
  { label: "The computer", tone: "lan2", wide: { x: 540, y: 14, w: 190, h: 392 }, narrow: { x: 8, y: 410, w: 324, h: 120 } },
];

const flows: MapFlow[] = [
  { path: ["local", "ws"], color: COLORS.blue, label: "Local, first", at: 0, speed: 110, text: "1" },
  { path: ["site", "wall"], color: COLORS.red, label: "Blocked at the wall", at: 2.5, speed: 120, drop: true },
  { path: ["domain", "wall"], color: COLORS.red, label: "Blocked at the wall", at: 4.5, speed: 120, drop: true },
  { path: ["enf", "wall", "ws"], color: COLORS.orange, label: "Enforced passes through", at: 6.5, speed: 120, text: "2" },
  { path: ["ou", "ws"], color: COLORS.green, label: "OU GPO, last wins", at: 10, speed: 110, text: "3" },
];

const tags: MapTag[] = [
  { node: "wall", text: "blocked", place: "above", color: COLORS.red, from: 3.5, to: 6.5, shift: { x: 0, y: -8 }, narrowShift: { x: 0, y: -8 } },
  { node: "ws", text: "applies: local, Enforced, OU", place: "below", color: COLORS.green, from: 12.5, to: 16, narrowShift: { x: 20, y: 4 } },
];

export function GpoPrecedence() {
  return (
    <NetworkMap
      title="Policy layers, Enforced and Block Inheritance"
      description="A computer receives policy in a fixed order. Local policy arrives first. A site GPO and a normal domain GPO are stopped at a Block Inheritance wall on the OU, shown by red crosses. An Enforced domain GPO passes through the wall and reaches the computer. The OU GPO arrives last, so it wins where settings conflict."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={16}
      size={{ wide: [740, 420], narrow: [340, 570] }}
    />
  );
}
