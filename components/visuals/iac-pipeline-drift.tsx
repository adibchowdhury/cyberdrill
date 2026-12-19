"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A pull request triggers a plan (or what-if), a reviewer approves, the apply step deploys to the subscription,
// and a later portal change shows up as drift in the next plan.
const nodes: MapNode[] = [
  { id: "dev", glyph: "laptop", label: "Engineer", detail: "opens pull request", wide: { x: 90, y: 90 }, narrow: { x: 80, y: 60 } },
  { id: "repo", glyph: "server", label: "Repository", wide: { x: 270, y: 90 }, narrow: { x: 260, y: 60 } },
  { id: "rev", glyph: "laptop", label: "Reviewer", wide: { x: 180, y: 270 }, narrow: { x: 170, y: 160 } },
  { id: "pipe", glyph: "controller", label: "Pipeline", detail: "plan, then apply", wide: { x: 465, y: 90 }, narrow: { x: 170, y: 275 } },
  { id: "sub", glyph: "cloud", label: "Subscription", detail: "deployed state", wide: { x: 650, y: 100 }, narrow: { x: 260, y: 420 } },
  { id: "admin", glyph: "laptop", label: "Admin in portal", detail: "manual change", wide: { x: 650, y: 275 }, narrow: { x: 80, y: 420 } },
];

const links: MapLink[] = [
  { from: "dev", to: "repo" },
  { from: "rev", to: "repo" },
  { from: "repo", to: "pipe" },
  { from: "pipe", to: "sub", kind: "fiber" },
  { from: "admin", to: "sub" },
];

const zones: MapZone[] = [
  { label: "Source control", tone: "lan", wide: { x: 12, y: 8, w: 330, h: 340 }, narrow: { x: 8, y: 6, w: 324, h: 205 } },
  { label: "Azure", tone: "internet", wide: { x: 548, y: 8, w: 190, h: 340 }, narrow: { x: 8, y: 340, w: 324, h: 150 } },
];

const flows: MapFlow[] = [
  { path: ["dev", "repo", "pipe"], at: 0, color: COLORS.blue, label: "Pull request runs a plan", speed: 120, text: "P" },
  { path: ["rev", "repo"], at: 3.5, color: COLORS.green, label: "Reviewer approves", speed: 120, text: "OK" },
  { path: ["repo", "pipe", "sub"], at: 5.5, color: COLORS.violet, label: "Apply deploys resources", speed: 120, count: 2, gap: 0.5 },
  { path: ["admin", "sub"], at: 9.5, color: COLORS.amber, label: "Portal change (drift)", speed: 110 },
  { path: ["pipe", "sub"], at: 12, color: COLORS.red, label: "Next plan flags drift", speed: 110, roundTrip: true },
];

const tags: MapTag[] = [
  { node: "pipe", text: "Plan: 2 to add", place: "above", color: COLORS.blue, from: 1.5, to: 5 },
  { node: "sub", text: "Deployed", place: "above", color: COLORS.green, from: 8, to: 11 },
  { node: "sub", text: "Drift found", place: "above", color: COLORS.red, from: 13.5, to: 17 },
];

export function IacPipelineDrift() {
  return (
    <NetworkMap
      title="A pull request, a plan, an apply and drift"
      description="An engineer opens a pull request, which triggers a plan. A reviewer approves, and the apply step deploys the resources into the subscription. Later an administrator changes a resource in the portal, and the next plan flags the difference as drift."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={17.5}
      size={{ wide: [750, 360], narrow: [340, 505] }}
    />
  );
}
