"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// First half: ransomware encrypts the file shares and tries to delete the backups, but the immutable copy refuses.
// Second half: the restore flows back from the immutable copy to the file shares.
const nodes: MapNode[] = [
  { id: "pc", glyph: "laptop", label: "Infected PC", detail: "10.0.10.21", mono: true, wide: { x: 80, y: 110 }, narrow: { x: 70, y: 75 } },
  { id: "shares", glyph: "server", label: "File shares", detail: "10.0.20.5", mono: true, wide: { x: 320, y: 110 }, narrow: { x: 265, y: 75 } },
  { id: "backup", glyph: "server", label: "Backup server", detail: "10.0.20.9", mono: true, wide: { x: 320, y: 275 }, narrow: { x: 170, y: 195 } },
  { id: "vault", glyph: "cloud", label: "Immutable copy", detail: "Offsite, locked", wide: { x: 590, y: 195 }, narrow: { x: 170, y: 355 } },
];

const links: MapLink[] = [
  { from: "pc", to: "shares" },
  { from: "pc", to: "backup" },
  { from: "shares", to: "backup" },
  { from: "backup", to: "vault", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "Office network", tone: "lan", wide: { x: 14, y: 14, w: 440, h: 346 }, narrow: { x: 8, y: 8, w: 324, h: 250 } },
  { label: "Offsite storage", tone: "wan", wide: { x: 480, y: 14, w: 206, h: 346 }, narrow: { x: 8, y: 285, w: 324, h: 145 } },
];

const attack = { color: COLORS.red, label: "Ransomware encrypting and deleting" };
const restore = { color: COLORS.green, label: "Clean restore from the locked copy" };

const flows: MapFlow[] = [
  { path: ["pc", "shares"], at: 0, count: 3, gap: 0.8, speed: 150, ...attack },
  { path: ["pc", "backup", "vault"], drop: true, at: 4, speed: 150, ...attack },
  { path: ["pc", "backup", "vault"], drop: true, at: 6, speed: 150, ...attack },
  { path: ["vault", "backup", "shares"], at: 9, count: 2, gap: 1, speed: 150, ...restore },
];

const tags: MapTag[] = [
  { node: "shares", text: "Encrypted", color: COLORS.red, place: "above", from: 1.5, to: 9, shift: { x: 0, y: -4 }, narrowShift: { x: 0, y: -4 } },
  { node: "shares", text: "Restored", color: COLORS.green, place: "above", from: 11.5, to: 14, shift: { x: 0, y: -4 }, narrowShift: { x: 0, y: -4 } },
  { node: "vault", text: "Delete refused", color: COLORS.amber, place: "below", from: 5, to: 8.5, shift: { x: 0, y: 4 }, narrowShift: { x: 0, y: 0 } },
];

export function RansomwareImmutableBackup() {
  return (
    <NetworkMap
      title="Ransomware against an immutable backup"
      description="Ransomware on an infected PC encrypts the file shares and then tries to delete the backups through the backup server. The offsite immutable copy refuses the delete request, so after the attack the backup server restores clean data from it back to the file shares."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={14}
      size={{ wide: [700, 374], narrow: [340, 440] }}
    />
  );
}
