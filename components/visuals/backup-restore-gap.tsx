"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A VM backup lands in a Recovery Services vault as a recovery point; the VM is deleted and restored to a new VM from that point.
const nodes: MapNode[] = [
  { id: "vm", glyph: "server", label: "vm-app01", detail: "10.0.1.4", mono: true, wide: { x: 90, y: 165 }, narrow: { x: 170, y: 55 } },
  { id: "vault", glyph: "cloud", label: "Recovery Services vault", wide: { x: 380, y: 165 }, narrow: { x: 170, y: 220 } },
  { id: "new", glyph: "server", label: "vm-app01-restored", detail: "10.0.1.6", mono: true, wide: { x: 660, y: 165 }, narrow: { x: 170, y: 385 } },
];

const links: MapLink[] = [
  { from: "vm", to: "vault" },
  { from: "vault", to: "new" },
];

const zones: MapZone[] = [
  { label: "Vault", tone: "wan", wide: { x: 270, y: 8, w: 220, h: 314 }, narrow: { x: 8, y: 150, w: 324, h: 140 } },
];

const flows: MapFlow[] = [
  { path: ["vm", "vault"], at: 0.3, color: COLORS.blue, label: "Backup copy", speed: 200, count: 2, gap: 0.5 },
  { path: ["vault", "new"], at: 7.2, color: COLORS.green, label: "Restore", speed: 200, count: 3, gap: 0.4 },
];

const tags: MapTag[] = [
  { node: "vault", text: "Recovery point 02:00", place: "above", color: COLORS.blue, from: 2.2, shift: { x: 0, y: -4 }, only: "wide" },
  { node: "vault", text: "Point at 02:00", place: "right", color: COLORS.blue, from: 2.2, only: "narrow" },
  { node: "vm", text: "Deleted at 09:40", place: "above", color: COLORS.red, from: 4.4, to: 11.5 },
  { node: "vm", text: "02:00 to 09:40 not protected", place: "below", color: COLORS.amber, from: 5.4, to: 11.5, shift: { x: 0, y: 8 }, only: "wide" },
  { node: "vm", text: "Gap: 02:00 to 09:40", place: "right", color: COLORS.amber, from: 5.4, to: 11.5, only: "narrow" },
  { node: "new", text: "Data as of 02:00", place: "above", color: COLORS.green, from: 9.4, only: "wide" },
  { node: "new", text: "As of 02:00", place: "right", color: COLORS.green, from: 9.4, only: "narrow" },
];

export function BackupRestoreGap() {
  return (
    <NetworkMap
      title="A restore returns the data as it was at the recovery point"
      description="A VM is backed up to a Recovery Services vault, creating a recovery point at 02:00. When the VM is deleted at 09:40 and restored to a new VM, it comes back as it was at 02:00, so the changes made between the recovery point and the deletion are lost."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={12.8}
      size={{ wide: [760, 330], narrow: [340, 470] }}
    />
  );
}
