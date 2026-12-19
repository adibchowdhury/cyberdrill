"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows module 71, lesson 2: Entra Connect Sync copies objects on a schedule and password hashes in a separate stream.
const nodes: MapNode[] = [
  { id: "dc", glyph: "server", label: "Domain controller", detail: "on-premises AD", wide: { x: 100, y: 120 }, narrow: { x: 170, y: 50 } },
  { id: "sync", glyph: "server", label: "Entra Connect Sync", detail: "sync server", wide: { x: 100, y: 310 }, narrow: { x: 170, y: 170 } },
  { id: "fw", glyph: "firewall", label: "Firewall", detail: "outbound 443", wide: { x: 340, y: 310 }, narrow: { x: 170, y: 270 } },
  { id: "entra", glyph: "cloud", label: "Entra ID tenant", detail: "cloud directory", wide: { x: 580, y: 215 }, narrow: { x: 170, y: 410 } },
];

const links: MapLink[] = [
  { from: "dc", to: "sync" },
  { from: "sync", to: "fw" },
  { from: "fw", to: "entra", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "On-premises", tone: "lan", wide: { x: 14, y: 40, w: 420, h: 340 }, narrow: { x: 8, y: 8, w: 324, h: 300 } },
  { label: "Microsoft cloud", tone: "internet", wide: { x: 470, y: 120, w: 256, h: 200 }, narrow: { x: 8, y: 340, w: 324, h: 120 } },
];

const flows: MapFlow[] = [
  { path: ["dc", "sync"], color: COLORS.blue, label: "Users and groups (about every 30 min)", at: 0, speed: 120, count: 3, gap: 0.5, quiet: true },
  { path: ["sync", "fw", "entra"], color: COLORS.blue, label: "Users and groups (about every 30 min)", at: 2.5, speed: 120, count: 3, gap: 0.5, text: "obj" },
  { path: ["dc", "sync"], color: COLORS.violet, label: "Password hash (separate stream)", at: 7, speed: 120, quiet: true },
  { path: ["sync", "fw", "entra"], color: COLORS.violet, label: "Password hash (separate stream)", at: 8.5, speed: 120, text: "#" },
];

const tags: MapTag[] = [
  { node: "sync", text: "delta sync", place: "below", color: COLORS.blue, from: 1, to: 6 },
  { node: "sync", text: "hash of a hash", place: "below", color: COLORS.violet, from: 7, to: 13 },
  { node: "entra", text: "accounts match", place: "below", color: COLORS.green, from: 11, to: 14 },
];

export function EntraConnectSyncCycle() {
  return (
    <NetworkMap
      title="Entra Connect Sync cycle"
      description="Users and groups flow from the on-premises domain controller to the Entra Connect Sync server and out through the firewall to the Entra ID tenant on a schedule of about 30 minutes. A separate stream carries the password hashes the same way, so the cloud account can accept the same password."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={15}
      size={{ wide: [740, 420], narrow: [340, 470] }}
    />
  );
}
