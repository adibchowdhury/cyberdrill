"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows module 39, lesson 6: Live Migration copies memory in rounds, pauses the VM briefly, then runs it on host 2 while users stay connected.
const nodes: MapNode[] = [
  { id: "host1", glyph: "host", label: "HV-HOST01", detail: "source host", wide: { x: 130, y: 95 }, narrow: { x: 80, y: 75 } },
  { id: "host2", glyph: "host", label: "HV-HOST02", detail: "destination host", wide: { x: 610, y: 95 }, narrow: { x: 260, y: 75 } },
  { id: "switch", glyph: "switch", label: "Migration network", wide: { x: 370, y: 190 }, narrow: { x: 170, y: 195 } },
  { id: "san", glyph: "server", label: "Shared storage", detail: "VM files", wide: { x: 610, y: 345 }, narrow: { x: 255, y: 390 } },
  { id: "users", glyph: "laptop", label: "Users", detail: "connected to the VM", wide: { x: 130, y: 345 }, narrow: { x: 85, y: 390 } },
];

const links: MapLink[] = [
  { from: "host1", to: "switch" },
  { from: "host2", to: "switch" },
  { from: "san", to: "switch" },
  { from: "users", to: "switch" },
];

const zones: MapZone[] = [
  { label: "Hyper-V cluster", tone: "closet", wide: { x: 14, y: 14, w: 712, h: 250 }, narrow: { x: 8, y: 8, w: 324, h: 270 } },
  { label: "Office", tone: "lan", wide: { x: 14, y: 285, w: 330, h: 124 }, narrow: { x: 8, y: 300, w: 160, h: 190 } },
  { label: "Storage room", tone: "closet", wide: { x: 400, y: 285, w: 326, h: 124 }, narrow: { x: 172, y: 300, w: 160, h: 190 } },
];

const flows: MapFlow[] = [
  { path: ["users", "switch", "host1"], roundTrip: true, color: COLORS.green, label: "Users stay connected", at: 0, speed: 130, count: 4, gap: 2, quiet: true },
  { path: ["host1", "switch", "host2"], color: COLORS.blue, label: "Memory copied in rounds", at: 1, speed: 160, count: 4, gap: 0.3, quiet: true },
  { path: ["host1", "switch", "host2"], color: COLORS.blue, label: "Memory copied in rounds", at: 5, speed: 160, count: 2, gap: 0.3, quiet: true },
  { path: ["host1", "switch", "host2"], color: COLORS.violet, label: "Last changes and VM state", at: 9, speed: 160, text: "Δ" },
  { path: ["users", "switch", "host2"], roundTrip: true, color: COLORS.green, label: "Users stay connected", at: 12.5, speed: 130, count: 3, gap: 1.6, quiet: true },
  { path: ["host2", "switch", "san"], color: COLORS.amber, label: "VM files stay on shared storage", at: 3, speed: 130, quiet: true, count: 4, gap: 4 },
];

const tags: MapTag[] = [
  { node: "host1", text: "VM running", place: "below", color: COLORS.green, from: 0, to: 9 },
  { node: "host1", text: "paused", place: "below", color: COLORS.red, from: 9, to: 11.5 },
  { node: "host2", text: "VM starts", place: "below", color: COLORS.green, from: 11, to: 18 },
];

export function LiveMigrationRounds() {
  return (
    <NetworkMap
      title="Live Migration: memory moves, users stay connected"
      description="A running virtual machine moves from one Hyper-V host to another. Its memory is copied across the migration network in rounds, each round smaller than the last, while users stay connected. A brief pause sends the last changes, then the VM runs on the second host and users keep working. The VM's files stay on shared storage both hosts can reach."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={18}
      size={{ wide: [740, 420], narrow: [340, 500] }}
    />
  );
}
