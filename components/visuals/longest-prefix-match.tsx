"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag } from "@/components/visuals/network-map";

// One destination matches four routes. The router forwards on the most specific one, the /24.
const nodes: MapNode[] = [
  { id: "pc", glyph: "laptop", label: "Laptop", detail: "to 10.1.2.25", mono: true, wide: { x: 70, y: 150 }, narrow: { x: 170, y: 45 } },
  { id: "r1", glyph: "router", label: "Router", wide: { x: 250, y: 150 }, narrow: { x: 170, y: 150 } },
  { id: "ra", glyph: "router", label: "Router A", detail: "0.0.0.0/0", mono: true, wide: { x: 560, y: 45 }, narrow: { x: 40, y: 270 } },
  { id: "rb", glyph: "router", label: "Router B", detail: "10.0.0.0/8", mono: true, wide: { x: 560, y: 125 }, narrow: { x: 125, y: 270 } },
  { id: "rc", glyph: "router", label: "Router C", detail: "10.1.0.0/16", mono: true, wide: { x: 560, y: 205 }, narrow: { x: 215, y: 270 } },
  { id: "rd", glyph: "router", label: "Router D", detail: "10.1.2.0/24", mono: true, wide: { x: 560, y: 285 }, narrow: { x: 300, y: 270 } },
];

const links: MapLink[] = [
  { from: "pc", to: "r1" },
  { from: "r1", to: "ra" },
  { from: "r1", to: "rb" },
  { from: "r1", to: "rc" },
  { from: "r1", to: "rd" },
];

const SPEED = 130;
const first = 180 / SPEED + 0.2;
const winnerAt = first + 3.2;

const flows: MapFlow[] = [
  { path: ["pc", "r1"], at: 0, speed: SPEED, color: COLORS.blue, label: "Packet to 10.1.2.25" },
  { path: ["r1", "rd"], at: winnerAt, speed: SPEED, color: COLORS.green, label: "Forwarded on the longest match" },
];

const tables: MapTable[] = [
  {
    node: "r1",
    title: "Routes that match",
    place: "below",
    width: 200,
    shift: { x: -90, y: 28 },
    narrowShift: { x: 0, y: 150 },
    rows: [
      { text: "0.0.0.0/0     matches", from: first },
      { text: "10.0.0.0/8    matches", from: first + 0.8 },
      { text: "10.1.0.0/16   matches", from: first + 1.6 },
      { text: "10.1.2.0/24   matches", from: first + 2.4 },
    ],
  },
];

const tags: MapTag[] = [{ node: "r1", text: "Longest prefix wins", place: "above", color: COLORS.green, from: winnerAt - 0.2 }];

export function LongestPrefixMatch() {
  return (
    <NetworkMap
      title="The most specific route wins"
      description="A packet for 10.1.2.25 reaches a router whose table holds four matching routes: a default route, a /8, a /16 and a /24. The matching rows light up one after another, and the router forwards the packet to the next hop of the /24, the longest prefix."
      nodes={nodes}
      links={links}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={winnerAt + 3.6}
      size={{ wide: [760, 350], narrow: [340, 480] }}
    />
  );
}
