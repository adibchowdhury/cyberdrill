"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// The first half: a flat network, where one compromised PC reaches the server and the camera.
// The second half: the same network with segments and east-west firewall rules, so the same attempts are blocked.
const nodes: MapNode[] = [
  { id: "pc1", glyph: "laptop", label: "Infected PC", detail: "10.0.10.21", mono: true, wide: { x: 70, y: 100 }, narrow: { x: 70, y: 70 } },
  { id: "pc2", glyph: "laptop", label: "Office PC", detail: "10.0.10.22", mono: true, wide: { x: 70, y: 270 }, narrow: { x: 270, y: 70 } },
  { id: "switch", glyph: "switch", label: "Switch", wide: { x: 230, y: 185 }, narrow: { x: 170, y: 120 } },
  { id: "fw", glyph: "firewall", label: "Firewall", wide: { x: 390, y: 185 }, narrow: { x: 170, y: 250 } },
  { id: "server", glyph: "server", label: "File server", detail: "10.0.20.5", mono: true, wide: { x: 585, y: 90 }, narrow: { x: 80, y: 360 } },
  { id: "camera", glyph: "camera", label: "IP camera", detail: "10.0.30.8", mono: true, wide: { x: 585, y: 275 }, narrow: { x: 260, y: 360 } },
];

const links: MapLink[] = [
  { from: "pc1", to: "switch" },
  { from: "pc2", to: "switch" },
  { from: "switch", to: "fw" },
  { from: "fw", to: "server" },
  { from: "fw", to: "camera" },
];

const zones: MapZone[] = [
  { label: "Users", tone: "lan", wide: { x: 14, y: 14, w: 300, h: 346 }, narrow: { x: 8, y: 8, w: 324, h: 190 } },
  { label: "Firewall", tone: "closet", wide: { x: 336, y: 14, w: 110, h: 346 }, narrow: { x: 8, y: 208, w: 324, h: 90 } },
  { label: "Servers", tone: "lan2", wide: { x: 470, y: 14, w: 216, h: 168 }, narrow: { x: 8, y: 308, w: 160, h: 122 } },
  { label: "Cameras", tone: "internet", wide: { x: 470, y: 192, w: 216, h: 168 }, narrow: { x: 172, y: 308, w: 160, h: 122 } },
];

const spread = { color: COLORS.red, label: "Attacker moving between hosts" };
const allowed = { color: COLORS.green, label: "Allowed: office PC to file server" };

const flows: MapFlow[] = [
  { path: ["pc2", "switch", "fw", "server"], roundTrip: true, at: 0, speed: 170, ...allowed },
  { path: ["pc1", "switch", "fw", "server"], at: 1, speed: 170, ...spread },
  { path: ["pc1", "switch", "fw", "camera"], at: 3, speed: 170, ...spread },
  { path: ["pc2", "switch", "fw", "server"], roundTrip: true, at: 7.5, speed: 170, ...allowed },
  { path: ["pc1", "switch", "fw", "server"], drop: true, at: 9, speed: 170, ...spread },
  { path: ["pc1", "switch", "fw", "camera"], drop: true, at: 11, speed: 170, ...spread },
];

const tags: MapTag[] = [
  { node: "fw", text: "Flat: allow all", color: COLORS.amber, place: "above", from: 0, to: 7, shift: { x: 0, y: -4 }, narrowShift: { x: 0, y: 0 } },
  { node: "fw", text: "Segmented: deny east-west", color: COLORS.green, place: "above", from: 7.5, to: 15, shift: { x: 0, y: -4 }, narrowShift: { x: 0, y: 0 } },
];

export function FlatVsSegmented() {
  return (
    <NetworkMap
      title="A flat network and a segmented one"
      description="On a flat network a compromised PC can send traffic through the switch and firewall to both the file server and the camera, so an attacker moves sideways between hosts. After the network is split into segments with firewall rules between them, the same attempts are blocked at the firewall, while an office PC can still reach the file server it needs."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={15}
      size={{ wide: [700, 374], narrow: [340, 440] }}
    />
  );
}
