"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows module 75, lessons 1 and 4: a sealed laptop goes from the vendor to the user's home, asks Autopilot who it
// belongs to, then Intune pushes apps and policies while the Enrollment Status Page fills.
const nodes: MapNode[] = [
  { id: "vendor", glyph: "server", label: "Vendor", detail: "registers the device", wide: { x: 110, y: 95 }, narrow: { x: 80, y: 60 } },
  { id: "laptop", glyph: "laptop", label: "New laptop", detail: "sealed in the box", wide: { x: 110, y: 320 }, narrow: { x: 80, y: 400 } },
  { id: "wifi", glyph: "router", label: "Home Wi-Fi", wide: { x: 380, y: 320 }, narrow: { x: 170, y: 300 } },
  { id: "autopilot", glyph: "cloud", label: "Autopilot service", detail: "knows the device", wide: { x: 620, y: 110 }, narrow: { x: 255, y: 60 } },
  { id: "intune", glyph: "cloud", label: "Intune", detail: "apps and policies", wide: { x: 620, y: 290 }, narrow: { x: 255, y: 190 } },
];

const links: MapLink[] = [
  { from: "vendor", to: "autopilot", kind: "wan" },
  { from: "vendor", to: "laptop", kind: "wan", label: "shipped" },
  { from: "laptop", to: "wifi", kind: "wireless" },
  { from: "wifi", to: "autopilot", kind: "wan" },
  { from: "wifi", to: "intune", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "Vendor and shipping", tone: "closet", wide: { x: 14, y: 14, w: 200, h: 392 }, narrow: { x: 8, y: 8, w: 160, h: 110 } },
  { label: "User's home", tone: "lan", wide: { x: 240, y: 230, w: 200, h: 176 }, narrow: { x: 8, y: 240, w: 324, h: 250 } },
  { label: "Microsoft cloud", tone: "internet", wide: { x: 480, y: 14, w: 246, h: 392 }, narrow: { x: 190, y: 8, w: 142, h: 270 } },
];

const flows: MapFlow[] = [
  { path: ["vendor", "autopilot"], at: 0.5, speed: 150, color: COLORS.blue, label: "Hardware ID registered", text: "ID" },
  { path: ["vendor", "laptop"], at: 3, speed: 110, color: COLORS.amber, label: "Sealed laptop shipped", text: "1" },
  { path: ["laptop", "wifi", "autopilot"], roundTrip: true, at: 8, speed: 140, color: COLORS.violet, label: "Who owns me? Profile returned", text: "?" },
  { path: ["intune", "wifi", "laptop"], at: 13, speed: 140, color: COLORS.green, label: "Apps and policies pushed", text: "A", count: 3, gap: 2 },
];

const tags: MapTag[] = [
  { node: "laptop", text: "Boots to setup, joins Wi-Fi", color: COLORS.violet, place: "above", from: 6.5, to: 12 },
  { node: "laptop", text: "Setup progress 30%", mono: true, color: COLORS.amber, place: "above", from: 13.5, to: 15.5 },
  { node: "laptop", text: "Setup progress 65%", mono: true, color: COLORS.amber, place: "above", from: 15.5, to: 17.5 },
  { node: "laptop", text: "Setup progress 100%", mono: true, color: COLORS.green, place: "above", from: 17.5, to: 22 },
  { node: "autopilot", text: "Registered: your tenant", color: COLORS.blue, place: "below", from: 2, to: 22 },
];

export function AutopilotProvisioning() {
  return (
    <NetworkMap
      title="Autopilot: from the box to a managed desktop"
      description="A vendor registers a new laptop with the Autopilot service and ships it sealed. At the user's home the laptop joins Wi-Fi and asks Autopilot who owns it, and a deployment profile comes back. Intune then pushes apps and policies while the Enrollment Status Page progress rises to one hundred percent."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={24}
      size={{ wide: [740, 420], narrow: [340, 500] }}
    />
  );
}
