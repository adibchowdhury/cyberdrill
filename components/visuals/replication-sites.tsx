"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Active Directory replication: a change on one DC reaches its site partner within seconds, then crosses the WAN through the bridgehead DCs on the site-link schedule.
const nodes: MapNode[] = [
  { id: "dc1", glyph: "server", label: "HQ-DC1", detail: "change made here", wide: { x: 90, y: 115 }, narrow: { x: 80, y: 85 } },
  { id: "dc2", glyph: "server", label: "HQ-DC2", detail: "bridgehead", wide: { x: 250, y: 215 }, narrow: { x: 250, y: 150 } },
  { id: "dc3", glyph: "server", label: "BR-DC1", detail: "bridgehead", wide: { x: 450, y: 215 }, narrow: { x: 250, y: 325 } },
  { id: "dc4", glyph: "server", label: "BR-DC2", detail: "second branch DC", wide: { x: 610, y: 115 }, narrow: { x: 90, y: 355 } },
];

const links: MapLink[] = [
  { from: "dc1", to: "dc2" },
  { from: "dc2", to: "dc3", kind: "wan", label: "site link" },
  { from: "dc3", to: "dc4" },
];

const zones: MapZone[] = [
  { label: "HQ site", tone: "lan", wide: { x: 14, y: 30, w: 322, h: 285 }, narrow: { x: 8, y: 8, w: 324, h: 218 } },
  { label: "Branch site", tone: "lan2", wide: { x: 364, y: 30, w: 322, h: 285 }, narrow: { x: 8, y: 238, w: 324, h: 214 } },
];

const flows: MapFlow[] = [
  { path: ["dc1", "dc2"], at: 1.8, speed: 120, color: COLORS.green, label: "Inside a site: partner is told within seconds" },
  { path: ["dc2", "dc3"], at: 5.8, speed: 70, color: COLORS.amber, label: "Between sites: only when the schedule opens" },
  { path: ["dc3", "dc4"], at: 10.6, speed: 120, color: COLORS.green },
];

const tags: MapTag[] = [
  { node: "dc1", text: "Password reset", color: COLORS.green, from: 0, to: 2.6, place: "above" },
  { node: "dc2", text: "~15 s notify", color: COLORS.green, from: 3, to: 5.6, place: "above", narrowShift: { x: -70, y: 0 } },
  { node: "dc3", text: "Schedule opens", color: COLORS.amber, from: 9.4, to: 11.8, place: "below", narrowShift: { x: -30, y: 0 } },
];

const tables: MapTable[] = [
  { node: "dc4", title: "Directory copy", place: "below", width: 150, rows: [{ text: "Password reset arrived", from: 12.4 }] },
];

export function ReplicationSites() {
  return (
    <NetworkMap
      title="Replication inside and between sites"
      description="A change is made on one domain controller at the HQ site. Its partner in the same site is notified within seconds. The change then crosses the slow WAN link between the two bridgehead domain controllers only when the site link schedule allows it, and finally reaches the second domain controller at the branch site."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={15.5}
      size={{ wide: [700, 340], narrow: [340, 460] }}
    />
  );
}
