"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Autoscale in one loop: load rises, the average CPU crosses the scale-out threshold, two instances are added
// behind the load balancer, load settles, and after the cool-down the extra instances are removed.
const nodes: MapNode[] = [
  { id: "users", glyph: "phone", label: "Users", wide: { x: 70, y: 180 }, narrow: { x: 60, y: 62 } },
  { id: "lb", glyph: "switch", label: "Load balancer", wide: { x: 235, y: 180 }, narrow: { x: 250, y: 62 } },
  { id: "v1", glyph: "server", label: "VM 1", wide: { x: 420, y: 70 }, narrow: { x: 90, y: 190 } },
  { id: "v2", glyph: "server", label: "VM 2", wide: { x: 535, y: 70 }, narrow: { x: 250, y: 190 } },
  { id: "v3", glyph: "server", label: "VM 3", wide: { x: 420, y: 290 }, narrow: { x: 90, y: 320 } },
  { id: "v4", glyph: "server", label: "VM 4", wide: { x: 535, y: 290 }, narrow: { x: 250, y: 320 } },
  { id: "mon", glyph: "controller", label: "Autoscale", detail: "Azure Monitor", wide: { x: 670, y: 180 }, narrow: { x: 250, y: 455 } },
];

const links: MapLink[] = [
  { from: "users", to: "lb" },
  { from: "lb", to: "v1" },
  { from: "lb", to: "v2" },
  { from: "lb", to: "v3" },
  { from: "lb", to: "v4" },
  { from: "mon", to: "v2", kind: "fiber" },
  { from: "mon", to: "v4", kind: "fiber" },
];

const zones: MapZone[] = [
  { label: "Scale set", tone: "lan", wide: { x: 362, y: 8, w: 230, h: 344 }, narrow: { x: 8, y: 128, w: 324, h: 270 } },
  { label: "Users", tone: "internet", wide: { x: 12, y: 108, w: 290, h: 144 }, narrow: { x: 8, y: 6, w: 324, h: 112 } },
];

const flows: MapFlow[] = [
  { path: ["users", "lb", "v1"], at: 0, color: COLORS.green, label: "Normal load", count: 2, gap: 1.2, quiet: true },
  { path: ["users", "lb", "v2"], at: 0.6, color: COLORS.green, count: 2, gap: 1.2, quiet: true },
  { path: ["users", "lb", "v1"], at: 3.2, color: COLORS.amber, label: "Load spike", count: 4, gap: 0.5, quiet: true },
  { path: ["users", "lb", "v2"], at: 3.5, color: COLORS.amber, count: 4, gap: 0.5, quiet: true },
  { path: ["mon", "v2"], at: 6, color: COLORS.violet, label: "Scale out, then scale in", speed: 110 },
  { path: ["mon", "v4"], at: 6.3, color: COLORS.violet, speed: 110 },
  { path: ["users", "lb", "v3"], at: 8.4, color: COLORS.green, count: 2, gap: 1, quiet: true },
  { path: ["users", "lb", "v4"], at: 8.9, color: COLORS.green, count: 2, gap: 1, quiet: true },
  { path: ["mon", "v4"], at: 13, color: COLORS.orange, label: "Removed after cool-down", drop: true, speed: 110 },
];

const rows = [
  { text: "CPU avg 35%", from: 0 },
  { text: "CPU avg 82% > 70%", from: 4.8 },
  { text: "Scale out +2", from: 6 },
  { text: "CPU avg 41%", from: 9.5 },
  { text: "CPU avg 22% < 30%", from: 12 },
  { text: "Cool-down over: −2", from: 13 },
];

const tables: MapTable[] = [
  { node: "mon", title: "Autoscale rules", place: "below", width: 150, shift: { x: 0, y: -34 }, only: "wide", rows },
  { node: "mon", title: "Autoscale rules", place: "left", width: 150, shift: { x: -4, y: 0 }, only: "narrow", rows },
];

const tags: MapTag[] = [
  { node: "v3", text: "starting", place: "above", color: COLORS.violet, from: 6.8, to: 8.4 },
  { node: "v4", text: "starting", place: "above", color: COLORS.violet, from: 6.8, to: 8.4 },
  { node: "v3", text: "removed", place: "above", color: COLORS.orange, from: 13.8, to: 15.5 },
  { node: "v4", text: "removed", place: "above", color: COLORS.orange, from: 13.8, to: 15.5 },
];

export function AutoscaleScaleOutIn() {
  return (
    <NetworkMap
      title="Autoscale: scale out, then scale in"
      description="Users send requests through a load balancer to two virtual machines in a scale set. A spike in load pushes the average CPU above the scale-out threshold, so autoscale adds two more instances behind the load balancer and the load spreads out. Later the average CPU falls below the scale-in threshold, and after the cool-down the two extra instances are removed."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={16}
      size={{ wide: [750, 360], narrow: [340, 540] }}
    />
  );
}
