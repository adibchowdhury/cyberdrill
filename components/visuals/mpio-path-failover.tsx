"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// One server, two paths to the same storage. Both paths carry traffic; one uplink fails and the other keeps the disk online.
const nodes: MapNode[] = [
  { id: "server", glyph: "server", label: "Server", detail: "two NICs, MPIO on", wide: { x: 90, y: 170 }, narrow: { x: 170, y: 60 } },
  { id: "swA", glyph: "switch", label: "Switch A", wide: { x: 320, y: 80 }, narrow: { x: 70, y: 200 } },
  { id: "swB", glyph: "switch", label: "Switch B", wide: { x: 320, y: 260 }, narrow: { x: 270, y: 200 } },
  { id: "san", glyph: "server", label: "SAN", detail: "one LUN", wide: { x: 580, y: 170 }, narrow: { x: 170, y: 350 } },
  { id: "cut", glyph: "switch", label: "", hidden: true, wide: { x: 450, y: 125 }, narrow: { x: 120, y: 275 } },
];

const links: MapLink[] = [
  { from: "server", to: "swA" },
  { from: "server", to: "swB" },
  { from: "swA", to: "san" },
  { from: "swB", to: "san" },
];

const zones: MapZone[] = [
  { label: "Storage network", tone: "closet", wide: { x: 14, y: 30, w: 672, h: 290 }, narrow: { x: 8, y: 8, w: 324, h: 440 } },
];

const flows: MapFlow[] = [
  { path: ["server", "swA", "san"], at: 0, speed: 170, text: "A", color: COLORS.blue, label: "Disk traffic on path A", count: 3, gap: 1.3, roundTrip: true },
  { path: ["server", "swB", "san"], at: 0.6, speed: 170, text: "B", color: COLORS.green, label: "Disk traffic on path B", count: 3, gap: 1.3, roundTrip: true },
  { path: ["server", "swA", "cut"], at: 6.2, speed: 170, text: "A", color: COLORS.blue, label: "Path A breaks", drop: true },
  { path: ["server", "swB", "san"], at: 8.2, speed: 170, text: "B", color: COLORS.green, label: "Disk traffic on path B", count: 3, gap: 1.2, roundTrip: true },
];

const tags: MapTag[] = [
  { node: "server", text: "One disk, two paths", color: COLORS.cyan, from: 0, to: 6, place: "above" },
  { node: "swA", text: "Uplink failed", color: COLORS.red, from: 7.4, to: 13.6, place: "above" },
  { node: "server", text: "Disk stays online", color: COLORS.green, from: 8.6, to: 13.6, place: "above" },
];

export function MpioPathFailover() {
  return (
    <NetworkMap
      title="Multipath I/O: a path fails, the disk stays"
      description="A server with two network cards reaches one storage LUN through two switches. Traffic flows on both paths. The uplink from Switch A to the SAN breaks, and the server keeps using the path through Switch B, so the disk never disappears."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={14}
      size={{ wide: [700, 340], narrow: [340, 460] }}
    />
  );
}
