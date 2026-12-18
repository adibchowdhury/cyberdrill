"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// One region, two availability zones: when zone 1 loses power, the load balancer keeps users on zone 2.
const nodes: MapNode[] = [
  { id: "users", glyph: "phone", label: "Users", wide: { x: 70, y: 180 }, narrow: { x: 170, y: 50 } },
  { id: "lb", glyph: "balancer", label: "Load balancer", detail: "zone-redundant", wide: { x: 270, y: 180 }, narrow: { x: 170, y: 160 } },
  { id: "z1", glyph: "server", label: "VM in zone 1", detail: "separate building", wide: { x: 560, y: 90 }, narrow: { x: 85, y: 330 } },
  { id: "z2", glyph: "server", label: "VM in zone 2", detail: "separate building", wide: { x: 560, y: 270 }, narrow: { x: 255, y: 330 } },
];

const links: MapLink[] = [
  { from: "users", to: "lb" },
  { from: "lb", to: "z1" },
  { from: "lb", to: "z2" },
];

const zones: MapZone[] = [
  { label: "Users", tone: "internet", wide: { x: 14, y: 130, w: 120, h: 100 }, narrow: { x: 8, y: 8, w: 324, h: 100 } },
  { label: "One region", tone: "wan", wide: { x: 160, y: 14, w: 566, h: 332 }, narrow: { x: 8, y: 120, w: 324, h: 430 } },
  { label: "Zone 1", tone: "lan", wide: { x: 440, y: 40, w: 270, h: 130 }, narrow: { x: 20, y: 250, w: 140, h: 270 } },
  { label: "Zone 2", tone: "lan2", wide: { x: 440, y: 200, w: 270, h: 130 }, narrow: { x: 180, y: 250, w: 140, h: 270 } },
];

const flows: MapFlow[] = [
  { path: ["users", "lb", "z1"], roundTrip: true, color: COLORS.green, label: "Both zones healthy", at: 0 },
  { path: ["users", "lb", "z2"], roundTrip: true, color: COLORS.green, label: "Both zones healthy", at: 1.6 },
  { path: ["users", "lb", "z1"], drop: true, color: COLORS.red, label: "Zone 1 fails", at: 6 },
  { path: ["users", "lb", "z2"], roundTrip: true, color: COLORS.blue, label: "Traffic continues in zone 2", at: 8, count: 2, gap: 1.4 },
];

const tags: MapTag[] = [
  { node: "z1", text: "power lost", place: "above", color: COLORS.red, from: 6, to: 12 },
  { node: "z2", text: "still serving", place: "below", color: COLORS.green, from: 8, to: 12 },
];

export function ZonesFailover() {
  return (
    <NetworkMap
      title="Availability zones keep a workload running"
      description="Users reach a zone-redundant load balancer in one region, which sends their requests to a virtual machine in zone 1 or zone 2. When zone 1 loses power and its requests are dropped, the load balancer keeps sending traffic to the virtual machine in zone 2, so the service stays up."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 360], narrow: [340, 560] }}
    />
  );
}
