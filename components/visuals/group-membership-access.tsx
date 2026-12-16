"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows module 12: rights go to groups; a user gets them through group membership, which is read at sign-in.
const nodes: MapNode[] = [
  { id: "jlopez", glyph: "laptop", label: "jlopez", detail: "front desk", wide: { x: 110, y: 95 }, narrow: { x: 80, y: 70 } },
  { id: "gkim", glyph: "laptop", label: "gkim", detail: "IT staff", wide: { x: 110, y: 265 }, narrow: { x: 260, y: 70 } },
  { id: "frontdesk", glyph: "host", label: "FrontDesk", detail: "group", wide: { x: 370, y: 95 }, narrow: { x: 80, y: 225 } },
  { id: "admins", glyph: "host", label: "Administrators", detail: "group", wide: { x: 370, y: 265 }, narrow: { x: 260, y: 225 } },
  { id: "share", glyph: "server", label: "Front desk share", detail: "files", wide: { x: 630, y: 95 }, narrow: { x: 80, y: 410 } },
  { id: "settings", glyph: "controller", label: "Server settings", detail: "system-wide", wide: { x: 630, y: 265 }, narrow: { x: 260, y: 410 } },
];

const links: MapLink[] = [
  { from: "jlopez", to: "frontdesk" },
  { from: "gkim", to: "admins" },
  { from: "jlopez", to: "admins" },
  { from: "frontdesk", to: "share" },
  { from: "admins", to: "settings" },
];

const zones: MapZone[] = [
  { label: "Accounts", tone: "lan", wide: { x: 14, y: 14, w: 210, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 130 } },
  { label: "Groups", tone: "wan", wide: { x: 270, y: 14, w: 200, h: 332 }, narrow: { x: 8, y: 160, w: 324, h: 130 } },
  { label: "Rights", tone: "lan2", wide: { x: 516, y: 14, w: 210, h: 332 }, narrow: { x: 8, y: 330, w: 324, h: 170 } },
];

const flows: MapFlow[] = [
  { path: ["jlopez", "frontdesk"], color: COLORS.blue, label: "Sign-in reads group membership", at: 0, speed: 150, quiet: true },
  { path: ["frontdesk", "share"], color: COLORS.green, label: "The group's rights apply", at: 2.5, speed: 150 },
  { path: ["gkim", "admins"], color: COLORS.blue, label: "Sign-in reads group membership", at: 5.5, speed: 150, quiet: true },
  { path: ["admins", "settings"], color: COLORS.green, label: "The group's rights apply", at: 8, speed: 150 },
  { path: ["jlopez", "admins"], color: COLORS.red, label: "Not a member: access denied", at: 11, speed: 150, drop: true },
];

const tags: MapTag[] = [
  { node: "frontdesk", text: "jlopez is a member", place: "above", color: COLORS.blue, from: 1.5, to: 5 },
  { node: "admins", text: "gkim is a member", place: "above", color: COLORS.blue, from: 6.5, to: 10 },
  { node: "admins", text: "jlopez is not", place: "above", color: COLORS.red, from: 12, to: 16 },
];

export function GroupMembershipAccess() {
  return (
    <NetworkMap
      title="Rights come from groups"
      description="Two users sign in. Windows reads their group membership. Jlopez is in FrontDesk, so the front desk share opens. Gkim is in Administrators, so server settings open. When jlopez tries to use the Administrators group's rights, access is denied because jlopez is not a member."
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
