"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows module 14: deploying software to many machines in waves, one pilot first, then a small group.
const nodes: MapNode[] = [
  { id: "admin", glyph: "laptop", label: "Admin PC", detail: "Invoke-Command", wide: { x: 100, y: 190 }, narrow: { x: 170, y: 65 } },
  { id: "pilot", glyph: "laptop", label: "HQ-PC01", detail: "pilot PC", wide: { x: 390, y: 60 }, narrow: { x: 170, y: 195 } },
  { id: "wave2a", glyph: "laptop", label: "HQ-PC02", detail: "wave 2", wide: { x: 390, y: 172 }, narrow: { x: 70, y: 330 } },
  { id: "wave2b", glyph: "laptop", label: "HQ-PC03", detail: "wave 2", wide: { x: 390, y: 285 }, narrow: { x: 270, y: 330 } },
  { id: "rest", glyph: "laptop", label: "HQ-PC04", detail: "offline", wide: { x: 640, y: 172 }, narrow: { x: 170, y: 450 } },
];

const links: MapLink[] = [
  { from: "admin", to: "pilot" },
  { from: "admin", to: "wave2a" },
  { from: "admin", to: "wave2b" },
  { from: "admin", to: "rest" },
];

const zones: MapZone[] = [
  { label: "Your desk", tone: "lan", wide: { x: 14, y: 14, w: 190, h: 392 }, narrow: { x: 8, y: 8, w: 324, h: 120 } },
  { label: "Waves 1 and 2", tone: "lan2", wide: { x: 260, y: 14, w: 250, h: 392 }, narrow: { x: 8, y: 150, w: 324, h: 270 } },
  { label: "Not reached", tone: "wan", wide: { x: 556, y: 14, w: 170, h: 392 }, narrow: { x: 8, y: 430, w: 324, h: 100 } },
];

const flows: MapFlow[] = [
  { path: ["admin", "pilot"], color: COLORS.blue, label: "Wave 1: pilot install", at: 0, roundTrip: true, speed: 120, text: "1" },
  { path: ["admin", "wave2a"], color: COLORS.green, label: "Wave 2: small group", at: 6, roundTrip: true, speed: 120, text: "2" },
  { path: ["admin", "wave2b"], color: COLORS.green, label: "Wave 2: small group", at: 6.4, roundTrip: true, speed: 120, text: "2" },
  { path: ["admin", "rest"], color: COLORS.red, label: "Unreachable: logged, retry", at: 10.5, speed: 120, drop: true },
];

const tags: MapTag[] = [
  { node: "pilot", text: "exit code 0", place: "below", color: COLORS.blue, from: 3, to: 6 },
  { node: "wave2a", text: "exit code 0", place: "below", color: COLORS.green, from: 9, to: 14 },
  { node: "wave2b", text: "exit code 0", place: "below", color: COLORS.green, from: 9.4, to: 14 },
  { node: "rest", text: "no result", place: "below", color: COLORS.red, from: 13, to: 16 },
];

export function DeployInWaves() {
  return (
    <NetworkMap
      title="Roll out in waves and check each result"
      description="An admin PC sends a silent install to one pilot PC first and waits for its exit code. When the pilot succeeds, the same install goes to a small second wave, and each PC reports an exit code. A PC that cannot be reached returns no result, so it is logged and retried instead of being assumed done."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={17}
      size={{ wide: [740, 420], narrow: [340, 540] }}
    />
  );
}
