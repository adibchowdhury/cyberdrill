"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Cybersecurity module 73, lesson 4: encryption spreads across shares, the immutable copy stays locked,
// then a verified restore flows into a clean rebuilt server.
const nodes: MapNode[] = [
  { id: "pc", glyph: "laptop", label: "Infected PC", detail: "10.0.10.21", mono: true, wide: { x: 80, y: 60 }, narrow: { x: 70, y: 60 } },
  { id: "fs1", glyph: "server", label: "Share A", detail: "10.0.20.5", mono: true, wide: { x: 80, y: 190 }, narrow: { x: 70, y: 175 } },
  { id: "fs2", glyph: "server", label: "Share B", detail: "10.0.20.6", mono: true, wide: { x: 80, y: 320 }, narrow: { x: 270, y: 175 } },
  { id: "backup", glyph: "server", label: "Backup server", detail: "10.0.20.9", mono: true, wide: { x: 330, y: 190 }, narrow: { x: 170, y: 270 } },
  { id: "vault", glyph: "cloud", label: "Immutable copy", detail: "Locked, offsite", wide: { x: 580, y: 80 }, narrow: { x: 70, y: 395 } },
  { id: "clean", glyph: "server", label: "Rebuilt server", detail: "Clean image", wide: { x: 580, y: 320 }, narrow: { x: 270, y: 395 } },
];

const links: MapLink[] = [
  { from: "pc", to: "fs1" },
  { from: "fs1", to: "fs2" },
  { from: "fs1", to: "backup" },
  { from: "pc", to: "backup" },
  { from: "backup", to: "vault", kind: "wan" },
  { from: "vault", to: "clean", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "Production network", tone: "lan", wide: { x: 14, y: 14, w: 400, h: 400 }, narrow: { x: 8, y: 8, w: 324, h: 330 } },
  { label: "Offsite and isolated recovery", tone: "lan2", wide: { x: 440, y: 14, w: 286, h: 400 }, narrow: { x: 8, y: 345, w: 324, h: 140 } },
];

const attack = { color: COLORS.red, label: "Ransomware spreading" };
const restore = { color: COLORS.green, label: "Verified restore" };

const flows: MapFlow[] = [
  { path: ["pc", "fs1"], at: 0, count: 2, gap: 0.7, speed: 150, ...attack },
  { path: ["fs1", "fs2"], at: 2, count: 2, gap: 0.7, speed: 150, ...attack },
  { path: ["pc", "backup", "vault"], drop: true, at: 5, speed: 150, ...attack },
  { path: ["vault", "clean"], at: 9, count: 2, gap: 1, speed: 150, ...restore },
];

const tags: MapTag[] = [
  { node: "fs1", text: "Encrypted", color: COLORS.red, place: "right", from: 1.5, to: 15 },
  { node: "fs2", text: "Encrypted", color: COLORS.red, place: "right", from: 3.5, to: 15 },
  { node: "vault", text: "Delete refused", color: COLORS.amber, place: "below", from: 6.5, to: 9 },
  { node: "clean", text: "Hash checked", color: COLORS.green, place: "above", from: 11, to: 13 },
  { node: "clean", text: "Data restored", color: COLORS.green, place: "below", from: 13, to: 16 },
];

export function RansomwareSpreadRestore() {
  return (
    <NetworkMap
      title="Ransomware spreads, the locked copy survives"
      description="Ransomware on an infected PC encrypts two file shares and tries to delete the backups, but the offsite immutable copy refuses. After eradication, data from that copy is checked against its recorded hash and restored onto a rebuilt clean server."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={17}
      size={{ wide: [740, 430], narrow: [340, 500] }}
    />
  );
}
