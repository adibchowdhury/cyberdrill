"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Linux module 65, lesson 1: the heartbeat link fails, node2 cannot tell if node1 is dead, so it fences node1 through a power switch before taking over the shared disk.
const nodes: MapNode[] = [
  { id: "node1", glyph: "server", label: "node1", detail: "active", wide: { x: 110, y: 110 }, narrow: { x: 80, y: 80 } },
  { id: "node2", glyph: "server", label: "node2", detail: "standby", wide: { x: 110, y: 320 }, narrow: { x: 80, y: 240 } },
  { id: "pdu", glyph: "outlet", label: "Power switch", detail: "fence device", wide: { x: 390, y: 70 }, narrow: { x: 260, y: 80 } },
  { id: "disk", glyph: "server", label: "Shared disk", detail: "one writer only", wide: { x: 620, y: 215 }, narrow: { x: 260, y: 240 } },
];

const links: MapLink[] = [
  { from: "node1", to: "node2", label: "heartbeat" },
  { from: "node1", to: "pdu" },
  { from: "node2", to: "pdu" },
  { from: "node1", to: "disk" },
  { from: "node2", to: "disk" },
];

const zones: MapZone[] = [
  { label: "Two-node cluster", tone: "lan", wide: { x: 14, y: 14, w: 190, h: 392 }, narrow: { x: 8, y: 8, w: 164, h: 410 } },
  { label: "Fencing and storage", tone: "closet", wide: { x: 290, y: 14, w: 436, h: 392 }, narrow: { x: 190, y: 8, w: 142, h: 410 } },
];

const flows: MapFlow[] = [
  { path: ["node1", "node2"], roundTrip: true, color: COLORS.green, label: "Heartbeat", at: 0, speed: 110, quiet: true, count: 2, gap: 1.8 },
  { path: ["node1", "node2"], drop: true, color: COLORS.red, label: "Heartbeat lost", at: 6.5, speed: 110 },
  { path: ["node2", "pdu"], color: COLORS.amber, label: "Fence request: power off node1", at: 9.5, speed: 140, text: "F" },
  { path: ["pdu", "node1"], drop: true, color: COLORS.amber, label: "Fence request: power off node1", at: 11.5, speed: 140, text: "F" },
  { path: ["node2", "disk"], roundTrip: true, color: COLORS.violet, label: "node2 takes over the disk", at: 15, speed: 150, count: 2, gap: 1.2 },
];

const tags: MapTag[] = [
  { node: "node1", text: "unreachable", place: "left", color: COLORS.red, from: 7.5, to: 11.5 },
  { node: "node1", text: "powered off", place: "left", color: COLORS.red, from: 12.5, to: 24 },
  { node: "node2", text: "wait: dead or just unreachable?", place: "below", color: COLORS.amber, from: 8, to: 12.5 },
  { node: "node2", text: "active: node1 is fenced", place: "below", color: COLORS.green, from: 14, to: 24 },
];

export function ClusterFencing() {
  return (
    <NetworkMap
      title="Fencing before failover"
      description="A two-node cluster loses its heartbeat link, shown by a red cross. The standby node cannot tell whether the active node is dead or only unreachable, so it asks the power switch to turn the other node off. Only after the node is powered off does the standby node take over the shared disk."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={24}
      size={{ wide: [740, 420], narrow: [340, 430] }}
    />
  );
}
