"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Objects flow from on-premises Active Directory through Microsoft Entra Connect to Entra ID on each sync cycle.
// Password hash sync is a separate stream: it sends a hash of the password hash, never the password.
const nodes: MapNode[] = [
  { id: "dc", glyph: "server", label: "Domain controller", detail: "Active Directory", wide: { x: 100, y: 180 }, narrow: { x: 170, y: 65 } },
  { id: "sync", glyph: "controller", label: "Sync engine", detail: "users, groups", wide: { x: 375, y: 100 }, narrow: { x: 100, y: 205 } },
  { id: "phs", glyph: "controller", label: "Password hash sync", wide: { x: 375, y: 270 }, narrow: { x: 240, y: 205 } },
  { id: "entra", glyph: "cloud", label: "Microsoft Entra ID", detail: "cloud directory", wide: { x: 650, y: 180 }, narrow: { x: 170, y: 390 } },
];

const links: MapLink[] = [
  { from: "dc", to: "sync" },
  { from: "dc", to: "phs" },
  { from: "sync", to: "entra", kind: "fiber" },
  { from: "phs", to: "entra", kind: "fiber" },
];

const zones: MapZone[] = [
  { label: "On-premises", tone: "lan", wide: { x: 12, y: 8, w: 180, h: 340 }, narrow: { x: 8, y: 6, w: 324, h: 100 } },
  { label: "Entra Connect server", tone: "wan", wide: { x: 262, y: 8, w: 226, h: 340 }, narrow: { x: 8, y: 124, w: 324, h: 150 } },
  { label: "Microsoft cloud", tone: "internet", wide: { x: 548, y: 8, w: 190, h: 340 }, narrow: { x: 8, y: 300, w: 324, h: 150 } },
];

const flows: MapFlow[] = [
  { path: ["dc", "sync", "entra"], at: 0.5, color: COLORS.blue, label: "Users and groups (delta sync)", count: 2, gap: 0.6, speed: 120 },
  { path: ["dc", "phs", "entra"], at: 5, color: COLORS.violet, label: "Password hash sync (separate stream)", speed: 120, text: "#" },
  { path: ["dc", "sync", "entra"], at: 9.5, color: COLORS.blue, count: 2, gap: 0.6, speed: 120 },
];

const tags: MapTag[] = [
  { node: "sync", text: "Next cycle: 30 min", place: "above", color: COLORS.amber, from: 0, to: 14 },
  { node: "entra", text: "Objects updated", place: "below", color: COLORS.green, from: 3.5, to: 7 },
  { node: "phs", text: "Hash of a hash, not the password", place: "below", color: COLORS.violet, from: 5, to: 14 },
];

export function EntraConnectSyncCycle() {
  return (
    <NetworkMap
      title="A sync cycle from Active Directory to Entra ID"
      description="User and group objects flow from the on-premises domain controller through the Entra Connect sync engine to Microsoft Entra ID on each sync cycle, about every 30 minutes by default. Password hash sync is a separate stream that sends a hash of the password hash, never the password itself."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={14.5}
      size={{ wide: [750, 360], narrow: [340, 510] }}
    />
  );
}
