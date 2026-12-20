"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows module 85, lesson 1: many servers forward events to a collector, which feeds a SIEM.
const nodes: MapNode[] = [
  { id: "s1", glyph: "server", label: "File server", wide: { x: 90, y: 80 }, narrow: { x: 70, y: 60 } },
  { id: "s2", glyph: "server", label: "Web server", wide: { x: 90, y: 200 }, narrow: { x: 170, y: 60 } },
  { id: "s3", glyph: "server", label: "Domain controller", wide: { x: 90, y: 320 }, narrow: { x: 270, y: 60 } },
  { id: "sw", glyph: "switch", label: "Switch", wide: { x: 280, y: 200 }, narrow: { x: 170, y: 160 } },
  { id: "col", glyph: "server", label: "Event collector", detail: "WEF subscription", wide: { x: 460, y: 200 }, narrow: { x: 170, y: 270 } },
  { id: "siem", glyph: "cloud", label: "SIEM", detail: "search and alerts", wide: { x: 650, y: 200 }, narrow: { x: 170, y: 400 } },
];

const links: MapLink[] = [
  { from: "s1", to: "sw" },
  { from: "s2", to: "sw" },
  { from: "s3", to: "sw" },
  { from: "sw", to: "col" },
  { from: "col", to: "siem" },
];

const zones: MapZone[] = [
  { label: "Source servers", tone: "lan", wide: { x: 14, y: 14, w: 330, h: 392 }, narrow: { x: 8, y: 8, w: 324, h: 215 } },
  { label: "Logging tier", tone: "lan2", wide: { x: 380, y: 100, w: 350, h: 200 }, narrow: { x: 8, y: 235, w: 324, h: 250 } },
];

const flows: MapFlow[] = [
  { path: ["s1", "sw", "col"], color: COLORS.blue, label: "Events forwarded", at: 0, speed: 130, count: 2, gap: 0.6, text: "evt" },
  { path: ["s2", "sw", "col"], color: COLORS.blue, label: "Events forwarded", at: 0.4, speed: 130, count: 2, gap: 0.6, text: "evt" },
  { path: ["s3", "sw", "col"], color: COLORS.blue, label: "Events forwarded", at: 0.8, speed: 130, count: 2, gap: 0.6, text: "evt" },
  { path: ["col", "siem"], color: COLORS.green, label: "Collected events to the SIEM", at: 5, speed: 130, count: 4, gap: 0.5, text: "log" },
];

const tags: MapTag[] = [
  { node: "col", text: "one copy of every event", place: "below", color: COLORS.blue, from: 3, to: 12 },
  { node: "siem", text: "alerts", place: "below", color: COLORS.amber, from: 8, to: 12 },
];

export function EventCollectorToSiem() {
  return (
    <NetworkMap
      title="Events to a collector and a SIEM"
      description="A file server, a web server and a domain controller each forward their Windows events through a switch to one event collector. The collector then passes the combined stream to a SIEM, where the events can be searched and used for alerts."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={13}
      size={{ wide: [740, 420], narrow: [340, 505] }}
    />
  );
}
