"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Linux module 21, lesson 1: disks become PVs, PVs pool into a VG, LVs are carved out, and a new disk grows the pool and an LV.
const nodes: MapNode[] = [
  { id: "sda", glyph: "host", label: "sda", detail: "PV", wide: { x: 100, y: 80 }, narrow: { x: 80, y: 60 } },
  { id: "sdb", glyph: "host", label: "sdb", detail: "PV", wide: { x: 100, y: 190 }, narrow: { x: 260, y: 60 } },
  { id: "sdc", glyph: "host", label: "sdc (new)", detail: "PV", wide: { x: 100, y: 300 }, narrow: { x: 170, y: 150 } },
  { id: "vg", glyph: "balancer", label: "vg_data", detail: "volume group", wide: { x: 370, y: 190 }, narrow: { x: 170, y: 270 } },
  { id: "root", glyph: "server", label: "lv_root", detail: "30 GiB", wide: { x: 630, y: 90 }, narrow: { x: 80, y: 420 } },
  { id: "data", glyph: "server", label: "lv_data", detail: "volume", wide: { x: 630, y: 290 }, narrow: { x: 260, y: 420 } },
];

const links: MapLink[] = [
  { from: "sda", to: "vg" },
  { from: "sdb", to: "vg" },
  { from: "sdc", to: "vg" },
  { from: "vg", to: "root" },
  { from: "vg", to: "data" },
];

const zones: MapZone[] = [
  { label: "Physical disks", tone: "closet", wide: { x: 14, y: 14, w: 180, h: 346 }, narrow: { x: 8, y: 8, w: 324, h: 200 } },
  { label: "Pool", tone: "wan", wide: { x: 270, y: 14, w: 200, h: 346 }, narrow: { x: 8, y: 225, w: 324, h: 110 } },
  { label: "Logical volumes", tone: "lan2", wide: { x: 530, y: 14, w: 196, h: 346 }, narrow: { x: 8, y: 350, w: 324, h: 150 } },
];

const flows: MapFlow[] = [
  { path: ["sda", "vg"], color: COLORS.blue, label: "Disks join the pool", at: 0, speed: 150, quiet: true },
  { path: ["sdb", "vg"], color: COLORS.blue, label: "Disks join the pool", at: 0.4, speed: 150 },
  { path: ["vg", "root"], color: COLORS.green, label: "Space carved into LVs", at: 3.5, speed: 150 },
  { path: ["vg", "data"], color: COLORS.green, label: "Space carved into LVs", at: 4, speed: 150 },
  { path: ["sdc", "vg"], color: COLORS.amber, label: "New disk grows the pool and an LV", at: 8, speed: 150 },
  { path: ["vg", "data"], color: COLORS.amber, label: "New disk grows the pool and an LV", at: 10.5, speed: 150 },
];

const tags: MapTag[] = [
  { node: "vg", text: "100 GiB", place: "above", color: COLORS.blue, from: 1.8, to: 9.8 },
  { node: "vg", text: "150 GiB", place: "above", color: COLORS.amber, from: 9.8, to: 16 },
  { node: "data", text: "40 GiB", place: "above", color: COLORS.green, from: 5.5, to: 12.6 },
  { node: "data", text: "90 GiB", place: "above", color: COLORS.amber, from: 12.6, to: 16 },
];

export function LvmPoolGrow() {
  return (
    <NetworkMap
      title="Disks, a pool and logical volumes"
      description="Two physical disks become physical volumes and join a volume group, a shared pool of space. Logical volumes are carved out of the pool. Then a third disk is added to the pool, and a logical volume grows into the new space."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={16}
      size={{ wide: [740, 370], narrow: [340, 510] }}
    />
  );
}
