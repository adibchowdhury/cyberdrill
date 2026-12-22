"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A Windows server with two adapters: one default route, plus a static route for a second network.
const nodes: MapNode[] = [
  { id: "srv", glyph: "server", label: "Windows Server", detail: "10.20.30.5 / 10.60.0.5", mono: true, wide: { x: 90, y: 175 }, narrow: { x: 170, y: 70 } },
  { id: "swA", glyph: "switch", label: "Switch", wide: { x: 240, y: 90 }, narrow: { x: 70, y: 170 } },
  { id: "swB", glyph: "switch", label: "Switch", wide: { x: 240, y: 260 }, narrow: { x: 270, y: 170 } },
  { id: "gw", glyph: "router", label: "Default gateway", detail: "10.20.30.1", mono: true, wide: { x: 410, y: 90 }, narrow: { x: 70, y: 290 } },
  { id: "rt", glyph: "router", label: "Router", detail: "10.60.0.254", mono: true, wide: { x: 410, y: 260 }, narrow: { x: 270, y: 290 } },
  { id: "internet", glyph: "cloud", label: "Internet", wide: { x: 600, y: 90 }, narrow: { x: 70, y: 430 } },
  { id: "branch", glyph: "server", label: "Branch network", detail: "10.50.0.0/16", mono: true, wide: { x: 600, y: 260 }, narrow: { x: 270, y: 430 } },
];

const links: MapLink[] = [
  { from: "srv", to: "swA" },
  { from: "srv", to: "swB" },
  { from: "swA", to: "gw" },
  { from: "swB", to: "rt" },
  { from: "gw", to: "internet", kind: "wan" },
  { from: "rt", to: "branch", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "Server networks", tone: "lan", wide: { x: 14, y: 14, w: 330, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 346 } },
];

const flows: MapFlow[] = [
  { path: ["srv", "swA", "gw", "internet"], color: COLORS.blue, label: "Default route 0.0.0.0/0", at: 0, roundTrip: true },
  { path: ["srv", "swB", "rt", "branch"], color: COLORS.green, label: "Static route 10.50.0.0/16", at: 4.5, roundTrip: true },
];

const tags: MapTag[] = [
  { node: "srv", text: "Not in table: default", mono: true, color: COLORS.blue, place: "below", from: 0, to: 4.2 },
  { node: "srv", text: "10.50.0.0/16: static", mono: true, color: COLORS.green, place: "below", from: 4.5, to: 9 },
];

export function WindowsStaticRoute() {
  return (
    <NetworkMap
      title="One default gateway, one static route"
      description="A Windows server has two adapters but only one default gateway, 10.20.30.1. Traffic for the internet matches no specific route, so it takes the default route to that gateway. Traffic for the branch network 10.50.0.0/16 matches a static route, so it goes through the router at 10.60.0.254 on the second adapter instead."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [724, 360], narrow: [340, 520] }}
    />
  );
}
