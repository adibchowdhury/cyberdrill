"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Voice rides a lossy broadband tunnel until the SLA probe fails, then moves to the LTE tunnel.
const nodes: MapNode[] = [
  { id: "ph", glyph: "phone", label: "IP phone", detail: "10.30.1.40", wide: { x: 60, y: 160 }, narrow: { x: 70, y: 55 } },
  { id: "e1", glyph: "router", label: "Branch edge", wide: { x: 215, y: 160 }, narrow: { x: 250, y: 55 } },
  { id: "bb", glyph: "cloud", label: "Broadband", detail: "tunnel 1", wide: { x: 410, y: 65 }, narrow: { x: 85, y: 225 } },
  { id: "lte", glyph: "cloud", label: "LTE", detail: "tunnel 2", wide: { x: 410, y: 255 }, narrow: { x: 255, y: 225 } },
  { id: "e2", glyph: "router", label: "Hub edge", wide: { x: 585, y: 160 }, narrow: { x: 85, y: 385 } },
  { id: "pbx", glyph: "server", label: "Voice server", detail: "10.10.5.20", wide: { x: 700, y: 160 }, narrow: { x: 255, y: 385 } },
];

const links: MapLink[] = [
  { from: "ph", to: "e1" },
  { from: "e1", to: "bb", kind: "wan" },
  { from: "e1", to: "lte", kind: "wireless" },
  { from: "bb", to: "e2", kind: "wan" },
  { from: "lte", to: "e2", kind: "wireless" },
  { from: "e2", to: "pbx" },
];

const zones: MapZone[] = [
  { label: "Branch", tone: "lan", wide: { x: 8, y: 95, w: 262, h: 130 }, narrow: { x: 8, y: 6, w: 324, h: 100 } },
  { label: "Internet", tone: "internet", wide: { x: 318, y: 8, w: 186, h: 304 }, narrow: { x: 8, y: 150, w: 324, h: 130 } },
  { label: "Head office", tone: "lan2", wide: { x: 530, y: 95, w: 212, h: 130 }, narrow: { x: 8, y: 330, w: 324, h: 100 } },
];

const flows: MapFlow[] = [
  { path: ["e1", "lte", "e2"], at: 0.4, speed: 200, color: COLORS.cyan, label: "SLA probe", quiet: true },
  { path: ["ph", "e1", "bb", "e2", "pbx"], at: 0.6, speed: 200, color: COLORS.green, label: "Voice", count: 3, gap: 0.5, quiet: true },
  { path: ["e1", "bb"], at: 3.4, speed: 200, color: COLORS.cyan, label: "SLA probe", drop: true },
  { path: ["ph", "e1", "lte", "e2", "pbx"], at: 6.2, speed: 200, color: COLORS.green, label: "Voice", count: 3, gap: 0.5, quiet: true },
];

const tags: MapTag[] = [
  { node: "bb", text: "Loss 8%", place: "below", color: COLORS.red, from: 3.6, to: 11 },
  { node: "lte", text: "Loss 0%", place: "above", color: COLORS.green, from: 1.8 },
  { node: "e1", text: "SLA fail: switch", place: "above", color: COLORS.amber, from: 4.8, to: 11, narrowShift: { x: 0, y: 0 } },
];

export function SdwanFailover() {
  return (
    <NetworkMap
      title="Voice fails over on link quality"
      description="A branch phone sends voice to the head office through a broadband tunnel. A probe measures 8 percent loss on that tunnel and breaks the policy, so the branch edge moves the voice calls onto the LTE tunnel, which probes clean."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={11}
      size={{ wide: [750, 320], narrow: [340, 450] }}
    />
  );
}
