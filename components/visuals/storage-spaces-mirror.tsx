"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// New-VirtualDisk -ResiliencySettingName Mirror: every write is stored on two physical disks in the pool.
const nodes: MapNode[] = [
  { id: "app", glyph: "laptop", label: "Files", detail: "read and write", wide: { x: 80, y: 200 }, narrow: { x: 170, y: 55 } },
  { id: "vd", glyph: "server", label: "Virtual disk", detail: "Mirror, volume D:", wide: { x: 320, y: 200 }, narrow: { x: 170, y: 190 } },
  { id: "d1", glyph: "host", label: "Disk 1", wide: { x: 620, y: 80 }, narrow: { x: 60, y: 420 } },
  { id: "d2", glyph: "host", label: "Disk 2", wide: { x: 620, y: 200 }, narrow: { x: 170, y: 420 } },
  { id: "d3", glyph: "host", label: "Disk 3", wide: { x: 620, y: 320 }, narrow: { x: 280, y: 420 } },
];

const links: MapLink[] = [
  { from: "app", to: "vd" },
  { from: "vd", to: "d1" },
  { from: "vd", to: "d2" },
  { from: "vd", to: "d3" },
];

const zones: MapZone[] = [
  { label: "Storage pool", tone: "lan2", wide: { x: 500, y: 8, w: 226, h: 384 }, narrow: { x: 8, y: 330, w: 324, h: 190 } },
];

const flows: MapFlow[] = [
  { path: ["app", "vd", "d1"], color: COLORS.green, label: "Write: stored twice", at: 0, speed: 160, quiet: true },
  { path: ["app", "vd", "d2"], color: COLORS.green, at: 0.4, speed: 160, quiet: true },
  { path: ["vd", "d1"], color: COLORS.red, label: "Write to the failed disk", at: 7, speed: 160, drop: true },
  { path: ["app", "vd", "d2"], color: COLORS.blue, label: "Read: data still there", at: 8.5, speed: 160, roundTrip: true, quiet: true },
];

const tags: MapTag[] = [
  { node: "vd", text: "2 copies", place: "above", color: COLORS.green, from: 1, to: 6, shift: { x: 0, y: 0 } },
  { node: "d1", text: "fails", place: "left", color: COLORS.red, from: 6.5, to: 14, only: "wide" },
  { node: "d1", text: "fails", place: "above", color: COLORS.red, from: 6.5, to: 14, only: "narrow" },
  { node: "d3", text: "spare space", place: "below", color: COLORS.amber, from: 0, to: 14 },
];

export function StorageSpacesMirror() {
  return (
    <NetworkMap
      title="A mirrored Storage Space survives a disk failure"
      description="Files written to a mirrored virtual disk are stored on two physical disks in the storage pool. When Disk 1 fails, writes to it are refused, but the same data is still read from Disk 2, and Disk 3 stays as spare pool space."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 400], narrow: [340, 540] }}
    />
  );
}
