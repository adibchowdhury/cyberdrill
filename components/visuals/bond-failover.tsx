"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Linux module 34, lesson 1: an active-backup bond moves traffic to the second port when a cable fails.
const nodes: MapNode[] = [
  { id: "srv", glyph: "server", label: "Server bond0", detail: "192.168.10.30", mono: true, wide: { x: 110, y: 165 }, narrow: { x: 170, y: 55 } },
  { id: "sw1", glyph: "switch", label: "Switch A", wide: { x: 340, y: 65 }, narrow: { x: 80, y: 205 } },
  { id: "sw2", glyph: "switch", label: "Switch B", wide: { x: 340, y: 265 }, narrow: { x: 260, y: 205 } },
  { id: "gw", glyph: "router", label: "Gateway", detail: "192.168.10.1", mono: true, wide: { x: 590, y: 165 }, narrow: { x: 170, y: 350 } },
];

const links: MapLink[] = [
  { from: "srv", to: "sw1", label: "ens33" },
  { from: "srv", to: "sw2", label: "ens34" },
  { from: "sw1", to: "gw" },
  { from: "sw2", to: "gw" },
];

const zones: MapZone[] = [
  { label: "Two ports, one address", tone: "closet", wide: { x: 10, y: 95, w: 200, h: 140 }, narrow: { x: 100, y: 8, w: 140, h: 100 } },
  { label: "Redundant switches", tone: "lan", wide: { x: 255, y: 8, w: 170, h: 314 }, narrow: { x: 8, y: 150, w: 324, h: 120 } },
];

const FAIL = 5;
const flows: MapFlow[] = [
  { path: ["srv", "sw1", "gw"], color: COLORS.green, label: "Traffic on the active port", at: 0, speed: 170, roundTrip: true, count: 2, gap: 1.6, quiet: true },
  { path: ["srv", "sw1"], color: COLORS.red, label: "Lost: link is down", at: FAIL + 0.6, speed: 170, drop: true },
  { path: ["srv", "sw2", "gw"], color: COLORS.blue, label: "Traffic after failover", at: FAIL + 2.6, speed: 170, roundTrip: true, count: 3, gap: 1.6, quiet: true },
];

const tags: MapTag[] = [
  { node: "sw1", text: "Active", place: "above", color: COLORS.green, from: 0, to: FAIL, shift: { x: 0, y: 0 } },
  { node: "sw1", text: "Cable pulled", place: "above", color: COLORS.red, from: FAIL, shift: { x: 0, y: 0 } },
  { node: "sw2", text: "Standby", place: "below", color: COLORS.amber, from: 0, to: FAIL + 1.8 },
  { node: "sw2", text: "Now active", place: "below", color: COLORS.green, from: FAIL + 1.8 },
];

export function BondFailover() {
  return (
    <NetworkMap
      title="An active-backup bond survives a failed cable"
      description="A server connects to two switches through two ports joined into one bond. Traffic flows through the active port. When that cable is pulled, the driver notices the link is down and moves traffic to the standby port, and traffic continues through the second switch."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={14}
      size={{ wide: [740, 330], narrow: [340, 420] }}
    />
  );
}
