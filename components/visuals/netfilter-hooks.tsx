"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Linux module 33, lesson 4: a packet crosses the netfilter hooks that nftables chains attach to.
const nodes: MapNode[] = [
  { id: "nicin", glyph: "router", label: "eth0", detail: "packet in", wide: { x: 70, y: 180 }, narrow: { x: 170, y: 50 } },
  { id: "pre", glyph: "firewall", label: "prerouting", wide: { x: 200, y: 180 }, narrow: { x: 170, y: 150 } },
  { id: "inp", glyph: "firewall", label: "input", wide: { x: 360, y: 90 }, narrow: { x: 80, y: 290 } },
  { id: "app", glyph: "server", label: "local service", wide: { x: 520, y: 90 }, narrow: { x: 80, y: 390 } },
  { id: "outp", glyph: "firewall", label: "output", wide: { x: 665, y: 90 }, narrow: { x: 80, y: 490 } },
  { id: "fwd", glyph: "firewall", label: "forward", wide: { x: 360, y: 270 }, narrow: { x: 260, y: 290 } },
  { id: "post", glyph: "firewall", label: "postrouting", wide: { x: 530, y: 270 }, narrow: { x: 260, y: 390 } },
  { id: "nicout", glyph: "router", label: "eth1", detail: "packet out", wide: { x: 670, y: 270 }, narrow: { x: 260, y: 490 } },
];

const links: MapLink[] = [
  { from: "nicin", to: "pre" },
  { from: "pre", to: "inp" },
  { from: "inp", to: "app" },
  { from: "app", to: "outp" },
  { from: "outp", to: "post" },
  { from: "pre", to: "fwd" },
  { from: "fwd", to: "post" },
  { from: "post", to: "nicout" },
];

const zones: MapZone[] = [
  { label: "Packet arrives", tone: "closet", wide: { x: 14, y: 14, w: 250, h: 346 }, narrow: { x: 8, y: 8, w: 324, h: 210 } },
  { label: "For this host", tone: "lan", wide: { x: 290, y: 14, w: 436, h: 150 }, narrow: { x: 8, y: 235, w: 160, h: 320 } },
  { label: "Routed through", tone: "lan2", wide: { x: 290, y: 195, w: 436, h: 165 }, narrow: { x: 172, y: 235, w: 160, h: 320 } },
];

const flows: MapFlow[] = [
  { path: ["nicin", "pre", "inp", "app"], color: COLORS.green, label: "Accepted for this host", at: 0, speed: 130 },
  { path: ["nicin", "pre", "fwd", "post", "nicout"], color: COLORS.blue, label: "Forwarded to another network", at: 5, speed: 130 },
  { path: ["nicin", "pre", "inp"], color: COLORS.red, label: "Dropped by a rule", at: 11, speed: 130, drop: true },
  { path: ["app", "outp", "post", "nicout"], color: COLORS.amber, label: "Sent by this host", at: 15.5, speed: 130 },
];

const tags: MapTag[] = [
  { node: "pre", text: "DNAT here", place: "above", color: COLORS.violet, from: 0, to: 20 },
  { node: "post", text: "SNAT here", place: "above", color: COLORS.violet, from: 0, to: 20, shift: { x: -32, y: 0 } },
];

export function NetfilterHooks() {
  return (
    <NetworkMap
      title="A packet crosses the netfilter hooks"
      description="A packet arrives on a network card and crosses the prerouting hook, then a routing decision. Packets for this host cross the input hook and reach a local service, or are dropped by a rule. Packets for another network cross the forward and postrouting hooks and leave. Packets the host creates cross the output and postrouting hooks."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={21}
      size={{ wide: [740, 372], narrow: [340, 570] }}
    />
  );
}
