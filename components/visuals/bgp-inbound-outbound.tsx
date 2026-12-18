"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A company edge with two ISPs. Both directions start on ISP B, then policy moves them to ISP A:
// LOCAL_PREF for outbound traffic, AS-path prepending for inbound traffic.
const nodes: MapNode[] = [
  { id: "pc", glyph: "host", label: "Office PC", wide: { x: 70, y: 160 }, narrow: { x: 70, y: 470 } },
  { id: "edge", glyph: "router", label: "Edge router", detail: "AS 64500", wide: { x: 230, y: 160 }, narrow: { x: 170, y: 365 } },
  { id: "a", glyph: "router", label: "ISP A", wide: { x: 440, y: 70 }, narrow: { x: 70, y: 225 } },
  { id: "b", glyph: "router", label: "ISP B", wide: { x: 440, y: 250 }, narrow: { x: 270, y: 225 } },
  { id: "web", glyph: "server", label: "Web server", detail: "198.51.100.10", wide: { x: 660, y: 160 }, narrow: { x: 170, y: 70 } },
];

const links: MapLink[] = [
  { from: "pc", to: "edge" },
  { from: "edge", to: "a", kind: "wan" },
  { from: "edge", to: "b", kind: "wan" },
  { from: "a", to: "web", kind: "wan" },
  { from: "b", to: "web", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "Company", tone: "lan", wide: { x: 12, y: 8, w: 270, h: 304 }, narrow: { x: 8, y: 304, w: 324, h: 216 } },
  { label: "Internet", tone: "internet", wide: { x: 340, y: 8, w: 400, h: 304 }, narrow: { x: 8, y: 6, w: 324, h: 288 } },
];

const flows: MapFlow[] = [
  // Before the policy: both directions use ISP B.
  { path: ["pc", "edge", "b", "web"], at: 0, color: COLORS.blue, label: "Outbound traffic", speed: 170 },
  { path: ["web", "b", "edge", "pc"], at: 1.4, color: COLORS.green, label: "Inbound traffic", speed: 170 },
  // After the policy: both directions use ISP A.
  { path: ["pc", "edge", "a", "web"], at: 6.5, color: COLORS.blue, label: "Outbound traffic", speed: 170 },
  { path: ["web", "a", "edge", "pc"], at: 7.9, color: COLORS.green, label: "Inbound traffic", speed: 170 },
];

const tags: MapTag[] = [
  { node: "a", text: "LOCAL_PREF 200", place: "above", color: COLORS.blue, from: 4.6, shift: { x: 45, y: 0 } },
  { node: "b", text: "Prepend x3", place: "below", color: COLORS.amber, from: 4.6 },
];

export function BgpInboundOutbound() {
  return (
    <NetworkMap
      title="Steering traffic between two ISPs"
      description="A company edge router connects to two ISPs. At first outbound and inbound traffic both use ISP B. Raising local preference on routes from ISP A moves outbound traffic to ISP A, and prepending the company's AS number toward ISP B makes inbound traffic arrive through ISP A."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={11.5}
      size={{ wide: [750, 320], narrow: [340, 530] }}
    />
  );
}
