"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows module 39, lesson 6: Live Migration copies memory in rounds, pauses the VM briefly, then it runs on host 2 while the user stays connected.
const nodes: MapNode[] = [
  { id: "host1", glyph: "host", label: "HV-HOST01", detail: "runs the VM", wide: { x: 120, y: 95 }, narrow: { x: 80, y: 70 } },
  { id: "host2", glyph: "host", label: "HV-HOST02", detail: "destination", wide: { x: 580, y: 95 }, narrow: { x: 260, y: 70 } },
  { id: "switch", glyph: "switch", label: "Production switch", wide: { x: 350, y: 270 }, narrow: { x: 170, y: 310 } },
  { id: "user", glyph: "laptop", label: "User", detail: "using the VM", wide: { x: 350, y: 340 }, narrow: { x: 170, y: 415 } },
];

const links: MapLink[] = [
  { from: "host1", to: "host2", kind: "fiber", label: "migration link" },
  { from: "host1", to: "switch" },
  { from: "host2", to: "switch" },
  { from: "switch", to: "user" },
];

const zones: MapZone[] = [
  { label: "Hyper-V hosts", tone: "closet", wide: { x: 14, y: 30, w: 672, h: 150 }, narrow: { x: 8, y: 8, w: 324, h: 160 } },
  { label: "Office network", tone: "lan", wide: { x: 200, y: 220, w: 300, h: 170 }, narrow: { x: 8, y: 245, w: 324, h: 215 } },
];

const mem = (n: number, at: number, text: string, label: string, count: number): MapFlow => ({ path: ["host1", "host2"], at, speed: 170, count, gap: 0.35, text, color: COLORS.amber, label });

const flows: MapFlow[] = [
  { path: ["user", "switch", "host1"], roundTrip: true, at: 0, speed: 190, count: 3, gap: 1.6, quiet: true, color: COLORS.green, label: "User traffic to the VM" },
  mem(1, 0.4, "1", "Memory pages copied in rounds", 5),
  mem(2, 3.2, "2", "Memory pages copied in rounds", 3),
  mem(3, 5.6, "3", "Memory pages copied in rounds", 1),
  { path: ["host1", "host2"], at: 7.6, speed: 170, text: "end", color: COLORS.red, label: "Last changes while the VM is paused" },
  { path: ["user", "switch", "host2"], roundTrip: true, at: 10.4, speed: 190, count: 3, gap: 1.4, quiet: true, color: COLORS.green, label: "User traffic to the VM" },
];

const tags: MapTag[] = [
  { node: "host1", text: "VM running", color: COLORS.green, place: "below", from: 0, to: 7.8 },
  { node: "host1", text: "VM paused: a moment", color: COLORS.red, place: "below", from: 7.8, to: 9.2 },
  { node: "host1", text: "VM gone", color: "#a1a1aa", place: "below", from: 9.2, to: 15.4 },
  { node: "host2", text: "Copy in progress", color: COLORS.amber, place: "below", from: 0.6, to: 7.8 },
  { node: "host2", text: "VM running", color: COLORS.green, place: "below", from: 9.2, to: 15.4 },
];

export function LiveMigrationRounds() {
  return (
    <NetworkMap
      title="Live Migration: no downtime for users"
      description="A virtual machine runs on one Hyper-V host while a user stays connected through the production switch. Its memory is copied to a second host over a separate migration network in rounds, with each round smaller than the last. The VM is paused for a very short moment to send the final changes, then runs on the second host while the user's traffic carries on to its new home."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={15.6}
      size={{ wide: [700, 420], narrow: [340, 470] }}
    />
  );
}
