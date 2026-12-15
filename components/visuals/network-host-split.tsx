"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Same network part: delivered through the switch. Different network part: through the router.
const nodes: MapNode[] = [
  { id: "a", glyph: "host", label: "PC", detail: "192.168.1.25", mono: true, wide: { x: 80, y: 80 }, narrow: { x: 70, y: 60 } },
  { id: "b", glyph: "printer", label: "Printer", detail: "192.168.1.40", mono: true, wide: { x: 80, y: 250 }, narrow: { x: 250, y: 60 } },
  { id: "sw1", glyph: "switch", label: "Switch", wide: { x: 210, y: 165 }, narrow: { x: 160, y: 156 } },
  { id: "router", glyph: "router", label: "Router", wide: { x: 360, y: 165 }, narrow: { x: 160, y: 270 } },
  { id: "sw2", glyph: "switch", label: "Switch", wide: { x: 510, y: 165 }, narrow: { x: 160, y: 384 } },
  { id: "c", glyph: "server", label: "Server", detail: "192.168.2.10", mono: true, wide: { x: 640, y: 165 }, narrow: { x: 160, y: 476 } },
];

const links: MapLink[] = [
  { from: "a", to: "sw1" },
  { from: "b", to: "sw1" },
  { from: "sw1", to: "router" },
  { from: "router", to: "sw2" },
  { from: "sw2", to: "c" },
];

const zones: MapZone[] = [
  { label: "Network 192.168.1.0/24", tone: "lan", wide: { x: 14, y: 14, w: 266, h: 306 }, narrow: { x: 8, y: 8, w: 324, h: 196 } },
  { label: "Network 192.168.2.0/24", tone: "lan2", wide: { x: 440, y: 14, w: 270, h: 306 }, narrow: { x: 8, y: 330, w: 324, h: 196 } },
];

const flows: MapFlow[] = [
  { path: ["a", "sw1", "b"], color: COLORS.green, label: "Same network part: straight through the switch", at: 0 },
  { path: ["a", "sw1", "router", "sw2", "c"], color: COLORS.blue, label: "Different network part: through the router", at: 3.2 },
];

const tags: MapTag[] = [
  { node: "a", text: "192.168.1 | .25", mono: true, color: COLORS.amber, place: "above", narrowShift: { x: 0, y: 97 } },
  { node: "router", text: "network | host", color: COLORS.amber, place: "below" },
];

export function NetworkHostSplit() {
  return (
    <NetworkMap
      title="Network part and host part"
      description="With a /24 mask, the first three numbers of an address are the network part and the last number is the host. A PC at 192.168.1.25 reaches the printer at 192.168.1.40 directly through the switch because the network part matches. To reach a server at 192.168.2.10, a different network, its traffic goes through the router."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [724, 334], narrow: [340, 540] }}
    />
  );
}
