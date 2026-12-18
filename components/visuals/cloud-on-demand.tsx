"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Cloud computing in one picture: an admin asks for a server, the provider builds it from shared hardware,
// users reach it over the network, and the usage is metered.
const nodes: MapNode[] = [
  { id: "admin", glyph: "laptop", label: "Admin", detail: "portal or CLI", wide: { x: 80, y: 90 }, narrow: { x: 85, y: 62 } },
  { id: "phone", glyph: "phone", label: "Users", detail: "any device", wide: { x: 80, y: 270 }, narrow: { x: 255, y: 62 } },
  { id: "inet", glyph: "cloud", label: "Internet", wide: { x: 270, y: 180 }, narrow: { x: 170, y: 194 } },
  { id: "portal", glyph: "controller", label: "Portal and API", wide: { x: 440, y: 90 }, narrow: { x: 85, y: 316 } },
  { id: "meter", glyph: "server", label: "Usage meter", detail: "billing", wide: { x: 630, y: 90 }, narrow: { x: 255, y: 316 } },
  { id: "vm", glyph: "server", label: "Virtual machine", detail: "shared hardware", wide: { x: 530, y: 270 }, narrow: { x: 170, y: 470 } },
];

const links: MapLink[] = [
  { from: "admin", to: "inet" },
  { from: "phone", to: "inet" },
  { from: "inet", to: "portal" },
  { from: "inet", to: "vm" },
  { from: "portal", to: "vm" },
  { from: "vm", to: "meter" },
];

const zones: MapZone[] = [
  { label: "Your company", tone: "lan", wide: { x: 14, y: 14, w: 190, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 130 } },
  { label: "Internet", tone: "internet", wide: { x: 224, y: 110, w: 92, h: 140 }, narrow: { x: 8, y: 150, w: 324, h: 86 } },
  { label: "Cloud provider's data centre", tone: "wan", wide: { x: 336, y: 14, w: 390, h: 332 }, narrow: { x: 8, y: 248, w: 324, h: 300 } },
];

const flows: MapFlow[] = [
  { path: ["admin", "inet", "portal"], roundTrip: true, color: COLORS.blue, label: "You ask for a server", at: 0 },
  { path: ["portal", "vm"], color: COLORS.violet, label: "Provider builds it in minutes", at: 2.8, speed: 110 },
  { path: ["phone", "inet", "vm"], roundTrip: true, color: COLORS.green, label: "Users reach it over the network", at: 5, count: 2, gap: 1.4 },
  { path: ["vm", "meter"], color: COLORS.amber, label: "Use is metered and billed", at: 8, quiet: true },
];

const tags: MapTag[] = [
  { node: "portal", text: "on demand", place: "above", color: COLORS.blue, from: 0.5, to: 4, narrowShift: { x: 0, y: 0 } },
  { node: "vm", text: "running", place: "left", color: COLORS.green, from: 4, to: 12, shift: { x: -6, y: 0 } },
  { node: "meter", text: "pay per use", place: "below", color: COLORS.amber, from: 8.5, to: 12 },
];

export function CloudOnDemand() {
  return (
    <NetworkMap
      title="Cloud computing at a glance"
      description="An administrator asks the cloud provider's portal for a server over the internet. The provider builds a virtual machine on shared hardware in its data centre, users reach it over the network from any device, and a usage meter records what it uses so it can be billed."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 360], narrow: [340, 560] }}
    />
  );
}
