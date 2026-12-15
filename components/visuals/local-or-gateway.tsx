"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// The host compares the destination with its own subnet: local goes direct, anything else to the gateway.
const nodes: MapNode[] = [
  { id: "host", glyph: "laptop", label: "Laptop", detail: "10.0.10.57 /24", mono: true, wide: { x: 80, y: 90 }, narrow: { x: 70, y: 62 } },
  { id: "printer", glyph: "printer", label: "Printer", detail: "10.0.10.30", mono: true, wide: { x: 80, y: 260 }, narrow: { x: 250, y: 62 } },
  { id: "switch", glyph: "switch", label: "Switch", wide: { x: 220, y: 175 }, narrow: { x: 160, y: 170 } },
  { id: "gw", glyph: "router", label: "Default gateway", detail: "10.0.10.1", mono: true, wide: { x: 380, y: 175 }, narrow: { x: 160, y: 290 } },
  { id: "internet", glyph: "cloud", label: "Internet", wide: { x: 530, y: 90 }, narrow: { x: 80, y: 430 } },
  { id: "files", glyph: "server", label: "File server", detail: "10.0.20.15", mono: true, wide: { x: 640, y: 260 }, narrow: { x: 250, y: 430 } },
];

const links: MapLink[] = [
  { from: "host", to: "switch" },
  { from: "printer", to: "switch" },
  { from: "switch", to: "gw" },
  { from: "gw", to: "internet", kind: "wan" },
  { from: "gw", to: "files" },
];

const zones: MapZone[] = [
  { label: "My subnet 10.0.10.0/24", tone: "lan", wide: { x: 14, y: 14, w: 440, h: 330 }, narrow: { x: 8, y: 8, w: 324, h: 336 } },
];

const flows: MapFlow[] = [
  { path: ["host", "switch", "printer"], color: COLORS.green, label: "Same subnet: delivered directly", at: 0 },
  { path: ["host", "switch", "gw", "files"], color: COLORS.blue, label: "Another subnet: sent to the gateway", at: 2.8 },
  { path: ["host", "switch", "gw", "internet"], color: COLORS.blue, at: 6.4 },
];

const tags: MapTag[] = [
  { node: "host", text: "10.0.10.30? Local", mono: true, color: COLORS.green, place: "right", from: 0, to: 2.6 },
  { node: "host", text: "10.0.20.15? Not local", mono: true, color: COLORS.blue, place: "right", from: 2.8, to: 6.2 },
  { node: "host", text: "198.51.100.80? Not local", mono: true, color: COLORS.blue, place: "right", from: 6.4, to: 9.6 },
];

export function LocalOrGateway() {
  return (
    <NetworkMap
      title="Local, or to the gateway?"
      description="A laptop at 10.0.10.57 with a /24 mask checks every destination. The printer at 10.0.10.30 is on the same subnet, so the laptop delivers to it directly. The file server at 10.0.20.15 and an internet address are not local, so the laptop sends that traffic to its default gateway, 10.0.10.1, which routes it on."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [724, 360], narrow: [340, 520] }}
    />
  );
}
