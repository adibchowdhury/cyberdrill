"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A framework requirement becomes a policy, a standard and a procedure, reaches the systems it covers, and leaves
// evidence an auditor can check. A system the procedure never reached shows up as a gap.
const nodes: MapNode[] = [
  { id: "framework", glyph: "cloud", label: "Framework", detail: "NIST CSF, CIS", wide: { x: 100, y: 78 }, narrow: { x: 62, y: 62 } },
  { id: "policy", glyph: "controller", label: "Policy", detail: "MFA required", wide: { x: 270, y: 78 }, narrow: { x: 170, y: 62 } },
  { id: "standard", glyph: "server", label: "Standard", detail: "App or key", wide: { x: 440, y: 78 }, narrow: { x: 278, y: 62 } },
  { id: "procedure", glyph: "host", label: "Procedure", detail: "Admin steps", wide: { x: 470, y: 250 }, narrow: { x: 170, y: 196 } },
  { id: "laptop", glyph: "laptop", label: "Staff laptop", detail: "MFA on", wide: { x: 270, y: 214 }, narrow: { x: 66, y: 300 } },
  { id: "legacy", glyph: "server", label: "Old server", detail: "no policy", wide: { x: 270, y: 296 }, narrow: { x: 274, y: 300 } },
  { id: "auditor", glyph: "host", label: "Auditor", detail: "checks records", wide: { x: 634, y: 250 }, narrow: { x: 170, y: 472 } },
];

const links: MapLink[] = [
  { from: "framework", to: "policy" },
  { from: "policy", to: "standard" },
  { from: "standard", to: "procedure" },
  { from: "procedure", to: "laptop" },
  { from: "procedure", to: "legacy" },
  { from: "procedure", to: "auditor" },
];

const zones: MapZone[] = [
  { label: "Governance: what and why", tone: "lan", wide: { x: 14, y: 14, w: 536, h: 134 }, narrow: { x: 8, y: 8, w: 324, h: 112 } },
  { label: "Operations: how", tone: "lan2", wide: { x: 14, y: 168, w: 536, h: 178 }, narrow: { x: 8, y: 134, w: 324, h: 232 } },
  { label: "Assurance", tone: "wan", wide: { x: 570, y: 168, w: 116, h: 178 }, narrow: { x: 8, y: 380, w: 324, h: 152 } },
];

const requirement = { color: COLORS.blue, label: "Requirement passed down" };
const evidence = { color: COLORS.amber, label: "Evidence sent to the auditor" };
const gap = { color: COLORS.red, label: "Gap: control never applied" };

const flows: MapFlow[] = [
  { path: ["framework", "policy", "standard", "procedure", "laptop"], at: 0, speed: 200, ...requirement },
  { path: ["laptop", "procedure", "auditor"], at: 6, speed: 200, ...evidence },
  { path: ["procedure", "legacy"], at: 10, speed: 200, drop: true, ...gap },
];

const tags: MapTag[] = [
  { node: "legacy", text: "No owner, no record", color: COLORS.red, place: "left", from: 11, to: 15.6, shift: { x: 0, y: 0 }, narrowShift: { x: 0, y: 0 }, only: "wide" },
  { node: "legacy", text: "No record", color: COLORS.red, place: "below", from: 11, to: 15.6, only: "narrow" },
];

export function FrameworkToEvidence() {
  return (
    <NetworkMap
      title="From a framework to evidence an auditor can check"
      description="A requirement flows from a framework into a policy, a standard and a procedure, and is applied to the staff laptop. The laptop's records flow to an auditor as evidence. The procedure never reaches an old server, so that control is a gap with no record."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={16}
      size={{ wide: [700, 360], narrow: [340, 540] }}
    />
  );
}
