"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A shared folder has two gates: share permission, then NTFS permission. A Marketing user passes both, a Sales user is stopped.
const nodes: MapNode[] = [
  { id: "mkt", glyph: "laptop", label: "Marketing user", wide: { x: 80, y: 95 }, narrow: { x: 70, y: 70 } },
  { id: "sales", glyph: "laptop", label: "Sales user", wide: { x: 80, y: 255 }, narrow: { x: 270, y: 70 } },
  { id: "sw", glyph: "switch", label: "Switch", wide: { x: 235, y: 175 }, narrow: { x: 170, y: 165 } },
  { id: "fs", glyph: "server", label: "File server", detail: "HQ-FS01", mono: true, wide: { x: 390, y: 175 }, narrow: { x: 170, y: 275 } },
];

const links: MapLink[] = [
  { from: "mkt", to: "sw" },
  { from: "sales", to: "sw" },
  { from: "sw", to: "fs" },
];

const zones: MapZone[] = [
  { label: "Office network", tone: "lan", wide: { x: 14, y: 30, w: 450, h: 300 }, narrow: { x: 8, y: 14, w: 324, h: 340 } },
];

const flows: MapFlow[] = [
  { path: ["mkt", "sw", "fs"], color: COLORS.green, label: "Member of Marketing: allowed", at: 0.5, roundTrip: true, speed: 200 },
  { path: ["sales", "sw", "fs"], color: COLORS.red, label: "Not a member: access denied", at: 7, drop: true, speed: 200 },
];

const tags: MapTag[] = [
  { node: "fs", text: "Gate 1: share Change", color: COLORS.green, place: "above", from: 2, to: 6.5, shift: { x: 0, y: -6 } },
  { node: "fs", text: "Gate 2: NTFS Modify", color: COLORS.green, place: "below", from: 3, to: 6.5 },
  { node: "fs", text: "Access is denied", color: COLORS.red, place: "below", from: 9.5, to: 14 },
];

const rows = [
  { text: "Share: Change", from: 2 },
  { text: "NTFS: Modify", from: 3 },
  { text: "Marketing gets Modify", from: 4 },
  { text: "Sales gets nothing", from: 9.5 },
];

const tables: MapTable[] = [
  { node: "fs", title: "Both gates must allow", place: "right", width: 200, shift: { x: 40, y: -10 }, only: "wide", rows },
  { node: "fs", title: "Both gates must allow", place: "below", width: 190, narrowShift: { x: 0, y: 30 }, only: "narrow", rows },
];

export function WindowsShareTwoGates() {
  return (
    <NetworkMap
      title="Two gates in front of a shared folder"
      description="A Marketing user connects to a share on the file server HQ-FS01. The request passes the share permission and then the NTFS permission, so the user gets access. A Sales user who is not in the Marketing group connects the same way and is refused at the permissions with Access is denied."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={15}
      size={{ wide: [724, 360], narrow: [340, 520] }}
    />
  );
}
