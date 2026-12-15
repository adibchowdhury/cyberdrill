"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag } from "@/components/visuals/network-map";

// A switch learns where A and B are from the frames they send, then stops flooding.
const nodes: MapNode[] = [
  { id: "a", glyph: "host", label: "PC A", detail: "port 1", wide: { x: 110, y: 70 }, narrow: { x: 60, y: 70 } },
  { id: "b", glyph: "host", label: "PC B", detail: "port 2", wide: { x: 110, y: 240 }, narrow: { x: 280, y: 70 } },
  { id: "c", glyph: "host", label: "PC C", detail: "port 3", wide: { x: 550, y: 70 }, narrow: { x: 60, y: 330 } },
  { id: "d", glyph: "host", label: "PC D", detail: "port 4", wide: { x: 550, y: 240 }, narrow: { x: 280, y: 330 } },
  { id: "switch", glyph: "switch", label: "Switch", wide: { x: 330, y: 150 }, narrow: { x: 170, y: 190 } },
];

const links: MapLink[] = ["a", "b", "c", "d"].map((id) => ({ from: id, to: "switch" }));

const toB = { color: COLORS.blue, label: "Frame from A to B" };
const toA = { color: COLORS.green, label: "Reply from B to A" };

const flows: MapFlow[] = [
  { path: ["a", "switch"], at: 0, quiet: true, ...toB },
  { path: ["switch", "b"], at: 1.8, ...toB },
  { path: ["switch", "c"], at: 1.8, ...toB },
  { path: ["switch", "d"], at: 1.8, ...toB },
  { path: ["b", "switch"], at: 4.2, quiet: true, ...toA },
  { path: ["switch", "a"], at: 6.03, ...toA },
  { path: ["a", "switch"], at: 8.4, quiet: true, ...toB },
  { path: ["switch", "b"], at: 10.2, ...toB },
];

const tables: MapTable[] = [
  {
    node: "switch",
    title: "MAC address table",
    place: "below",
    width: 160,
    shift: { x: 0, y: -8 },
    narrowShift: { x: 0, y: -12 },
    rows: [
      { text: "MAC of A → port 1", from: 1.8 },
      { text: "MAC of B → port 2", from: 6.03 },
    ],
  },
];

const tags: MapTag[] = [
  { node: "switch", text: "B unknown: flood", color: COLORS.amber, from: 1.8, to: 3.8 },
  { node: "switch", text: "A known: port 1 only", color: COLORS.green, from: 6, to: 7.9 },
  { node: "switch", text: "B known: port 2 only", color: COLORS.blue, from: 10.2, to: 12.2 },
];

export function SwitchMacLearning() {
  return (
    <NetworkMap
      title="How a switch learns"
      description="PC A sends a frame to PC B. The switch learns A's port, and because it does not know B yet it floods the frame to every other port. B replies, the switch learns B's port and sends the reply only to A. Later frames between them go out one port only."
      nodes={nodes}
      links={links}
      flows={flows}
      tables={tables}
      tags={tags}
      loop={12.6}
      size={{ wide: [660, 310], narrow: [340, 400] }}
    />
  );
}
