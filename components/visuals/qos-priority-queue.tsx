"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Voice, video and bulk packets reach a congested WAN interface. Voice is
// served first from the priority queue, and bulk traffic is dropped when its
// queue is full.
const nodes: MapNode[] = [
  { id: "phone", glyph: "phone", label: "IP phone", wide: { x: 80, y: 70 }, narrow: { x: 60, y: 160 } },
  { id: "cam", glyph: "laptop", label: "Video call", wide: { x: 80, y: 190 }, narrow: { x: 170, y: 160 } },
  { id: "srv", glyph: "server", label: "Backup server", wide: { x: 80, y: 310 }, narrow: { x: 280, y: 160 } },
  { id: "rtr", glyph: "router", label: "WAN router", wide: { x: 340, y: 190 }, narrow: { x: 170, y: 270 } },
  { id: "wan", glyph: "cloud", label: "WAN", wide: { x: 620, y: 190 }, narrow: { x: 170, y: 52 } },
];

const links: MapLink[] = [
  { from: "phone", to: "rtr" },
  { from: "cam", to: "rtr" },
  { from: "srv", to: "rtr" },
  { from: "rtr", to: "wan", kind: "wan", label: "Congested" },
];

const zones: MapZone[] = [
  { label: "Branch office", tone: "lan", wide: { x: 14, y: 14, w: 440, h: 334 }, narrow: { x: 8, y: 110, w: 324, h: 232 } },
  { label: "Provider WAN", tone: "internet", wide: { x: 530, y: 14, w: 176, h: 334 }, narrow: { x: 8, y: 8, w: 324, h: 80 } },
];

const voice = { color: COLORS.green, label: "Voice (priority queue)" };
const video = { color: COLORS.cyan, label: "Video (guaranteed share)" };
const bulk = { color: COLORS.orange, label: "Bulk backup (dropped first)" };
const lost = { color: COLORS.red, label: "Bulk packet dropped" };

const flows: MapFlow[] = [
  // Quiet link: everything gets through.
  { path: ["phone", "rtr", "wan"], at: 0.2, speed: 190, ...voice },
  { path: ["cam", "rtr", "wan"], at: 0.5, speed: 190, ...video },
  { path: ["srv", "rtr", "wan"], at: 0.8, speed: 190, ...bulk },
  // Congestion: the backup floods the link.
  { path: ["srv", "rtr", "wan"], at: 4, count: 3, gap: 0.5, speed: 190, ...bulk },
  { path: ["srv", "rtr"], at: 4.25, count: 4, gap: 0.5, drop: true, speed: 190, ...lost },
  { path: ["phone", "rtr", "wan"], at: 4.4, count: 4, gap: 1.1, speed: 190, ...voice },
  { path: ["cam", "rtr", "wan"], at: 5, count: 3, gap: 1.4, speed: 190, ...video },
];

const tables: MapTable[] = [
  {
    node: "rtr",
    title: "Queues at the router",
    rows: [
      { text: "1 Voice: sent first", from: 3.6 },
      { text: "2 Video: own share", from: 3.9 },
      { text: "3 Bulk: dropped when full", from: 4.2 },
    ],
    place: "below",
    width: 190,
    only: "wide",
  },
];

const tags: MapTag[] = [
  { node: "rtr", text: "Link idle", place: "above", color: COLORS.green, to: 3.4 },
  { node: "rtr", text: "Link full", place: "above", color: COLORS.red, from: 3.6 },
];

export function QosPriorityQueue() {
  return (
    <NetworkMap
      title="QoS under congestion: voice goes first"
      description="An IP phone, a video call and a backup server send traffic through a branch router to a WAN link. While the link is quiet, everything passes. When the backup floods the link, voice packets are sent first from the priority queue, video keeps its share, and bulk backup packets are dropped."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={11.6}
      size={{ wide: [720, 362], narrow: [340, 358] }}
    />
  );
}
