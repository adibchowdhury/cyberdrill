"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Replication keeps a copy of the VMs in a second region. When the primary region fails, the replica VMs start
// and Front Door sends users to them.
const nodes: MapNode[] = [
  { id: "users", glyph: "laptop", label: "Users", wide: { x: 375, y: 50 }, narrow: { x: 170, y: 45 } },
  { id: "fd", glyph: "balancer", label: "Front Door", detail: "health probes", wide: { x: 375, y: 150 }, narrow: { x: 170, y: 150 } },
  { id: "pri", glyph: "server", label: "Primary VMs", detail: "region 1", wide: { x: 120, y: 270 }, narrow: { x: 170, y: 270 } },
  { id: "rep", glyph: "server", label: "Replica VMs", detail: "region 2", wide: { x: 630, y: 270 }, narrow: { x: 170, y: 430 } },
];

const links: MapLink[] = [
  { from: "users", to: "fd" },
  { from: "fd", to: "pri", kind: "fiber" },
  { from: "fd", to: "rep", kind: "fiber" },
  { from: "pri", to: "rep", kind: "fiber", label: "replication" },
];

const zones: MapZone[] = [
  { label: "Primary region", tone: "lan", wide: { x: 12, y: 205, w: 230, h: 143 }, narrow: { x: 8, y: 215, w: 324, h: 105 } },
  { label: "Secondary region", tone: "lan2", wide: { x: 508, y: 205, w: 230, h: 143 }, narrow: { x: 8, y: 375, w: 324, h: 105 } },
];

const flows: MapFlow[] = [
  { path: ["pri", "rep"], at: 0.3, color: COLORS.blue, label: "Replication", count: 3, gap: 0.6, quiet: true, speed: 120 },
  { path: ["users", "fd", "pri"], at: 2.5, color: COLORS.green, label: "User requests", roundTrip: true, speed: 120 },
  { path: ["users", "fd", "pri"], at: 6, color: COLORS.red, label: "Blocked: region down", drop: true, speed: 120 },
  { path: ["users", "fd", "rep"], at: 10, color: COLORS.green, roundTrip: true, speed: 120 },
];

const tags: MapTag[] = [
  { node: "pri", text: "Region goes down", place: "below", color: COLORS.red, from: 5, to: 15 },
  { node: "rep", text: "Recovery plan: VMs start", place: "below", color: COLORS.amber, from: 8, to: 15 },
  { node: "fd", text: "Probe fails: switch", place: "right", color: COLORS.amber, from: 8.5, to: 15, narrowShift: { x: 0, y: 0 } },
  { node: "fd", text: "Traffic follows", place: "left", color: COLORS.green, from: 0, to: 5, only: "wide" },
];

export function RegionFailoverFrontDoor() {
  return (
    <NetworkMap
      title="Failing over to a second region"
      description="Replication streams the primary region's VMs to a secondary region. When the primary region goes down, requests through Front Door are blocked, the recovery plan starts the replica VMs, and Front Door shifts users to them."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={15.5}
      size={{ wide: [750, 360], narrow: [340, 500] }}
    />
  );
}
