"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows module 48, lesson 4: approved updates reach the test, pilot and broad rings in waves.
const nodes: MapNode[] = [
  { id: "mu", glyph: "cloud", label: "Microsoft Update", wide: { x: 80, y: 80 }, narrow: { x: 170, y: 50 } },
  { id: "wsus", glyph: "server", label: "WSUS server", detail: "approves updates", wide: { x: 80, y: 260 }, narrow: { x: 170, y: 150 } },
  { id: "test", glyph: "laptop", label: "Test ring", detail: "IT staff, day 0", wide: { x: 330, y: 90 }, narrow: { x: 70, y: 260 } },
  { id: "pilot", glyph: "laptop", label: "Pilot ring", detail: "day 3", wide: { x: 330, y: 260 }, narrow: { x: 170, y: 260 } },
  { id: "broad", glyph: "laptop", label: "Broad ring", detail: "day 10", wide: { x: 560, y: 175 }, narrow: { x: 270, y: 260 } },
  { id: "srv", glyph: "server", label: "Critical servers", detail: "maintenance window", wide: { x: 560, y: 340 }, narrow: { x: 170, y: 390 } },
];

const links: MapLink[] = [
  { from: "mu", to: "wsus", kind: "wan" },
  { from: "wsus", to: "test" },
  { from: "wsus", to: "pilot" },
  { from: "pilot", to: "broad" },
  { from: "pilot", to: "srv" },
];

const zones: MapZone[] = [
  { label: "Internet", tone: "internet", wide: { x: 14, y: 14, w: 140, h: 120 }, narrow: { x: 8, y: 8, w: 324, h: 90 } },
  { label: "Company network", tone: "lan", wide: { x: 14, y: 150, w: 710, h: 250 }, narrow: { x: 8, y: 110, w: 324, h: 340 } },
];

const flows: MapFlow[] = [
  { path: ["mu", "wsus"], color: COLORS.blue, label: "Update downloaded", at: 0, speed: 110, text: "KB" },
  { path: ["wsus", "test"], color: COLORS.green, label: "Ring 0: test", at: 3, speed: 110, count: 2, gap: 0.6 },
  { path: ["wsus", "pilot"], color: COLORS.amber, label: "Ring 1: pilot", at: 7, speed: 110, count: 2, gap: 0.6 },
  { path: ["pilot", "broad"], color: COLORS.violet, label: "Ring 2: broad", at: 11, speed: 110, count: 3, gap: 0.5 },
  { path: ["pilot", "srv"], color: COLORS.violet, label: "Ring 2: broad", at: 11.5, speed: 110, count: 2, gap: 0.5 },
];

const tags: MapTag[] = [
  { node: "test", text: "no problems", place: "below", color: COLORS.green, from: 5, to: 15 },
  { node: "pilot", text: "watching tickets", place: "below", color: COLORS.amber, from: 9, to: 15 },
  { node: "broad", text: "updated", place: "below", color: COLORS.violet, from: 13, to: 16 },
];

export function PatchDeploymentRings() {
  return (
    <NetworkMap
      title="Update deployment rings"
      description="Microsoft Update delivers an update to the WSUS server. WSUS approves it for the test ring first, then, after a pause to watch for problems, for the pilot ring, and finally for the broad ring and the critical servers."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={17}
      size={{ wide: [740, 420], narrow: [340, 460] }}
    />
  );
}
