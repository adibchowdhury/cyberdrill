"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Cloud pricing: estimate first, deploy, resources are metered, the meters become bill lines, and a budget alert warns you.
const nodes: MapNode[] = [
  { id: "admin", glyph: "laptop", label: "You", detail: "calculator and budget", wide: { x: 80, y: 300 }, narrow: { x: 170, y: 490 } },
  { id: "vm", glyph: "server", label: "Virtual machine", detail: "hours of use", wide: { x: 295, y: 90 }, narrow: { x: 85, y: 70 } },
  { id: "disk", glyph: "server", label: "Storage", detail: "GB per month", wide: { x: 295, y: 200 }, narrow: { x: 255, y: 70 } },
  { id: "meter", glyph: "controller", label: "Usage meters", detail: "one per unit", wide: { x: 500, y: 145 }, narrow: { x: 240, y: 230 } },
  { id: "bill", glyph: "controller", label: "Monthly bill", detail: "by service", wide: { x: 640, y: 300 }, narrow: { x: 240, y: 340 } },
];

const links: MapLink[] = [
  { from: "admin", to: "vm" },
  { from: "vm", to: "meter" },
  { from: "disk", to: "meter" },
  { from: "meter", to: "bill" },
  { from: "bill", to: "admin" },
];

const zones: MapZone[] = [
  { label: "Your resources", tone: "lan", wide: { x: 210, y: 14, w: 180, h: 250 }, narrow: { x: 8, y: 8, w: 324, h: 140 } },
  { label: "Provider billing", tone: "wan", wide: { x: 430, y: 14, w: 296, h: 332 }, narrow: { x: 8, y: 165, w: 324, h: 250 } },
  { label: "Your team", tone: "internet", wide: { x: 14, y: 240, w: 132, h: 106 }, narrow: { x: 8, y: 430, w: 324, h: 120 } },
];

const flows: MapFlow[] = [
  { path: ["admin", "vm"], roundTrip: true, color: COLORS.blue, label: "Estimate, then deploy", at: 0 },
  { path: ["vm", "meter"], color: COLORS.amber, label: "Use is metered", at: 3.5, quiet: true },
  { path: ["disk", "meter"], color: COLORS.amber, label: "Use is metered", at: 4.2, quiet: true },
  { path: ["meter", "bill"], color: COLORS.violet, label: "Meters add up to the bill", at: 7, count: 2, gap: 0.8 },
  { path: ["bill", "admin"], color: COLORS.green, label: "Budget alert before overspend", at: 9.5 },
];

const tags: MapTag[] = [
  { node: "admin", text: "estimate", place: "above", color: COLORS.blue, from: 0, to: 3 },
  { node: "meter", text: "per unit", place: "above", color: COLORS.amber, from: 4.5, to: 12 },
  { node: "admin", text: "budget alert", place: "above", color: COLORS.green, from: 10.5, to: 12, narrowShift: { x: 0, y: 0 } },
];

export function UsageToBill() {
  return (
    <NetworkMap
      title="From estimate to bill"
      description="You estimate a workload with a pricing calculator and deploy it. Each resource is metered by its own unit, such as hours of compute or gigabytes of storage a month. The meters add up to the monthly bill, and a budget alert warns you before spending goes past your limit."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 360], narrow: [340, 560] }}
    />
  );
}
