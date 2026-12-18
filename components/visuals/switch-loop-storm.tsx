"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// One broadcast enters a looped triangle of switches. Each switch floods
// every copy it receives, so the copies circle and multiply until the switch
// CPUs are saturated and normal traffic is crowded out.
const nodes: MapNode[] = [
  { id: "pc", glyph: "laptop", label: "PC", detail: "192.168.10.20", mono: true, wide: { x: 90, y: 80 }, narrow: { x: 60, y: 60 } },
  { id: "sw1", glyph: "switch", label: "Switch A", wide: { x: 290, y: 80 }, narrow: { x: 170, y: 60 } },
  { id: "sw2", glyph: "switch", label: "Switch B", wide: { x: 180, y: 250 }, narrow: { x: 75, y: 270 } },
  { id: "sw3", glyph: "switch", label: "Switch C", wide: { x: 560, y: 250 }, narrow: { x: 265, y: 270 } },
];

const links: MapLink[] = [
  { from: "pc", to: "sw1" },
  { from: "sw1", to: "sw2" },
  { from: "sw1", to: "sw3" },
  { from: "sw2", to: "sw3" },
];

const zones: MapZone[] = [
  { label: "Switched network with a loop", tone: "lan", wide: { x: 14, y: 14, w: 692, h: 322 }, narrow: { x: 8, y: 8, w: 324, h: 372 } },
];

const first = { color: COLORS.orange, label: "One broadcast frame" };
const copy = { color: COLORS.red, label: "Flooded copies circling the loop" };

const flows: MapFlow[] = [
  { path: ["pc", "sw1"], at: 0, ...first },
  { path: ["sw1", "sw2"], at: 1.2, speed: 160, ...copy },
  { path: ["sw1", "sw3"], at: 1.2, speed: 160, ...copy },
  { path: ["sw2", "sw3"], at: 2.8, speed: 160, quiet: true, ...copy },
  { path: ["sw3", "sw2"], at: 2.8, speed: 160, quiet: true, ...copy },
  { path: ["sw3", "sw1"], at: 4.4, speed: 160, quiet: true, count: 3, gap: 0.5, ...copy },
  { path: ["sw2", "sw1"], at: 4.4, speed: 160, quiet: true, count: 3, gap: 0.5, ...copy },
  { path: ["sw1", "sw2"], at: 6.6, speed: 160, quiet: true, count: 4, gap: 0.4, ...copy },
  { path: ["sw1", "sw3"], at: 6.6, speed: 160, quiet: true, count: 4, gap: 0.4, ...copy },
  { path: ["sw2", "sw3"], at: 8.6, speed: 160, quiet: true, count: 4, gap: 0.4, ...copy },
  { path: ["sw3", "sw2"], at: 8.6, speed: 160, quiet: true, count: 4, gap: 0.4, ...copy },
];

const tags: MapTag[] = [
  { node: "sw1", text: "CPU 8%", place: "above", color: COLORS.green, to: 4.4 },
  { node: "sw1", text: "CPU 55%", place: "above", color: COLORS.amber, from: 4.4, to: 8.6 },
  { node: "sw1", text: "CPU 100%", place: "above", color: COLORS.red, from: 8.6 },
  { node: "sw3", text: "No TTL: never expires", place: "below", color: COLORS.red, from: 6.6 },
];

export function SwitchLoopStorm() {
  return (
    <NetworkMap
      title="A switching loop becomes a broadcast storm"
      description="A PC sends one broadcast frame to Switch A. Switch A floods it to Switch B and Switch C, which flood it to each other and back, so the copies circle the triangle and multiply. The CPU reading on Switch A climbs to 100% because an Ethernet frame has no time to live and nothing removes the copies."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={12.6}
      size={{ wide: [720, 350], narrow: [340, 388] }}
    />
  );
}
