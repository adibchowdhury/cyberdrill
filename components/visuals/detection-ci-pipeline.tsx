"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A Sigma rule goes from an engineer's laptop into Git, through CI runners that check it and replay sample logs, then deploys to the SIEM.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "Engineer laptop", detail: "new rule", wide: { x: 70, y: 150 }, narrow: { x: 70, y: 60 } },
  { id: "git", glyph: "server", label: "Git repository", detail: "pull request", wide: { x: 220, y: 150 }, narrow: { x: 70, y: 170 } },
  { id: "lint", glyph: "host", label: "Runner: validate", detail: "sigma check", wide: { x: 400, y: 70 }, narrow: { x: 70, y: 290 } },
  { id: "replay", glyph: "host", label: "Runner: replay", detail: "sample logs", wide: { x: 400, y: 240 }, narrow: { x: 70, y: 400 } },
  { id: "siem", glyph: "server", label: "SIEM server", detail: "live rules", wide: { x: 610, y: 150 }, narrow: { x: 250, y: 400 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "git" },
  { from: "git", to: "lint" },
  { from: "git", to: "replay" },
  { from: "replay", to: "siem" },
  { from: "lint", to: "siem" },
];

const zones: MapZone[] = [
  { label: "Authoring", tone: "lan", wide: { x: 14, y: 14, w: 270, h: 280 }, narrow: { x: 8, y: 8, w: 150, h: 240 } },
  { label: "CI runners", tone: "closet", wide: { x: 320, y: 14, w: 160, h: 320 }, narrow: { x: 8, y: 250, w: 150, h: 240 } },
  { label: "Production", tone: "internet", wide: { x: 520, y: 14, w: 166, h: 280 }, narrow: { x: 190, y: 330, w: 142, h: 160 } },
];

const flows: MapFlow[] = [
  { path: ["laptop", "git"], at: 0, speed: 170, count: 2, gap: 0.8, color: COLORS.amber, label: "Rule pushed for review" },
  { path: ["git", "lint"], at: 2.5, speed: 170, count: 2, gap: 0.6, color: COLORS.violet, label: "CI checks the rule" },
  { path: ["git", "replay"], at: 2.5, speed: 170, count: 2, gap: 0.6, color: COLORS.violet, label: "CI replays sample logs" },
  { path: ["lint", "siem"], at: 7, speed: 170, count: 2, gap: 0.6, color: COLORS.green, label: "Merged rule deployed" },
  { path: ["replay", "siem"], at: 7, speed: 170, count: 2, gap: 0.6, color: COLORS.green, label: "Merged rule deployed" },
];

const tags: MapTag[] = [
  { node: "lint", text: "Valid YAML, unique id", color: COLORS.green, place: "below", from: 4.5, to: 14 },
  { node: "replay", text: "Fires on attack sample", color: COLORS.green, place: "below", from: 5, to: 14 },
  { node: "siem", text: "Rule live", color: COLORS.green, place: "below", from: 9, to: 14 },
];

export function DetectionCiPipeline() {
  return (
    <NetworkMap
      title="A detection rule's route from laptop to SIEM"
      description="An engineer pushes a Sigma rule from a laptop to a Git repository as a pull request. Two CI runners check the rule: one validates its format and metadata, the other replays sample logs to confirm it fires. Once it passes and is merged, the rule is deployed to the SIEM server."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={14}
      size={{ wide: [700, 340], narrow: [340, 510] }}
    />
  );
}
