"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// An eligible role is requested, approved, active on a two-hour countdown, then expires.
const nodes: MapNode[] = [
  { id: "user", glyph: "laptop", label: "Support engineer", wide: { x: 80, y: 270 }, narrow: { x: 170, y: 50 } },
  { id: "pim", glyph: "cloud", label: "Entra PIM", wide: { x: 330, y: 150 }, narrow: { x: 90, y: 190 } },
  { id: "approver", glyph: "phone", label: "Approver", wide: { x: 600, y: 60 }, narrow: { x: 270, y: 190 } },
  { id: "sub", glyph: "server", label: "Azure subscription", detail: "Owner role", wide: { x: 600, y: 260 }, narrow: { x: 170, y: 400 } },
];

const links: MapLink[] = [
  { from: "user", to: "pim" },
  { from: "pim", to: "approver" },
  { from: "pim", to: "sub" },
  { from: "user", to: "sub" },
];

const zones: MapZone[] = [
  { label: "Microsoft Entra", tone: "internet", wide: { x: 220, y: 30, w: 220, h: 200 }, narrow: { x: 8, y: 110, w: 170, h: 170 } },
  { label: "Approver", tone: "lan2", wide: { x: 520, y: 14, w: 200, h: 120 }, narrow: { x: 200, y: 110, w: 132, h: 170 } },
  { label: "Azure", tone: "lan", wide: { x: 500, y: 200, w: 230, h: 140 }, narrow: { x: 8, y: 330, w: 324, h: 170 } },
];

const flows: MapFlow[] = [
  { path: ["user", "pim"], color: COLORS.blue, label: "Activation request with a reason", at: 0 },
  { path: ["pim", "approver"], roundTrip: true, color: COLORS.amber, label: "Approval", at: 2 },
  { path: ["pim", "sub"], color: COLORS.green, label: "Role becomes active", at: 5.5 },
  { path: ["user", "sub"], roundTrip: true, color: COLORS.green, label: "Admin work while active", at: 8, count: 2, gap: 1.6 },
];

const tags: MapTag[] = [
  { node: "user", text: "role: eligible", place: "above", color: COLORS.violet, from: 0, to: 7 },
  { node: "user", text: "active 2:00", place: "above", color: COLORS.green, from: 7, to: 9, narrowShift: { x: 0, y: 0 } },
  { node: "user", text: "active 1:00", place: "above", color: COLORS.green, from: 9, to: 11 },
  { node: "user", text: "active 0:10", place: "above", color: COLORS.amber, from: 11, to: 12.5 },
  { node: "user", text: "expired: eligible again", place: "above", color: COLORS.violet, from: 12.5, to: 16 },
];

export function PimActivation() {
  return (
    <NetworkMap
      title="Just-in-time access with PIM"
      description="An engineer holds a role as eligible, requests activation with a reason, and an approver approves it in Entra PIM. The role becomes active on a two-hour countdown while the engineer works in the Azure subscription, then it expires by itself and the engineer is only eligible again."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={17}
      size={{ wide: [740, 350], narrow: [340, 510] }}
    />
  );
}
