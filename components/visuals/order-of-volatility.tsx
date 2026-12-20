"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A running suspect laptop holds evidence that disappears at different speeds. The examiner collects the most
// short-lived first: memory, then network state and processes, then disk, then logs held by a cloud provider.
const nodes: MapNode[] = [
  { id: "mem", glyph: "host", label: "RAM and cache", wide: { x: 100, y: 90 }, narrow: { x: 62, y: 96 } },
  { id: "net", glyph: "host", label: "Network state", detail: "connections, processes", wide: { x: 100, y: 185 }, narrow: { x: 170, y: 96 } },
  { id: "disk", glyph: "host", label: "Disk", wide: { x: 100, y: 280 }, narrow: { x: 278, y: 96 } },
  { id: "bench", glyph: "laptop", label: "Examiner", detail: "forensic workstation", wide: { x: 390, y: 150 }, narrow: { x: 100, y: 224 } },
  { id: "cloud", glyph: "cloud", label: "Cloud logs", wide: { x: 612, y: 150 }, narrow: { x: 268, y: 240 } },
];

const links: MapLink[] = [
  { from: "mem", to: "bench" },
  { from: "net", to: "bench" },
  { from: "disk", to: "bench" },
  { from: "cloud", to: "bench", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "Suspect laptop, left running", tone: "lan", wide: { x: 14, y: 14, w: 210, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 154 } },
  { label: "Examiner", tone: "lan2", wide: { x: 262, y: 14, w: 256, h: 332 }, narrow: { x: 8, y: 172, w: 190, h: 210 } },
  { label: "Provider", tone: "internet", wide: { x: 554, y: 14, w: 132, h: 332 }, narrow: { x: 208, y: 172, w: 124, h: 210 } },
];

const flows: MapFlow[] = [
  { path: ["mem", "bench"], at: 0.8, speed: 190, color: COLORS.red, label: "1 Most short-lived: RAM" },
  { path: ["net", "bench"], at: 3.8, speed: 190, color: COLORS.orange, label: "2 Network state, processes" },
  { path: ["disk", "bench"], at: 6.8, speed: 190, color: COLORS.blue, label: "3 Disk image" },
  { path: ["cloud", "bench"], at: 9.8, speed: 190, color: COLORS.green, label: "4 Remote logs" },
];

const tags: MapTag[] = [
  { node: "mem", text: "Lost at power-off", color: COLORS.red, place: "above", from: 0, to: 15, narrowShift: { x: 6, y: -16 } },
  { node: "net", text: "Changes constantly", color: COLORS.orange, place: "above", from: 0, to: 15, narrowShift: { x: 0, y: 0 } },
  { node: "disk", text: "Stays until overwritten", color: COLORS.blue, place: "above", from: 0, to: 15, narrowShift: { x: -6, y: -16 } },
  { node: "cloud", text: "Rotates on a schedule", color: COLORS.green, place: "above", from: 0, to: 15, narrowShift: { x: 0, y: 0 } },
];

const rows = [
  { text: "1 RAM image", from: 2.4 },
  { text: "2 Connections, processes", from: 5.4 },
  { text: "3 Disk image", from: 8.4 },
  { text: "4 Cloud audit logs", from: 11.4 },
];

const tables: MapTable[] = [
  { node: "bench", title: "Collection order", place: "below", width: 190, shift: { x: 0, y: 8 }, narrowShift: { x: 4, y: 8 }, rows },
];

export function OrderOfVolatility() {
  return (
    <NetworkMap
      title="Order of volatility"
      description="A suspect laptop is left running. An examiner collects its evidence from the most short-lived to the most lasting: first the contents of RAM, then network connections and running processes, then a disk image, and finally logs held by a cloud provider. A collection list fills in as each item arrives."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={15}
      size={{ wide: [700, 360], narrow: [340, 390] }}
    />
  );
}
