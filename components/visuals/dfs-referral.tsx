"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// DFS Namespaces and Replication: the client asks the namespace server where \\corp\files lives, gets a referral list, goes to the target in its own site, and DFS Replication keeps the two targets in sync.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "Laptop", detail: "opens \\\\corp\\files", mono: true, wide: { x: 80, y: 175 }, narrow: { x: 70, y: 60 } },
  { id: "switch", glyph: "switch", label: "Switch", wide: { x: 245, y: 175 }, narrow: { x: 70, y: 225 } },
  { id: "ns", glyph: "server", label: "Namespace server", detail: "DFS root", wide: { x: 420, y: 95 }, narrow: { x: 250, y: 85 } },
  { id: "fs1", glyph: "server", label: "HQ-FS01", detail: "folder target", wide: { x: 420, y: 255 }, narrow: { x: 250, y: 265 } },
  { id: "fs2", glyph: "server", label: "BR-FS01", detail: "folder target", wide: { x: 605, y: 255 }, narrow: { x: 250, y: 400 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "switch" },
  { from: "switch", to: "ns" },
  { from: "switch", to: "fs1" },
  { from: "fs1", to: "fs2", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "HQ site", tone: "lan", wide: { x: 14, y: 30, w: 492, h: 285 }, narrow: { x: 8, y: 8, w: 324, h: 332 } },
  { label: "Branch site", tone: "lan2", wide: { x: 530, y: 30, w: 156, h: 285 }, narrow: { x: 8, y: 352, w: 324, h: 100 } },
];

const flows: MapFlow[] = [
  { path: ["laptop", "switch", "ns"], at: 0, speed: 170, color: COLORS.amber, label: "Client asks where the folder is" },
  { path: ["ns", "switch", "laptop"], at: 2.8, speed: 170, color: COLORS.violet, label: "Referral: targets, own site first" },
  { path: ["laptop", "switch", "fs1"], at: 6.4, speed: 170, color: COLORS.green, label: "Files from the nearest target", roundTrip: true },
  { path: ["fs1", "fs2"], at: 10.6, speed: 90, color: COLORS.blue, label: "DFS Replication syncs the targets", roundTrip: true },
];

const tags: MapTag[] = [
  { node: "ns", text: "Referral list", color: COLORS.violet, from: 2, to: 4.4, place: "above" },
  { node: "fs1", text: "Same site: first choice", color: COLORS.green, from: 8.6, to: 10.4, place: "below", narrowShift: { x: -80, y: 0 } },
  { node: "fs2", text: "Other site: backup", color: COLORS.blue, from: 4.6, to: 6.2, place: "below", narrowShift: { x: -90, y: -50 } },
];

const tables: MapTable[] = [
  {
    node: "laptop",
    title: "Referral cache",
    place: "below",
    width: 150,
    narrowShift: { x: 55, y: 0 },
    rows: [{ text: "1. HQ-FS01  2. BR-FS01", from: 5 }],
  },
];

export function DfsReferral() {
  return (
    <NetworkMap
      title="DFS: one path, nearest server"
      description="A laptop opens the DFS path to a namespace and the namespace server returns a referral listing two folder targets, the one in the laptop's own site first. The laptop reads and writes files on that nearby target, while DFS Replication copies changes between the headquarters target and the branch target over the WAN."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={14.5}
      size={{ wide: [700, 340], narrow: [340, 460] }}
    />
  );
}
