"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Events leave four sources, reach one collector, are parsed into fields and land in a hot SIEM tier; older data ages into a cold tier.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "Laptop", wide: { x: 90, y: 60 }, narrow: { x: 62, y: 50 } },
  { id: "dc", glyph: "server", label: "Domain controller", wide: { x: 90, y: 140 }, narrow: { x: 62, y: 135 } },
  { id: "fw", glyph: "firewall", label: "Firewall", wide: { x: 90, y: 220 }, narrow: { x: 62, y: 220 } },
  { id: "cloud", glyph: "cloud", label: "Cloud tenant", wide: { x: 90, y: 300 }, narrow: { x: 62, y: 305 } },
  { id: "collector", glyph: "server", label: "Collector", detail: "192.0.2.50", mono: true, wide: { x: 300, y: 70 }, narrow: { x: 235, y: 90 } },
  { id: "hot", glyph: "server", label: "Hot tier", wide: { x: 590, y: 90 }, narrow: { x: 235, y: 400 } },
  { id: "cold", glyph: "server", label: "Cold tier", wide: { x: 590, y: 280 }, narrow: { x: 235, y: 500 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "collector" },
  { from: "dc", to: "collector" },
  { from: "fw", to: "collector" },
  { from: "cloud", to: "collector", kind: "wan" },
  { from: "collector", to: "hot" },
  { from: "hot", to: "cold" },
];

const zones: MapZone[] = [
  { label: "Log sources", tone: "lan", wide: { x: 14, y: 14, w: 152, h: 346 }, narrow: { x: 8, y: 8, w: 118, h: 346 } },
  { label: "Collection and parsing", tone: "closet", wide: { x: 210, y: 14, w: 210, h: 346 }, narrow: { x: 150, y: 8, w: 182, h: 280 } },
  { label: "SIEM storage", tone: "internet", wide: { x: 470, y: 14, w: 216, h: 346 }, narrow: { x: 150, y: 330, w: 182, h: 224 } },
];

const raw = { color: COLORS.amber, label: "Raw events from each source" };
const parsed = { color: COLORS.green, label: "Parsed events (fields)" };
const aged = { color: COLORS.violet, label: "Older data moved to cold storage" };

const flows: MapFlow[] = [
  { path: ["laptop", "collector"], at: 0, speed: 180, count: 2, gap: 1.2, ...raw },
  { path: ["dc", "collector"], at: 0.3, speed: 180, count: 2, gap: 1.2, ...raw },
  { path: ["fw", "collector"], at: 0.6, speed: 180, count: 2, gap: 1.2, ...raw },
  { path: ["cloud", "collector"], at: 0.9, speed: 180, count: 2, gap: 1.2, ...raw },
  { path: ["collector", "hot"], at: 5, speed: 180, count: 3, gap: 0.5, ...parsed },
  { path: ["hot", "cold"], at: 9.5, speed: 150, count: 2, gap: 0.6, ...aged },
];

const tags: MapTag[] = [
  { node: "collector", text: "Parsed into fields", color: COLORS.green, place: "below", from: 3.5, to: 14, only: "narrow" },
  { node: "hot", text: "Recent, fast search", color: COLORS.green, place: "below", from: 7, to: 14, narrowShift: { x: 0, y: 0 } },
  { node: "cold", text: "Older, cheaper", color: COLORS.violet, place: "below", from: 12, to: 14, narrowShift: { x: 0, y: 0 } },
];

const tables: MapTable[] = [
  {
    node: "collector",
    title: "Parsed fields",
    place: "below",
    width: 152,
    shift: { x: 50, y: 0 },
    only: "wide",
    rows: [
      { text: "event.action: logon", from: 3.2 },
      { text: "user.name: j.smith", from: 3.8 },
      { text: "source.ip: 192.0.2.8", from: 4.4 },
      { text: "@timestamp: UTC", from: 5 },
    ],
  },
];

export function LogCollectionPipeline() {
  return (
    <NetworkMap
      title="From event to searchable record: the log pipeline"
      description="Events leave a laptop, a domain controller, a firewall and a cloud tenant and travel to one collector. The collector parses each raw event into named fields such as user, source address and a UTC timestamp. The parsed events land in the SIEM's hot tier for fast search, and older data later moves to a cheaper cold tier."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={14}
      size={{ wide: [700, 374], narrow: [340, 566] }}
    />
  );
}
