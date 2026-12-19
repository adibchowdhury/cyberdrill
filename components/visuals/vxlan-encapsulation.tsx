"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A frame from one VM is wrapped in VXLAN, UDP and IP at the first VTEP, crosses
// the routed underlay, and is unwrapped at the second VTEP.
const nodes: MapNode[] = [
  { id: "vma", glyph: "host", label: "VM A", detail: "VNI 100", wide: { x: 70, y: 190 }, narrow: { x: 70, y: 340 } },
  { id: "vtep1", glyph: "switch", label: "VTEP 1", detail: "10.0.0.1", mono: true, wide: { x: 230, y: 190 }, narrow: { x: 70, y: 230 } },
  { id: "spine", glyph: "router", label: "Underlay", detail: "routed IP", wide: { x: 390, y: 100 }, narrow: { x: 170, y: 130 } },
  { id: "vtep2", glyph: "switch", label: "VTEP 2", detail: "10.0.0.2", mono: true, wide: { x: 550, y: 190 }, narrow: { x: 270, y: 230 } },
  { id: "vmb", glyph: "host", label: "VM B", detail: "VNI 100", wide: { x: 670, y: 300 }, narrow: { x: 270, y: 340 } },
];

const links: MapLink[] = [
  { from: "vma", to: "vtep1" },
  { from: "vtep1", to: "spine", kind: "fiber" },
  { from: "spine", to: "vtep2", kind: "fiber" },
  { from: "vtep2", to: "vmb" },
];

const zones: MapZone[] = [
  { label: "Routed underlay", tone: "wan", wide: { x: 300, y: 20, w: 180, h: 170 }, narrow: { x: 100, y: 20, w: 140, h: 160 } },
];

const inner = { color: COLORS.green, label: "Inner Ethernet frame", speed: 150 };
const outer = { color: COLORS.orange, label: "Frame wrapped in VXLAN, UDP, IP", speed: 150 };

const flows: MapFlow[] = [
  { path: ["vma", "vtep1"], at: 0.4, ...inner },
  { path: ["vtep1", "spine", "vtep2"], at: 2.6, ...outer },
  { path: ["vtep2", "vmb"], at: 6, ...inner },
];

const tags: MapTag[] = [
  { node: "vtep1", text: "Wrap: UDP 4789", place: "below", color: COLORS.amber, from: 1.8, to: 5 },
  { node: "spine", text: "Sees only IP", place: "above", color: COLORS.orange, from: 3.4, to: 6.6 },
  { node: "vtep2", text: "Unwrap", place: "below", color: COLORS.amber, from: 5.2, to: 9 },
];

export function VxlanEncapsulation() {
  return (
    <NetworkMap
      title="VXLAN carries a frame across a routed network"
      description="VM A sends an Ethernet frame. The first VTEP wraps it in VXLAN, UDP and IP headers and sends it across the routed underlay, which only sees an ordinary IP packet. The second VTEP removes the wrapping and delivers the original frame to VM B."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={10}
      size={{ wide: [740, 362], narrow: [340, 404] }}
    />
  );
}
