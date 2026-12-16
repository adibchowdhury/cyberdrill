"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Resource groups in a subscription: a test group can be deleted, a locked production group refuses,
// and tags let the cost report group spending by owner.
const nodes: MapNode[] = [
  { id: "admin", glyph: "laptop", label: "Admin", detail: "has permission", wide: { x: 80, y: 180 }, narrow: { x: 170, y: 50 } },
  { id: "dev", glyph: "server", label: "rg-shop-dev", detail: "test group", mono: true, wide: { x: 330, y: 90 }, narrow: { x: 85, y: 200 } },
  { id: "prod", glyph: "server", label: "rg-shop-prod", detail: "live group", mono: true, wide: { x: 330, y: 270 }, narrow: { x: 255, y: 200 } },
  { id: "cost", glyph: "controller", label: "Cost report", detail: "grouped by tag", wide: { x: 620, y: 180 }, narrow: { x: 170, y: 410 } },
];

const links: MapLink[] = [
  { from: "admin", to: "dev" },
  { from: "admin", to: "prod" },
  { from: "dev", to: "cost" },
  { from: "prod", to: "cost" },
];

const zones: MapZone[] = [
  { label: "Your team", tone: "lan", wide: { x: 14, y: 120, w: 132, h: 120 }, narrow: { x: 8, y: 8, w: 324, h: 90 } },
  { label: "Subscription", tone: "wan", wide: { x: 190, y: 14, w: 290, h: 332 }, narrow: { x: 8, y: 110, w: 324, h: 190 } },
  { label: "Billing", tone: "internet", wide: { x: 520, y: 100, w: 206, h: 160 }, narrow: { x: 8, y: 320, w: 324, h: 160 } },
];

const flows: MapFlow[] = [
  { path: ["admin", "dev"], color: COLORS.green, label: "Delete a test group: allowed", at: 0, quiet: true },
  { path: ["admin", "prod"], drop: true, color: COLORS.red, label: "Delete a locked group: refused", at: 3.5 },
  { path: ["dev", "cost"], color: COLORS.amber, label: "Usage tagged with an owner", at: 7 },
  { path: ["prod", "cost"], color: COLORS.amber, label: "Usage tagged with an owner", at: 7.6 },
];

const tags: MapTag[] = [
  { node: "dev", text: "env=dev", place: "above", color: COLORS.blue, from: 0, to: 12, mono: true },
  { node: "prod", text: "CanNotDelete lock", place: "below", color: COLORS.red, from: 3, to: 12, narrowShift: { x: 0, y: 0 } },
  { node: "cost", text: "owner=shop-team", place: "below", color: COLORS.amber, from: 8, to: 12, mono: true },
];

export function LocksAndTags() {
  return (
    <NetworkMap
      title="A lock and tags in one subscription"
      description="An administrator who has permission deletes the test resource group, which is allowed. The same delete aimed at the production group is refused because the group has a CanNotDelete lock. Both groups carry tags, which let the cost report group their spending by owner."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 360], narrow: [340, 500] }}
    />
  );
}
