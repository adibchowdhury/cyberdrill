"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Two cluster nodes lose their heartbeat link. The survivor fences the silent node through a power switch, and only then takes over the shared disk.
const nodes: MapNode[] = [
  { id: "node1", glyph: "server", label: "node1", detail: "10.0.3.11", mono: true, wide: { x: 110, y: 85 }, narrow: { x: 80, y: 65 } },
  { id: "node2", glyph: "server", label: "node2", detail: "10.0.3.12", mono: true, wide: { x: 110, y: 235 }, narrow: { x: 260, y: 65 } },
  { id: "pdu", glyph: "outlet", label: "Power switch", detail: "fence device", wide: { x: 360, y: 235 }, narrow: { x: 260, y: 235 } },
  { id: "disk", glyph: "server", label: "Shared disk", wide: { x: 620, y: 170 }, narrow: { x: 80, y: 395 } },
];

const links: MapLink[] = [
  { from: "node1", to: "node2" },
  { from: "node1", to: "pdu" },
  { from: "pdu", to: "node2" },
  { from: "node1", to: "disk" },
  { from: "node2", to: "disk" },
];

const zones: MapZone[] = [
  { label: "Cluster nodes", tone: "lan", wide: { x: 14, y: 8, w: 200, h: 314 }, narrow: { x: 8, y: 8, w: 324, h: 130 } },
  { label: "Shared storage", tone: "internet", wide: { x: 530, y: 90, w: 210, h: 160 }, narrow: { x: 8, y: 330, w: 150, h: 130 } },
];

const SPEED = 200;
const BEAT = { color: COLORS.green, label: "Heartbeat", speed: SPEED, quiet: true };
const FENCE = { color: COLORS.red, label: "Fence request: power off node2", speed: SPEED };
const DISK = { color: COLORS.blue, label: "Disk writes by the new active node", speed: SPEED, quiet: true };

const flows: MapFlow[] = [];
// The heartbeat works, then the link is cut and replies stop.
flows.push({ path: ["node1", "node2"], at: 0.2, roundTrip: true, ...BEAT });
flows.push({ path: ["node1", "node2"], at: 1.8, roundTrip: true, ...BEAT });
flows.push({ path: ["node1", "node2"], at: 3.4, drop: true, ...BEAT });
flows.push({ path: ["node1", "node2"], at: 4.8, drop: true, ...BEAT });
// node1 does not take over yet: it fences node2 first.
flows.push({ path: ["node1", "pdu"], at: 6.4, ...FENCE });
flows.push({ path: ["pdu", "node2"], at: 8.0, color: COLORS.red, label: "Fence request: power off node2", speed: SPEED });
// Only after fencing succeeds does node1 take over the disk.
flows.push({ path: ["node1", "disk"], at: 10.4, count: 3, gap: 0.5, ...DISK });

const tags: MapTag[] = [
  { node: "node2", text: "Silent", place: "below", color: COLORS.amber, from: 4.6, to: 8.8, shift: { x: 0, y: 0 }, narrowShift: { x: 0, y: 14 } },
  { node: "node2", text: "Powered off", place: "below", color: COLORS.red, from: 8.8, shift: { x: 0, y: 0 }, narrowShift: { x: 0, y: 14 } },
  { node: "node1", text: "Waits for fencing", place: "below", color: COLORS.amber, from: 5.6, to: 10, shift: { x: 0, y: 0 }, narrowShift: { x: 0, y: 14 } },
  { node: "node1", text: "Active", place: "below", color: COLORS.green, from: 10, shift: { x: 0, y: 0 }, narrowShift: { x: 0, y: 14 } },
];

export function ClusterFencing() {
  return (
    <NetworkMap
      title="Fencing before failover: why a cluster powers off a silent node"
      description="Two cluster nodes exchange heartbeats until the link between them is cut. The surviving node asks a power switch to cut power to the silent node, and only after that succeeds does it take over the shared disk, so two nodes never write to it at once."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={15}
      size={{ wide: [760, 330], narrow: [340, 470] }}
    />
  );
}
