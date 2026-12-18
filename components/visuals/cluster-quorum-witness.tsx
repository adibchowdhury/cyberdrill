"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows module 42, lessons 1 and 2: the heartbeat link fails, the cloud witness casts the deciding vote, and the role moves.
const nodes: MapNode[] = [
  { id: "n1", glyph: "server", label: "Node 1", detail: "runs the role", wide: { x: 110, y: 235 }, narrow: { x: 85, y: 170 } },
  { id: "n2", glyph: "server", label: "Node 2", detail: "standby", wide: { x: 420, y: 235 }, narrow: { x: 255, y: 170 } },
  { id: "witness", glyph: "cloud", label: "Cloud witness", detail: "1 vote", wide: { x: 265, y: 75 }, narrow: { x: 170, y: 55 } },
  { id: "clients", glyph: "laptop", label: "Clients", detail: "FS01 name", wide: { x: 640, y: 235 }, narrow: { x: 170, y: 400 } },
];

const links: MapLink[] = [
  { from: "n1", to: "n2", label: "heartbeat" },
  { from: "n1", to: "witness" },
  { from: "n2", to: "witness" },
  { from: "n2", to: "clients" },
];

const zones: MapZone[] = [
  { label: "Cluster: 3 votes, 2 needed", tone: "lan", wide: { x: 14, y: 14, w: 520, h: 392 }, narrow: { x: 8, y: 8, w: 324, h: 300 } },
  { label: "Users", tone: "lan2", wide: { x: 560, y: 150, w: 170, h: 170 }, narrow: { x: 8, y: 330, w: 324, h: 130 } },
];

const flows: MapFlow[] = [
  { path: ["n1", "n2"], roundTrip: true, color: COLORS.green, label: "Heartbeat", at: 0, speed: 120, quiet: true, count: 2, gap: 1.4 },
  { path: ["n1", "n2"], drop: true, color: COLORS.red, label: "Heartbeat cut", at: 5, speed: 120 },
  { path: ["n1", "witness"], color: COLORS.amber, label: "Vote request", at: 7, speed: 110, text: "?" },
  { path: ["n2", "witness"], color: COLORS.amber, label: "Vote request", at: 7, speed: 110, text: "?" },
  { path: ["witness", "n2"], color: COLORS.violet, label: "Witness votes for node 2", at: 9.5, speed: 110, text: "1" },
  { path: ["witness", "n1"], color: COLORS.red, label: "Vote refused", at: 9.5, speed: 110, drop: true },
  { path: ["n2", "clients"], roundTrip: true, color: COLORS.blue, label: "Role now on node 2", at: 13, speed: 120, count: 2, gap: 1.8, text: "FS" },
];

const tags: MapTag[] = [
  { node: "n1", text: "1 vote: no majority", place: "below", color: COLORS.red, from: 11, to: 19 },
  { node: "n2", text: "2 votes: quorum", place: "below", color: COLORS.green, from: 11, to: 19 },
  { node: "n1", text: "role stops", place: "above", color: COLORS.red, from: 12, to: 19 },
  { node: "n2", text: "role starts", place: "above", color: COLORS.green, from: 12.5, to: 19 },
];

export function ClusterQuorumWitness() {
  return (
    <NetworkMap
      title="Quorum: a witness breaks the tie"
      description="A two-node cluster with a cloud witness has three votes. The heartbeat cable between the nodes is cut, shown by a red cross. Both nodes ask the witness for its vote; it votes for node 2, which now has two of three votes and keeps quorum. Node 1 has one vote and stops. The clustered role starts on node 2 and clients reconnect."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={20}
      size={{ wide: [740, 420], narrow: [340, 480] }}
    />
  );
}
