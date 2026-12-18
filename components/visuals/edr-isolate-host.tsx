"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// An endpoint streams telemetry to the EDR cloud. An analyst isolates the host; ordinary traffic to it is then blocked, but telemetry still flows.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "Laptop", detail: "10.0.10.21", mono: true, wide: { x: 80, y: 200 }, narrow: { x: 60, y: 90 } },
  { id: "switch", glyph: "switch", label: "Switch", wide: { x: 240, y: 200 }, narrow: { x: 170, y: 90 } },
  { id: "server", glyph: "server", label: "File server", detail: "10.0.10.5", mono: true, wide: { x: 240, y: 70 }, narrow: { x: 280, y: 90 } },
  { id: "cloud", glyph: "cloud", label: "EDR cloud", wide: { x: 580, y: 90 }, narrow: { x: 100, y: 340 } },
  { id: "analyst", glyph: "laptop", label: "Analyst", wide: { x: 580, y: 300 }, narrow: { x: 250, y: 340 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "switch" },
  { from: "switch", to: "server" },
  { from: "switch", to: "cloud", kind: "wan", color: "#71717a" },
  { from: "analyst", to: "cloud", kind: "wan", color: "#71717a" },
];

const zones: MapZone[] = [
  { label: "Office network", tone: "lan", wide: { x: 14, y: 14, w: 400, h: 346 }, narrow: { x: 8, y: 8, w: 324, h: 190 } },
  { label: "EDR service", tone: "internet", wide: { x: 470, y: 14, w: 216, h: 346 }, narrow: { x: 8, y: 250, w: 324, h: 170 } },
];

const telemetry = { color: COLORS.blue, label: "Telemetry from the agent" };
const normal = { color: COLORS.amber, label: "Ordinary network traffic" };
const command = { color: COLORS.violet, label: "Analyst clicks Isolate" };

const flows: MapFlow[] = [
  { path: ["laptop", "switch", "cloud"], at: 0, speed: 170, count: 6, gap: 2.4, ...telemetry },
  { path: ["laptop", "switch", "server"], roundTrip: true, at: 1.2, speed: 170, count: 2, gap: 2.4, ...normal },
  { path: ["analyst", "cloud"], at: 6.5, speed: 170, ...command },
  { path: ["cloud", "switch", "laptop"], at: 7.8, speed: 170, ...command },
  { path: ["server", "switch", "laptop"], drop: true, at: 11, speed: 170, count: 2, gap: 1.6, ...normal },
];

const tags: MapTag[] = [
  { node: "laptop", text: "Isolated", color: COLORS.red, place: "below", from: 10, to: 15, shift: { x: 0, y: 18 }, narrowShift: { x: 0, y: 18 } },
  { node: "cloud", text: "Sees every process", color: COLORS.blue, place: "below", only: "narrow", from: 0, to: 15 },
];

const tables: MapTable[] = [
  {
    node: "cloud",
    title: "Console",
    place: "below",
    width: 190,
    only: "wide",
    rows: [
      { text: "winword.exe", from: 1.6 },
      { text: "  → powershell.exe", from: 3 },
      { text: "Host isolated", from: 10 },
    ],
  },
];

export function EdrIsolateHost() {
  return (
    <NetworkMap
      title="EDR telemetry and host isolation"
      description="An agent on a laptop streams telemetry about its processes through the switch to the EDR cloud, while ordinary traffic also flows to a file server. An analyst clicks Isolate in the console, the command reaches the laptop, and from then on traffic from the file server to the laptop is blocked. Telemetry to the EDR cloud keeps flowing so the analyst can still investigate."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={15}
      size={{ wide: [700, 374], narrow: [340, 440] }}
    />
  );
}
