"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A client walks away from AP 1 towards AP 2. The roam is quick with 802.11r and slow with a full 802.1X login.
const nodes: MapNode[] = [
  { id: "client", glyph: "laptop", label: "Handset", wide: { x: 70, y: 160 }, narrow: { x: 170, y: 450 } },
  { id: "ap1", glyph: "ap", label: "AP 1", wide: { x: 250, y: 75 }, narrow: { x: 80, y: 350 } },
  { id: "ap2", glyph: "ap", label: "AP 2", wide: { x: 250, y: 245 }, narrow: { x: 260, y: 350 } },
  { id: "ctrl", glyph: "router", label: "Controller", wide: { x: 450, y: 160 }, narrow: { x: 170, y: 190 } },
  { id: "radius", glyph: "server", label: "RADIUS", wide: { x: 650, y: 160 }, narrow: { x: 170, y: 65 } },
];

const links: MapLink[] = [
  { from: "client", to: "ap1", kind: "wireless" },
  { from: "client", to: "ap2", kind: "wireless" },
  { from: "ap1", to: "ctrl" },
  { from: "ap2", to: "ctrl" },
  { from: "ctrl", to: "radius" },
];

const zones: MapZone[] = [
  { label: "Wireless", tone: "lan", wide: { x: 12, y: 8, w: 330, h: 304 }, narrow: { x: 8, y: 270, w: 324, h: 252 } },
  { label: "Wired core", tone: "lan2", wide: { x: 372, y: 8, w: 368, h: 304 }, narrow: { x: 8, y: 6, w: 324, h: 244 } },
];

const flows: MapFlow[] = [
  { path: ["client", "ap1"], at: 0, roundTrip: true, count: 2, gap: 0.8, color: COLORS.blue, label: "Call traffic" },
  { path: ["client", "ap2"], at: 3.2, color: COLORS.pink, label: "Reassociate", speed: 150 },
  { path: ["ap2", "ctrl"], at: 4.4, roundTrip: true, color: COLORS.green, label: "802.11r: keys ready", speed: 260 },
  { path: ["client", "ap2"], at: 6.6, roundTrip: true, color: COLORS.blue, label: "Call traffic", speed: 260 },
  { path: ["ap2", "ctrl", "radius"], at: 8.4, roundTrip: true, color: COLORS.amber, label: "No 802.11r: 802.1X login", speed: 90 },
];

const tags: MapTag[] = [
  { node: "ap1", text: "-78 dBm", place: "above", color: COLORS.red, from: 1.4, to: 8 },
  { node: "ap2", text: "-52 dBm", place: "below", color: COLORS.green, from: 1.4, to: 8 },
  { node: "ctrl", text: "milliseconds", place: "above", color: COLORS.green, from: 4.8, to: 8 },
  { node: "radius", text: "Full login, call drops", place: "below", color: COLORS.amber, from: 9, narrowShift: { x: 0, y: 0 } },
];

export function WifiRoaming80211r() {
  return (
    <NetworkMap
      title="Roaming from AP 1 to AP 2"
      description="A handset on a call moves away from AP 1, where its signal falls to -78 dBm, towards AP 2 at -52 dBm. With 802.11r the keys are already prepared and the roam finishes in milliseconds. Without it, the handset repeats a full 802.1X login against the RADIUS server and the call drops."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={14}
      size={{ wide: [750, 320], narrow: [340, 530] }}
    />
  );
}
