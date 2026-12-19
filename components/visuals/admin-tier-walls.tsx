"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Tiered administration: an admin account used from an ordinary workstation is blocked from Tier 1 and Tier 0.
// The same admin working from a privileged access workstation (PAW) reaches the domain controller.
const nodes: MapNode[] = [
  { id: "ws", glyph: "laptop", label: "Office workstation", detail: "10.0.20.45", mono: true, wide: { x: 90, y: 80 }, narrow: { x: 70, y: 70 } },
  { id: "paw", glyph: "laptop", label: "PAW", detail: "10.0.50.10", mono: true, wide: { x: 90, y: 270 }, narrow: { x: 70, y: 386 } },
  { id: "srv", glyph: "server", label: "App server", detail: "10.0.10.30", mono: true, wide: { x: 350, y: 80 }, narrow: { x: 170, y: 170 } },
  { id: "dc", glyph: "server", label: "Domain controller", detail: "10.0.0.5", mono: true, wide: { x: 610, y: 190 }, narrow: { x: 250, y: 300 } },
];

const links: MapLink[] = [
  { from: "ws", to: "srv" },
  { from: "srv", to: "dc" },
  { from: "paw", to: "dc" },
];

const zones: MapZone[] = [
  { label: "Tier 2: workstations", tone: "lan", wide: { x: 14, y: 14, w: 160, h: 166 }, narrow: { x: 8, y: 8, w: 324, h: 112 } },
  { label: "Privileged access", tone: "lan2", wide: { x: 14, y: 196, w: 160, h: 164 }, narrow: { x: 8, y: 340, w: 324, h: 108 } },
  { label: "Tier 1: servers", tone: "wan", wide: { x: 240, y: 14, w: 220, h: 166 }, narrow: { x: 8, y: 128, w: 324, h: 112 } },
  { label: "Tier 0: identity", tone: "internet", wide: { x: 500, y: 14, w: 196, h: 346 }, narrow: { x: 8, y: 248, w: 324, h: 84 } },
];

const normal = { color: COLORS.blue, label: "Admin account on a workstation" };
const blocked = { color: COLORS.red, label: "Blocked by the tier wall" };
const allowed = { color: COLORS.green, label: "Admin account on the PAW" };

const flows: MapFlow[] = [
  { path: ["ws", "srv"], at: 0, drop: true, speed: 170, ...blocked },
  { path: ["ws", "srv", "dc"], at: 3, drop: true, speed: 170, ...normal },
  { path: ["paw", "dc"], at: 7, roundTrip: true, speed: 170, ...allowed },
];

const tags: MapTag[] = [
  { node: "srv", text: "Deny logon", place: "above", color: COLORS.red, from: 1.2, to: 6, narrowShift: { x: 90, y: 0 } },
  { node: "dc", text: "Admin sign-in allowed", place: "below", color: COLORS.green, from: 8.5, to: 15, narrowShift: { x: -20, y: 0 } },
];

export function AdminTierWalls() {
  return (
    <NetworkMap
      title="Tier walls and the privileged access workstation"
      description="Four zones: office workstations (Tier 2), a privileged access workstation, application servers (Tier 1) and the domain controller (Tier 0). An admin account used from an ordinary workstation is refused when it tries to reach a server or the domain controller, because the tier wall denies the logon. The same admin working from the privileged access workstation reaches the domain controller and the reply returns."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={14}
      size={{ wide: [710, 374], narrow: [340, 462] }}
    />
  );
}
