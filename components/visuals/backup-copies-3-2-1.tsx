"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Nightly backup: the server writes to a local disk, the local copy goes offsite over SSH,
// and the offsite host keeps a locked, write-once copy. Then a restore pulls the data back.
const nodes: MapNode[] = [
  { id: "server", glyph: "server", label: "Linux server", detail: "/home /etc /var/lib", wide: { x: 90, y: 170 }, narrow: { x: 75, y: 85 } },
  { id: "disk", glyph: "server", label: "Backup disk", detail: "/backup", mono: true, wide: { x: 300, y: 170 }, narrow: { x: 265, y: 85 } },
  { id: "offsite", glyph: "cloud", label: "Offsite host", detail: "203.0.113.20", mono: true, wide: { x: 570, y: 90 }, narrow: { x: 170, y: 255 } },
  { id: "vault", glyph: "cloud", label: "Immutable copy", detail: "write-once", wide: { x: 570, y: 255 }, narrow: { x: 170, y: 385 } },
];

const links: MapLink[] = [
  { from: "server", to: "disk" },
  { from: "disk", to: "offsite", kind: "wan" },
  { from: "offsite", to: "vault", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "Your site", tone: "lan", wide: { x: 14, y: 30, w: 400, h: 290 }, narrow: { x: 8, y: 8, w: 324, h: 160 } },
  { label: "Offsite", tone: "wan", wide: { x: 440, y: 30, w: 246, h: 290 }, narrow: { x: 8, y: 190, w: 324, h: 262 } },
];

const flows: MapFlow[] = [
  { path: ["server", "disk"], at: 0, count: 3, gap: 0.5, speed: 150, text: "1", color: COLORS.amber, label: "Nightly backup to local disk" },
  { path: ["disk", "offsite"], at: 3, count: 2, gap: 0.7, speed: 150, text: "2", color: COLORS.blue, label: "Copy offsite over SSH" },
  { path: ["offsite", "vault"], at: 6, count: 2, gap: 0.7, speed: 150, text: "3", color: COLORS.violet, label: "Locked copy" },
  { path: ["vault", "offsite", "disk", "server"], at: 9, count: 3, gap: 0.5, speed: 190, color: COLORS.green, label: "Restore" },
];

const tags: MapTag[] = [
  { node: "disk", text: "Copy 1", color: COLORS.amber, place: "above", from: 1.5, to: 14 },
  { node: "offsite", text: "Copy 2, off site", color: COLORS.blue, place: "above", from: 4.5, to: 14 },
  { node: "vault", text: "Cannot be deleted", color: COLORS.violet, place: "below", from: 7.5, to: 14 },
  { node: "server", text: "Restored", color: COLORS.green, place: "above", from: 12.5, to: 14 },
];

export function BackupCopies321() {
  return (
    <NetworkMap
      title="Three copies of the same data"
      description="Each night a Linux server backs up to a local disk. The local copy is sent offsite over SSH, and the offsite host keeps a write-once immutable copy. Later a restore flows from the immutable copy back through the offsite host and local disk to the server."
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
