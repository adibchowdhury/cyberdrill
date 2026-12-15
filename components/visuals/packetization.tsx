"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// One file, four packets: they take different routes, arrive out of order and are put back in order.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "Laptop", wide: { x: 55, y: 150 }, narrow: { x: 170, y: 40 } },
  { id: "r1", glyph: "router", label: "Router", wide: { x: 185, y: 150 }, narrow: { x: 170, y: 140 } },
  { id: "ra", glyph: "router", label: "Router", wide: { x: 320, y: 70 }, narrow: { x: 85, y: 232 } },
  { id: "rb", glyph: "router", label: "Router", wide: { x: 320, y: 230 }, narrow: { x: 255, y: 232 } },
  { id: "rc", glyph: "router", label: "Router", wide: { x: 455, y: 70 }, narrow: { x: 85, y: 336 } },
  { id: "rd", glyph: "router", label: "Router", wide: { x: 455, y: 230 }, narrow: { x: 255, y: 336 } },
  { id: "r2", glyph: "router", label: "Router", wide: { x: 590, y: 150 }, narrow: { x: 170, y: 428 } },
  { id: "server", glyph: "server", label: "Server", wide: { x: 705, y: 150 }, narrow: { x: 170, y: 520 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "r1" },
  { from: "r1", to: "ra" },
  { from: "r1", to: "rb" },
  { from: "ra", to: "rc" },
  { from: "rb", to: "rd" },
  { from: "ra", to: "rd" },
  { from: "rc", to: "r2" },
  { from: "rd", to: "r2" },
  { from: "r2", to: "server" },
];

const zones: MapZone[] = [
  { label: "Internet", tone: "internet", wide: { x: 140, y: 14, w: 500, h: 272 }, narrow: { x: 24, y: 96, w: 292, h: 380 } },
];

const label = "Packets of one file";
const speed = 110;
const flows: MapFlow[] = [
  { path: ["laptop", "r1", "ra", "rc", "r2", "server"], text: "1", color: COLORS.blue, label, at: 0, speed },
  { path: ["laptop", "r1", "ra", "rd", "r2", "server"], text: "2", color: COLORS.blue, label, at: 0.5, speed },
  { path: ["laptop", "r1", "rb", "rd", "r2", "server"], text: "3", color: COLORS.blue, label, at: 1, speed },
  { path: ["laptop", "r1", "ra", "rc", "r2", "server"], text: "4", color: COLORS.blue, label, at: 1.5, speed },
];

// On the desktop layout, packets arrive in the order 1, 3, 2, 4.
const tags: MapTag[] = [
  { node: "laptop", text: "File split into 4 packets", place: "below", color: COLORS.blue, from: 0, to: 2.4, shift: { x: 50, y: 0 }, narrowShift: { x: 105, y: -38 } },
  { node: "server", text: "Arrived 1, 3, 2, 4", place: "below", color: COLORS.amber, from: 7.6, to: 11.5, shift: { x: -40, y: 0 } },
  { node: "server", text: "Put back in order: 1 2 3 4", place: "below", color: COLORS.green, from: 9, to: 11.5, shift: { x: -60, y: 24 }, narrowShift: { x: 0, y: 24 } },
];

export function Packetization() {
  return (
    <NetworkMap
      title="One file, many packets"
      description="A laptop splits a file into four numbered packets. They cross the internet by different routes, arrive at the server out of order, and are put back in order."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={11.5}
      size={{ wide: [760, 330], narrow: [340, 610] }}
    />
  );
}
