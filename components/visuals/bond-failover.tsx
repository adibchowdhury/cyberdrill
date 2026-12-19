"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A server with bond0 made of two ports, each cabled to a different switch.
// Traffic uses port 1. The cable is pulled and traffic moves to port 2.
const nodes: MapNode[] = [
  { id: "srv", glyph: "server", label: "Server", detail: "bond0 10.0.0.20", mono: true, wide: { x: 110, y: 190 }, narrow: { x: 170, y: 330 } },
  { id: "sw1", glyph: "switch", label: "Switch A", wide: { x: 360, y: 90 }, narrow: { x: 80, y: 200 } },
  { id: "sw2", glyph: "switch", label: "Switch B", wide: { x: 360, y: 290 }, narrow: { x: 260, y: 200 } },
  { id: "net", glyph: "router", label: "Network", wide: { x: 610, y: 190 }, narrow: { x: 170, y: 60 } },
];

const links: MapLink[] = [
  { from: "srv", to: "sw1", label: "port 1" },
  { from: "srv", to: "sw2", label: "port 2" },
  { from: "sw1", to: "net" },
  { from: "sw2", to: "net" },
];

const zones: MapZone[] = [
  { label: "Two switches", tone: "lan", wide: { x: 250, y: 14, w: 220, h: 344 }, narrow: { x: 8, y: 140, w: 324, h: 130 } },
  { label: "Rest of the network", tone: "internet", wide: { x: 530, y: 14, w: 176, h: 344 }, narrow: { x: 8, y: 8, w: 324, h: 100 } },
];

const traffic = { color: COLORS.orange, label: "Server traffic", speed: 210 };

const flows: MapFlow[] = [
  { path: ["srv", "sw1", "net"], at: 0.3, count: 3, gap: 1.1, roundTrip: true, ...traffic },
  // The cable to switch A has been pulled: this packet is lost before failover.
  { path: ["srv", "sw1"], at: 5.2, drop: true, ...traffic },
  { path: ["srv", "sw2", "net"], at: 7.6, count: 3, gap: 1.1, roundTrip: true, ...traffic },
];

const tags: MapTag[] = [
  { node: "sw1", text: "Active port", place: "right", color: COLORS.green, to: 4.4, only: "wide" },
  { node: "sw1", text: "Link down", place: "right", color: COLORS.red, from: 4.4, only: "wide" },
  { node: "sw2", text: "Standby", place: "right", color: COLORS.amber, to: 6.8, only: "wide" },
  { node: "sw2", text: "Now active", place: "right", color: COLORS.green, from: 6.8, only: "wide" },
  { node: "sw1", text: "Active port", place: "above", color: COLORS.green, to: 4.4, only: "narrow" },
  { node: "sw1", text: "Link down", place: "above", color: COLORS.red, from: 4.4, only: "narrow" },
  { node: "sw2", text: "Standby", place: "above", color: COLORS.amber, to: 6.8, only: "narrow" },
  { node: "sw2", text: "Now active", place: "above", color: COLORS.green, from: 6.8, only: "narrow" },
];

export function BondFailover() {
  return (
    <NetworkMap
      title="Bond failover: traffic moves to the other cable"
      description="A server has a bonded interface made of two ports, each cabled to a different switch. In active-backup mode all traffic uses port 1. The cable to switch A is pulled, one packet is lost, and the bond makes port 2 active within the link-check interval. Traffic then flows through switch B."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={13.6}
      size={{ wide: [720, 372], narrow: [340, 396] }}
    />
  );
}
