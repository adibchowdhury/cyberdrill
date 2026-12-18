"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Three attacks meet three different layers; the layer that stops each one also raises an alert.
const nodes: MapNode[] = [
  { id: "attacker", glyph: "cloud", label: "Attacker", detail: "203.0.113.50", mono: true, wide: { x: 80, y: 180 }, narrow: { x: 170, y: 52 } },
  { id: "fw", glyph: "firewall", label: "Firewall", wide: { x: 250, y: 180 }, narrow: { x: 170, y: 196 } },
  { id: "switch", glyph: "switch", label: "Switch", wide: { x: 400, y: 180 }, narrow: { x: 170, y: 290 } },
  { id: "laptop", glyph: "laptop", label: "Staff laptop", wide: { x: 580, y: 62 }, narrow: { x: 62, y: 396 } },
  { id: "server", glyph: "server", label: "Data server", wide: { x: 580, y: 180 }, narrow: { x: 170, y: 396 } },
  { id: "monitor", glyph: "server", label: "Log monitor", wide: { x: 580, y: 298 }, narrow: { x: 278, y: 396 } },
];

const links: MapLink[] = [
  { from: "attacker", to: "fw", kind: "wan" },
  { from: "fw", to: "switch" },
  { from: "switch", to: "laptop" },
  { from: "switch", to: "server" },
  { from: "switch", to: "monitor" },
];

const zones: MapZone[] = [
  { label: "Internet", tone: "internet", wide: { x: 14, y: 100, w: 134, h: 160 }, narrow: { x: 78, y: 10, w: 184, h: 126 } },
  { label: "Office network", tone: "lan", wide: { x: 168, y: 14, w: 520, h: 332 }, narrow: { x: 8, y: 146, w: 324, h: 378 } },
];

const stopped = { color: COLORS.red, label: "Attack stopped by a layer" };
const alert = { color: COLORS.green, label: "Alert sent to the log monitor" };

const flows: MapFlow[] = [
  { path: ["attacker", "fw"], at: 0, drop: true, speed: 170, ...stopped },
  { path: ["fw", "switch", "monitor"], at: 1.6, speed: 170, quiet: true, ...alert },
  { path: ["attacker", "fw", "switch", "laptop"], at: 4.2, drop: true, speed: 170, ...stopped },
  { path: ["laptop", "switch", "monitor"], at: 7.2, speed: 170, quiet: true, ...alert },
  { path: ["attacker", "fw", "switch", "server"], at: 8.4, drop: true, speed: 170, ...stopped },
  { path: ["server", "switch", "monitor"], at: 11.4, speed: 170, quiet: true, ...alert },
];

const tags: MapTag[] = [
  { node: "fw", text: "Port scan blocked", color: COLORS.red, place: "above", from: 0.8, to: 4, narrowShift: { x: 70, y: 36 } },
  { node: "laptop", text: "EDR quarantines it", color: COLORS.red, place: "above", from: 6.4, to: 10, narrowShift: { x: 0, y: 0 } },
  { node: "server", text: "MFA refuses login", color: COLORS.red, place: "above", from: 10.8, to: 14, narrowShift: { x: 0, y: 0 } },
];

export function DefenceInDepth() {
  return (
    <NetworkMap
      title="Defence in depth: one layer fails, the next holds"
      description="An attacker on the internet tries three things in turn. A port scan is blocked by the firewall. A malicious file that reaches a staff laptop is quarantined by endpoint protection. A stolen password is refused by the data server because multi-factor authentication is required. Each layer that stops an attack also sends an alert to the log monitor."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={14.5}
      size={{ wide: [700, 360], narrow: [340, 540] }}
    />
  );
}
