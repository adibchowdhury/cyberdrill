"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows module 44, lesson 1: ransomware encrypts production and the backup share but cannot touch the immutable offsite copy, which restores production.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "Infected laptop", wide: { x: 110, y: 110 }, narrow: { x: 80, y: 80 } },
  { id: "prod", glyph: "server", label: "Production server", detail: "FS01", wide: { x: 370, y: 110 }, narrow: { x: 255, y: 80 } },
  { id: "backup", glyph: "server", label: "Backup server", detail: "backup share", wide: { x: 370, y: 320 }, narrow: { x: 80, y: 265 } },
  { id: "cloud", glyph: "cloud", label: "Immutable offsite copy", wide: { x: 630, y: 215 }, narrow: { x: 255, y: 425 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "prod" },
  { from: "prod", to: "backup" },
  { from: "prod", to: "cloud", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "Office network", tone: "lan", wide: { x: 14, y: 14, w: 490, h: 392 }, narrow: { x: 8, y: 8, w: 324, h: 330 } },
  { label: "Offsite storage", tone: "internet", wide: { x: 540, y: 14, w: 186, h: 392 }, narrow: { x: 8, y: 352, w: 324, h: 140 } },
];

const flows: MapFlow[] = [
  { path: ["prod", "backup"], color: COLORS.green, label: "Nightly backup", at: 0, speed: 130, count: 2, gap: 0.6, quiet: true },
  { path: ["prod", "cloud"], color: COLORS.blue, label: "Copy to the immutable store", at: 0.5, speed: 130, count: 2, gap: 0.6, quiet: true },
  { path: ["laptop", "prod"], color: COLORS.red, label: "Ransomware", at: 5, speed: 130, count: 3, gap: 0.5 },
  { path: ["laptop", "prod", "backup"], color: COLORS.red, label: "Ransomware", at: 8, speed: 130, count: 2, gap: 0.5, quiet: true },
  { path: ["laptop", "prod", "cloud"], drop: true, color: COLORS.red, label: "Ransomware", at: 10.5, speed: 130 },
  { path: ["cloud", "prod"], color: COLORS.violet, label: "Restore from the clean copy", at: 13.5, speed: 130, count: 3, gap: 0.6 },
];

const tags: MapTag[] = [
  { node: "prod", text: "encrypted", place: "above", color: COLORS.red, from: 7, to: 15 },
  { node: "prod", text: "restored", place: "above", color: COLORS.green, from: 16.5, to: 21 },
  { node: "backup", text: "encrypted too", place: "below", color: COLORS.red, from: 10, to: 21 },
  { node: "cloud", text: "locked: cannot be changed", place: "below", color: COLORS.green, from: 0, to: 21 },
];

export function ImmutableBackupRansomware() {
  return (
    <NetworkMap
      title="Ransomware cannot reach an immutable copy"
      description="A production server sends nightly backups to a backup server and to an immutable offsite copy. Ransomware from an infected laptop encrypts the production server and the backup share, but its attempt to change the offsite copy is blocked with a red cross. The clean offsite copy is then restored to production."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={21}
      size={{ wide: [740, 420], narrow: [340, 500] }}
    />
  );
}
