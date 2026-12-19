"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A RAID 1 mirror: every write goes to both disks, one disk fails, a replacement is added and the data is copied across.
const nodes: MapNode[] = [
  { id: "app", glyph: "host", label: "Server", detail: "writes to /dev/md0", wide: { x: 90, y: 180 }, narrow: { x: 170, y: 50 } },
  { id: "sda", glyph: "server", label: "Disk 1", detail: "/dev/sda1", wide: { x: 400, y: 80 }, narrow: { x: 85, y: 190 } },
  { id: "sdb", glyph: "server", label: "Disk 2", detail: "/dev/sdb1", wide: { x: 400, y: 280 }, narrow: { x: 255, y: 190 } },
  { id: "new", glyph: "server", label: "Replacement", detail: "/dev/sdc1", wide: { x: 640, y: 280 }, narrow: { x: 255, y: 400 } },
];

const links: MapLink[] = [
  { from: "app", to: "sda" },
  { from: "app", to: "sdb" },
  { from: "sdb", to: "new" },
  { from: "sda", to: "new" },
];

const zones: MapZone[] = [
  { label: "RAID 1 array md0", tone: "lan", wide: { x: 290, y: 14, w: 250, h: 332 }, narrow: { x: 8, y: 114, w: 324, h: 150 } },
];

const flows: MapFlow[] = [
  { path: ["app", "sda"], color: COLORS.green, label: "Writes go to both disks", at: 0, speed: 130, count: 2, gap: 1 },
  { path: ["app", "sdb"], color: COLORS.green, label: "Writes go to both disks", at: 0, speed: 130, count: 2, gap: 1 },
  { path: ["app", "sdb"], color: COLORS.red, label: "Disk 2 fails", at: 4.5, speed: 130, drop: true },
  { path: ["app", "sda"], color: COLORS.amber, label: "Degraded: one disk serves", at: 6, speed: 130 },
  { path: ["sda", "new"], color: COLORS.blue, label: "Rebuild copies the data", at: 8, speed: 90, count: 3, gap: 0.8 },
];

const tags: MapTag[] = [
  { node: "sda", text: "in sync", place: "above", color: COLORS.green, from: 0.5, to: 4 },
  { node: "sdb", text: "in sync", place: "below", color: COLORS.green, from: 0.5, to: 4 },
  { node: "sdb", text: "[U_] failed", place: "below", color: COLORS.red, from: 5, to: 8 },
  { node: "new", text: "added", place: "below", color: COLORS.blue, from: 7.5, to: 9 },
  { node: "new", text: "rebuilding", place: "below", color: COLORS.blue, from: 9, to: 13 },
];

export function RaidMirrorRebuild() {
  return (
    <NetworkMap
      title="A failed mirror disk and its rebuild"
      description="A server writes every block to both disks of a RAID 1 mirror. One disk fails and the array keeps running on the other, then a replacement disk is added and the data is copied onto it until the mirror is whole again."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 360], narrow: [340, 500] }}
    />
  );
}
