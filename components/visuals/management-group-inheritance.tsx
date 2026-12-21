"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Cloud module 58, lesson 2: policy assigned once at a management group flows down to every group and new subscription below it.
const nodes: MapNode[] = [
  { id: "org", glyph: "cloud", label: "Contoso", detail: "top group", wide: { x: 370, y: 50 }, narrow: { x: 170, y: 50 } },
  { id: "platform", glyph: "cloud", label: "Platform", wide: { x: 150, y: 160 }, narrow: { x: 70, y: 160 } },
  { id: "lz", glyph: "cloud", label: "Landing zones", wide: { x: 530, y: 160 }, narrow: { x: 250, y: 160 } },
  { id: "corp", glyph: "cloud", label: "Corp", wide: { x: 420, y: 265 }, narrow: { x: 150, y: 275 } },
  { id: "online", glyph: "cloud", label: "Online", wide: { x: 650, y: 265 }, narrow: { x: 280, y: 275 } },
  { id: "sub", glyph: "server", label: "New subscription", detail: "sub-app-01", wide: { x: 420, y: 355 }, narrow: { x: 150, y: 385 } },
];

const links: MapLink[] = [
  { from: "org", to: "platform" },
  { from: "org", to: "lz" },
  { from: "lz", to: "corp" },
  { from: "lz", to: "online" },
  { from: "corp", to: "sub" },
];

const zones: MapZone[] = [
  { label: "Tenant management group tree", tone: "lan", wide: { x: 14, y: 8, w: 712, h: 404 }, narrow: { x: 8, y: 8, w: 324, h: 458 } },
];

const flows: MapFlow[] = [
  { path: ["org", "platform"], color: COLORS.blue, label: "Policy and access assigned once at the top", at: 0.5, speed: 110, text: "P" },
  { path: ["org", "lz", "corp", "sub"], color: COLORS.blue, label: "Policy and access assigned once at the top", at: 0.5, speed: 110, text: "P" },
  { path: ["lz", "online"], color: COLORS.blue, label: "Policy and access assigned once at the top", at: 2.2, speed: 110, text: "P", quiet: true },
  { path: ["sub", "corp"], color: COLORS.green, label: "New subscription moved into Corp", at: 8, speed: 110, text: "+" },
  { path: ["org", "lz", "corp", "sub"], color: COLORS.blue, label: "Policy and access assigned once at the top", at: 10, speed: 110, text: "P" },
];

const tags: MapTag[] = [
  { node: "org", text: "Policy: allowed regions", place: "right", color: COLORS.blue, from: 0, to: 14, narrowShift: { x: -45, y: -34 } },
  { node: "sub", text: "inherits policy", place: "right", color: COLORS.blue, from: 4, to: 8 },
  { node: "sub", text: "inherits policy", place: "right", color: COLORS.green, from: 12.5, to: 16 },
];

export function ManagementGroupInheritance() {
  return (
    <NetworkMap
      title="Policy set once flows down the management group tree"
      description="A management group tree with a top group, Platform and Landing zones, and Corp and Online below Landing zones. A policy assigned at the top group travels down through each child group to the subscription in Corp. A new subscription is then moved into Corp and picks up the same policy without anyone assigning it again."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={16}
      size={{ wide: [740, 420], narrow: [340, 480] }}
    />
  );
}
