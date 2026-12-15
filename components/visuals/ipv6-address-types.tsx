"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapZone } from "@/components/visuals/network-map";

// One laptop, three addresses: link-local stays on the link, unique local stays inside, global reaches the internet.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "Laptop", wide: { x: 80, y: 120 }, narrow: { x: 70, y: 70 } },
  { id: "switch", glyph: "switch", label: "Switch", wide: { x: 230, y: 190 }, narrow: { x: 170, y: 200 } },
  { id: "router", glyph: "router", label: "Router", detail: "fe80::1", mono: true, wide: { x: 380, y: 190 }, narrow: { x: 170, y: 320 } },
  { id: "files", glyph: "server", label: "File server", detail: "fd00:10::20", mono: true, wide: { x: 530, y: 300 }, narrow: { x: 70, y: 450 } },
  { id: "internet", glyph: "cloud", label: "Internet", wide: { x: 530, y: 90 }, narrow: { x: 270, y: 450 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "switch" },
  { from: "switch", to: "router" },
  { from: "router", to: "files" },
  { from: "router", to: "internet", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "The local link", tone: "lan", wide: { x: 14, y: 14, w: 430, h: 236 }, narrow: { x: 8, y: 8, w: 324, h: 372 } },
  { label: "Inside the company", tone: "lan2", wide: { x: 14, y: 262, w: 600, h: 96 }, narrow: { x: 8, y: 396, w: 150, h: 110 } },
];

const flows: MapFlow[] = [
  { path: ["laptop", "switch", "router"], color: COLORS.green, label: "fe80:: link-local: never leaves the link", at: 0 },
  { path: ["laptop", "switch", "router", "internet"], color: COLORS.green, at: 2.8, drop: true, count: 1 },
  { path: ["laptop", "switch", "router", "files"], color: COLORS.blue, label: "fd00:: unique local: inside only", at: 5.2 },
  { path: ["laptop", "switch", "router", "internet"], color: COLORS.violet, label: "2001:db8:: global: reaches the internet", at: 8.4 },
];

const tables: MapTable[] = [
  {
    node: "laptop",
    title: "Laptop's addresses",
    place: "right",
    width: 190,
    shift: { x: 30, y: -40 },
    narrowShift: { x: 36, y: -24 },
    rows: [{ text: "fe80::5a1c:2f9e" }, { text: "fd00:10::57" }, { text: "2001:db8:10::57" }],
  },
];

export function Ipv6AddressTypes() {
  return (
    <NetworkMap
      title="One interface, several IPv6 addresses"
      description="A laptop has three IPv6 addresses. Its fe80 link-local address reaches the router on the same link, but the router never forwards it further. Its fd00 unique local address reaches a file server inside the company. Its 2001:db8 global address reaches the internet."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tables={tables}
      size={{ wide: [640, 372], narrow: [340, 520] }}
    />
  );
}
