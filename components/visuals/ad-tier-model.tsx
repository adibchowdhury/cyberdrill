"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Three tiers. A Tier 0 admin works only from a privileged access workstation (PAW); a Tier 0 logon to a workstation is denied.
const nodes: MapNode[] = [
  { id: "paw", glyph: "laptop", label: "PAW", detail: "Tier 0 admin", wide: { x: 90, y: 100 }, narrow: { x: 80, y: 82 } },
  { id: "dc", glyph: "server", label: "Domain controller", wide: { x: 280, y: 100 }, narrow: { x: 250, y: 82 } },
  { id: "app", glyph: "server", label: "App server", wide: { x: 540, y: 100 }, narrow: { x: 270, y: 232 } },
  { id: "ws", glyph: "laptop", label: "Workstation", wide: { x: 400, y: 262 }, narrow: { x: 170, y: 358 } },
];

const links: MapLink[] = [
  { from: "paw", to: "dc" },
  { from: "dc", to: "app" },
  { from: "paw", to: "ws" },
  { from: "ws", to: "app" },
];

const zones: MapZone[] = [
  { label: "Tier 0: domain controllers, PKI", tone: "wan", wide: { x: 14, y: 30, w: 400, h: 125 }, narrow: { x: 8, y: 8, w: 324, h: 140 } },
  { label: "Tier 1: servers", tone: "lan", wide: { x: 426, y: 30, w: 260, h: 125 }, narrow: { x: 8, y: 160, w: 324, h: 130 } },
  { label: "Tier 2: workstations", tone: "lan2", wide: { x: 14, y: 175, w: 672, h: 145 }, narrow: { x: 8, y: 302, w: 324, h: 145 } },
];

const flows: MapFlow[] = [
  { path: ["paw", "dc"], at: 0, speed: 150, text: "T0", color: COLORS.green, label: "Tier 0 admin on the PAW", count: 3, gap: 1.2, roundTrip: true },
  { path: ["ws", "app"], at: 1, speed: 150, text: "U", color: COLORS.blue, label: "Users reach servers", count: 3, gap: 1.6 },
  { path: ["paw", "ws"], at: 6.5, speed: 150, text: "T0", color: COLORS.red, label: "Tier 0 logon to a workstation", drop: true },
];

const tags: MapTag[] = [
  { node: "paw", text: "Credentials stay here", color: COLORS.green, from: 0, to: 6, place: "above" },
  { node: "ws", text: "Tier 0 logon denied", color: COLORS.red, from: 8.4, to: 13.6, place: "below" },
];

export function AdTierModel() {
  return (
    <NetworkMap
      title="Administrative tiers keep Tier 0 credentials safe"
      description="Tier 0 holds domain controllers, Tier 1 holds servers and Tier 2 holds workstations. A Tier 0 administrator works from a privileged access workstation, so the credentials stay in Tier 0. An attempt to sign in to an ordinary workstation with a Tier 0 account is denied."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={14}
      size={{ wide: [700, 340], narrow: [340, 460] }}
    />
  );
}
