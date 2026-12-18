"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// An infected laptop calls an outside server about once a minute. The firewall exports a flow record for each call
// to the NetFlow collector, and the collector's timeline shows near-even gaps with a little jitter.
const nodes: MapNode[] = [
  { id: "host", glyph: "laptop", label: "Infected laptop", detail: "10.0.10.57", mono: true, wide: { x: 90, y: 110 }, narrow: { x: 70, y: 62 } },
  { id: "fw", glyph: "firewall", label: "Firewall", detail: "exports flows", wide: { x: 290, y: 110 }, narrow: { x: 250, y: 62 } },
  { id: "c2", glyph: "cloud", label: "Outside server", detail: "203.0.113.50", mono: true, wide: { x: 590, y: 110 }, narrow: { x: 170, y: 178 } },
  { id: "collector", glyph: "server", label: "NetFlow collector", wide: { x: 290, y: 270 }, narrow: { x: 80, y: 290 } },
];

const links: MapLink[] = [
  { from: "host", to: "fw" },
  { from: "fw", to: "c2", kind: "wan" },
  { from: "fw", to: "collector" },
];

const zones: MapZone[] = [
  { label: "Office network", tone: "lan", wide: { x: 14, y: 14, w: 400, h: 150 }, narrow: { x: 8, y: 8, w: 324, h: 112 } },
  { label: "Internet", tone: "internet", wide: { x: 470, y: 14, w: 216, h: 150 }, narrow: { x: 8, y: 130, w: 324, h: 100 } },
  { label: "Monitoring", tone: "lan2", wide: { x: 14, y: 182, w: 672, h: 168 }, narrow: { x: 8, y: 240, w: 324, h: 232 } },
];

const beacon = { color: COLORS.orange, label: "Small call to the same server" };
const record = { color: COLORS.blue, label: "Flow record to the collector" };

const flows: MapFlow[] = [
  { path: ["host", "fw", "c2"], roundTrip: true, at: 0.5, speed: 280, ...beacon },
  { path: ["fw", "collector"], at: 1.4, speed: 280, quiet: true, ...record },
  { path: ["host", "fw", "c2"], roundTrip: true, at: 4.1, speed: 280, ...beacon },
  { path: ["fw", "collector"], at: 5, speed: 280, quiet: true, ...record },
  { path: ["host", "fw", "c2"], roundTrip: true, at: 7.4, speed: 280, ...beacon },
  { path: ["fw", "collector"], at: 8.3, speed: 280, quiet: true, ...record },
  { path: ["host", "fw", "c2"], roundTrip: true, at: 11, speed: 280, ...beacon },
  { path: ["fw", "collector"], at: 11.9, speed: 280, quiet: true, ...record },
];

const rows = [
  { text: "10:00:03  443  412 B", from: 1.6 },
  { text: "10:01:02  443  398 B", from: 5.2 },
  { text: "10:02:04  443  405 B", from: 8.5 },
  { text: "10:03:01  443  409 B", from: 12.1 },
];

const tables: MapTable[] = [
  { node: "collector", title: "Flows to 203.0.113.50", place: "right", width: 220, shift: { x: 20, y: 0 }, only: "wide", rows },
  { node: "collector", title: "Flows to 203.0.113.50", place: "below", width: 220, narrowShift: { x: 70, y: 14 }, only: "narrow", rows },
];

const tags: MapTag[] = [
  { node: "collector", text: "Gaps near 60 s, small jitter", color: COLORS.red, place: "above", from: 12.8, to: 15, shift: { x: 120, y: 2 }, narrowShift: { x: 60, y: 0 }, },
];

export function NetflowBeaconTimeline() {
  return (
    <NetworkMap
      title="Beaconing in flow data"
      description="An infected laptop makes a small connection to the same outside server about once a minute. The firewall sends a flow record for each connection to a NetFlow collector, whose timeline fills with near-even gaps and small size differences. That regular rhythm is the jitter pattern an analyst looks for."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={15}
      size={{ wide: [700, 364], narrow: [340, 480] }}
    />
  );
}
