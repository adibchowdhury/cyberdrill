"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A broadcast reaches every device behind its switch, and stops at the router.
const nodes: MapNode[] = [
  { id: "a1", glyph: "host", label: "PC", wide: { x: 70, y: 65 }, narrow: { x: 55, y: 62 } },
  { id: "a2", glyph: "laptop", label: "Laptop", wide: { x: 70, y: 235 }, narrow: { x: 170, y: 62 } },
  { id: "a3", glyph: "printer", label: "Printer", wide: { x: 200, y: 262 }, narrow: { x: 285, y: 62 } },
  { id: "sw1", glyph: "switch", label: "Switch", wide: { x: 200, y: 150 }, narrow: { x: 170, y: 152 } },
  { id: "router", glyph: "router", label: "Router", wide: { x: 360, y: 150 }, narrow: { x: 170, y: 246 } },
  { id: "sw2", glyph: "switch", label: "Switch", wide: { x: 520, y: 150 }, narrow: { x: 170, y: 364 } },
  { id: "b1", glyph: "host", label: "PC", wide: { x: 650, y: 65 }, narrow: { x: 55, y: 454 } },
  { id: "b2", glyph: "laptop", label: "Laptop", wide: { x: 650, y: 235 }, narrow: { x: 170, y: 454 } },
  { id: "b3", glyph: "server", label: "Server", wide: { x: 520, y: 262 }, narrow: { x: 285, y: 454 } },
];

const links: MapLink[] = [
  { from: "a1", to: "sw1" },
  { from: "a2", to: "sw1" },
  { from: "a3", to: "sw1" },
  { from: "sw1", to: "router" },
  { from: "router", to: "sw2" },
  { from: "b1", to: "sw2" },
  { from: "b2", to: "sw2" },
  { from: "b3", to: "sw2" },
];

const zones: MapZone[] = [
  { label: "Broadcast domain 1", tone: "lan", wide: { x: 14, y: 14, w: 282, h: 306 }, narrow: { x: 8, y: 8, w: 324, h: 196 } },
  { label: "Broadcast domain 2", tone: "lan2", wide: { x: 424, y: 14, w: 282, h: 306 }, narrow: { x: 8, y: 312, w: 324, h: 196 } },
];

const one = { color: COLORS.blue, label: "A broadcast in domain 1" };
const two = { color: COLORS.green, label: "A broadcast in domain 2" };

const flows: MapFlow[] = [
  { path: ["a1", "sw1"], at: 0, quiet: true, ...one },
  { path: ["sw1", "a2"], at: 1.2, ...one },
  { path: ["sw1", "a3"], at: 1.2, ...one },
  { path: ["sw1", "router"], at: 1.2, drop: true, ...one },
  { path: ["b2", "sw2"], at: 4.4, quiet: true, ...two },
  { path: ["sw2", "b1"], at: 5.5, ...two },
  { path: ["sw2", "b3"], at: 5.5, ...two },
  { path: ["sw2", "router"], at: 5.5, drop: true, ...two },
];

const tags: MapTag[] = [{ node: "router", text: "Broadcasts stop here", place: "below", color: COLORS.red }];

export function BroadcastDomains() {
  return (
    <NetworkMap
      title="Broadcasts stop at the router"
      description="Two switched networks joined by a router. A broadcast from a PC in the first network reaches every device on its switch but is not forwarded by the router. A broadcast in the second network does the same, so each side is its own broadcast domain."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={8.8}
      size={{ wide: [720, 334], narrow: [340, 516] }}
    />
  );
}
