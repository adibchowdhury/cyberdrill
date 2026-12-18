"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows module 13: effective access. Allow entries from every group add together; a matching Deny wins.
const nodes: MapNode[] = [
  { id: "ana", glyph: "laptop", label: "ana", detail: "contractor", wide: { x: 110, y: 180 }, narrow: { x: 170, y: 65 } },
  { id: "reader", glyph: "host", label: "Finance-Read", detail: "Allow Read", wide: { x: 370, y: 75 }, narrow: { x: 60, y: 225 } },
  { id: "editor", glyph: "host", label: "Finance-Edit", detail: "Allow Modify", wide: { x: 370, y: 180 }, narrow: { x: 170, y: 225 } },
  { id: "temps", glyph: "host", label: "Contractors", detail: "Deny Write", wide: { x: 370, y: 285 }, narrow: { x: 280, y: 225 } },
  { id: "folder", glyph: "server", label: "D:\\Finance", detail: "NTFS folder", wide: { x: 630, y: 180 }, narrow: { x: 170, y: 410 } },
];

const links: MapLink[] = [
  { from: "ana", to: "reader" },
  { from: "ana", to: "editor" },
  { from: "ana", to: "temps" },
  { from: "reader", to: "folder" },
  { from: "editor", to: "folder" },
  { from: "temps", to: "folder" },
];

const zones: MapZone[] = [
  { label: "Signed-in user", tone: "lan", wide: { x: 14, y: 14, w: 210, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 120 } },
  { label: "Groups in the access token", tone: "wan", wide: { x: 270, y: 14, w: 200, h: 332 }, narrow: { x: 8, y: 150, w: 324, h: 140 } },
  { label: "Folder ACL", tone: "lan2", wide: { x: 516, y: 14, w: 210, h: 332 }, narrow: { x: 8, y: 330, w: 324, h: 170 } },
];

const flows: MapFlow[] = [
  { path: ["ana", "reader", "folder"], color: COLORS.green, label: "Allow entries add up", at: 0, speed: 150 },
  { path: ["ana", "editor", "folder"], color: COLORS.green, label: "Allow entries add up", at: 2.5, speed: 150 },
  { path: ["ana", "temps", "folder"], color: COLORS.red, label: "A matching Deny wins", at: 6.5, speed: 150, drop: true },
];

const tags: MapTag[] = [
  { node: "folder", text: "Read + Modify allowed", place: "below", color: COLORS.green, from: 4.5, to: 11 },
  { node: "folder", text: "Write denied", place: "below", color: COLORS.red, from: 9.5, to: 15, shift: { x: 0, y: 18 }, narrowShift: { x: 0, y: 18 } },
];

export function EffectiveAccess() {
  return (
    <NetworkMap
      title="Effective access: Allows add up, a Deny wins"
      description="A user signs in and the access token lists every group they belong to. Finance-Read allows Read and Finance-Edit allows Modify, so those Allow entries add together and the folder opens. The Contractors group has a Deny Write entry, and because the user is also a member of it, Write is refused even though another group allows it."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={16}
      size={{ wide: [740, 360], narrow: [340, 520] }}
    />
  );
}
