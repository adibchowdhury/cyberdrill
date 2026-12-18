"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A lifecycle management rule moves ageing blobs from hot to cool to archive. Storage cost per GB falls at
// each step while the cost and delay of reading the data rise.
const nodes: MapNode[] = [
  { id: "rule", glyph: "controller", label: "Lifecycle rule", detail: "runs about daily", wide: { x: 375, y: 70 }, narrow: { x: 170, y: 62 } },
  { id: "hot", glyph: "server", label: "Hot tier", detail: "new data", wide: { x: 110, y: 235 }, narrow: { x: 170, y: 190 } },
  { id: "cool", glyph: "server", label: "Cool tier", detail: "older data", wide: { x: 375, y: 235 }, narrow: { x: 170, y: 325 } },
  { id: "arch", glyph: "server", label: "Archive tier", detail: "oldest data", wide: { x: 640, y: 235 }, narrow: { x: 170, y: 460 } },
];

const links: MapLink[] = [
  { from: "hot", to: "cool", kind: "fiber" },
  { from: "cool", to: "arch", kind: "fiber" },
  { from: "rule", to: "cool" },
];

const zones: MapZone[] = [
  { label: "Storage account", tone: "lan", wide: { x: 12, y: 130, w: 726, h: 214 }, narrow: { x: 8, y: 128, w: 324, h: 410 } },
];

const flows: MapFlow[] = [
  { path: ["hot", "cool"], at: 2, color: COLORS.blue, label: "Blobs move down as they age", count: 3, gap: 0.5, quiet: true },
  { path: ["cool", "arch"], at: 7, color: COLORS.violet, count: 3, gap: 0.5, quiet: true },
  { path: ["rule", "hot"], at: 1.2, color: COLORS.amber, label: "Rule checks blob age", speed: 110, quiet: true },
  { path: ["rule", "cool"], at: 6.2, color: COLORS.amber, speed: 110, quiet: true },
];

const tags: MapTag[] = [
  { node: "hot", text: "Storage cost: highest", place: "above", color: COLORS.red, from: 0, to: 4.5, narrowShift: { x: 0, y: -2 } },
  { node: "hot", text: "Reads: instant", place: "below", color: COLORS.green, from: 0, to: 4.5 },
  { node: "cool", text: "Storage cost: lower", place: "above", color: COLORS.amber, from: 4.5, to: 9 },
  { node: "cool", text: "Reads: instant, extra fee", place: "below", color: COLORS.green, from: 4.5, to: 9, narrowShift: { x: 0, y: 4 } },
  { node: "arch", text: "Storage cost: lowest", place: "above", color: COLORS.green, from: 9, to: 14 },
  { node: "arch", text: "Reads: rehydrate first (hours)", place: "below", color: COLORS.red, from: 9, to: 14, narrowShift: { x: 0, y: 4 } },
];

export function BlobTieringLifecycle() {
  return (
    <NetworkMap
      title="A lifecycle rule moves blobs down the tiers"
      description="A lifecycle management rule on a storage account checks the age of blobs about once a day. Blobs move from the hot tier to the cool tier as they age and on to the archive tier later. Storage cost per gigabyte falls at each step, while reading the data gets more costly and, in archive, slow because the blob must be rehydrated first."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={14.5}
      size={{ wide: [750, 360], narrow: [340, 550] }}
    />
  );
}
