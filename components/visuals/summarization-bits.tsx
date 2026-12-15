"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Four /24s at one site are advertised upstream as a single /22.
const NETS = ["10.1.0.0/24", "10.1.1.0/24", "10.1.2.0/24", "10.1.3.0/24"];

const nodes: MapNode[] = [
  ...NETS.map((net, i) => ({
    id: `lan${i}`,
    glyph: "switch" as const,
    label: `LAN ${i + 1}`,
    detail: net,
    mono: true,
    wide: { x: 80, y: 56 + i * 84 },
    narrow: { x: 70 + (i % 2) * 200, y: 52 + Math.floor(i / 2) * 104 },
  })),
  { id: "site", glyph: "router", label: "Site router", wide: { x: 300, y: 182 }, narrow: { x: 170, y: 300 } },
  { id: "core", glyph: "router", label: "Core router", wide: { x: 540, y: 182 }, narrow: { x: 170, y: 440 } },
];

const links: MapLink[] = [...NETS.map((_, i) => ({ from: `lan${i}`, to: "site" })), { from: "site", to: "core", kind: "wan" as const }];

const zones: MapZone[] = [{ label: "Site A", tone: "lan", wide: { x: 14, y: 8, w: 360, h: 360 }, narrow: { x: 8, y: 8, w: 324, h: 350 } }];

const four = { color: COLORS.amber, label: "Four /24 routes inside the site" };
const one = { color: COLORS.green, label: "One summary route sent upstream" };

const flows: MapFlow[] = [
  ...NETS.map((_, i) => ({ path: [`lan${i}`, "site"], at: i * 0.25, ...four })),
  { path: ["site", "core"], at: 2.6, speed: 110, ...one },
];

const tables: MapTable[] = [
  {
    node: "core",
    title: "Core routing table",
    place: "below",
    width: 170,
    shift: { x: 0, y: 0 },
    narrowShift: { x: 0, y: -6 },
    rows: [{ text: "10.1.0.0/22 → Site A", from: 4.8 }],
  },
];

const tags: MapTag[] = [
  { node: "site", text: "10.1.0.0/22", mono: true, color: COLORS.green, place: "above", from: 2.4, to: 6.8 },
  { node: "core", text: "1 route, not 4", color: COLORS.green, place: "above", from: 4.8, to: 7.6 },
];

export function SummarizationBits() {
  return (
    <NetworkMap
      title="Four routes become one"
      description="Site A has four LANs, 10.1.0.0/24 to 10.1.3.0/24. They are contiguous and share their first 22 bits, so the site router advertises a single summary, 10.1.0.0/22, to the core router. The core router stores one route for the whole site instead of four."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tables={tables}
      tags={tags}
      loop={8}
      size={{ wide: [680, 376], narrow: [340, 540] }}
    />
  );
}
