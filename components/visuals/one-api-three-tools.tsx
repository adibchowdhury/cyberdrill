"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// The portal, the Azure CLI and Azure PowerShell are three front ends to the same management API.
const nodes: MapNode[] = [
  { id: "portal", glyph: "laptop", label: "Web portal", detail: "click", wide: { x: 95, y: 70 }, narrow: { x: 60, y: 62 } },
  { id: "cli", glyph: "host", label: "Azure CLI", detail: "az", mono: true, wide: { x: 95, y: 180 }, narrow: { x: 170, y: 62 } },
  { id: "ps", glyph: "host", label: "PowerShell", detail: "New-Az...", mono: true, wide: { x: 95, y: 290 }, narrow: { x: 280, y: 62 } },
  { id: "arm", glyph: "controller", label: "Resource Manager", detail: "one management API", wide: { x: 420, y: 180 }, narrow: { x: 170, y: 240 } },
  { id: "res", glyph: "server", label: "Your resource", detail: "same result", wide: { x: 630, y: 180 }, narrow: { x: 170, y: 420 } },
];

const links: MapLink[] = [
  { from: "portal", to: "arm" },
  { from: "cli", to: "arm" },
  { from: "ps", to: "arm" },
  { from: "arm", to: "res" },
];

const zones: MapZone[] = [
  { label: "Your tools", tone: "lan", wide: { x: 14, y: 14, w: 200, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 130 } },
  { label: "Azure", tone: "wan", wide: { x: 300, y: 14, w: 426, h: 332 }, narrow: { x: 8, y: 160, w: 324, h: 388 } },
];

const flows: MapFlow[] = [
  { path: ["portal", "arm", "res"], roundTrip: true, color: COLORS.blue, label: "Request from the portal", at: 0 },
  { path: ["cli", "arm", "res"], roundTrip: true, color: COLORS.green, label: "Request from the CLI", at: 3.5 },
  { path: ["ps", "arm", "res"], roundTrip: true, color: COLORS.violet, label: "Request from PowerShell", at: 7 },
];

const tags: MapTag[] = [
  { node: "arm", text: "checks sign-in and RBAC", place: "above", color: COLORS.amber, from: 1, to: 11, narrowShift: { x: 0, y: -4 } },
];

export function OneApiThreeTools() {
  return (
    <NetworkMap
      title="Three tools, one management API"
      description="The web portal, the Azure CLI and Azure PowerShell each send a request to Azure Resource Manager, which checks who you are and what you may do, then changes the same resource. Whichever tool you use, the result is the same."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 360], narrow: [340, 560] }}
    />
  );
}
