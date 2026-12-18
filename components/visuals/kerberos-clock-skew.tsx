"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A laptop asks the domain controller for a Kerberos ticket. With matching clocks the request is accepted and a ticket returns.
// Then the laptop clock drifts past the 5-minute limit and the same request is refused.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "Laptop", detail: "clock drifts", wide: { x: 100, y: 170 }, narrow: { x: 90, y: 80 } },
  { id: "switch", glyph: "switch", label: "Switch", wide: { x: 340, y: 170 }, narrow: { x: 90, y: 215 } },
  { id: "dc", glyph: "server", label: "Domain controller", detail: "10.0.10.2", mono: true, wide: { x: 580, y: 170 }, narrow: { x: 90, y: 350 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "switch" },
  { from: "switch", to: "dc" },
];

const zones: MapZone[] = [
  { label: "corp.example.com domain", tone: "lan", wide: { x: 14, y: 30, w: 672, h: 285 }, narrow: { x: 8, y: 8, w: 324, h: 440 } },
];

const flows: MapFlow[] = [
  { path: ["laptop", "switch", "dc"], at: 0.5, speed: 190, text: "1", color: COLORS.amber, label: "Ticket request with a timestamp" },
  { path: ["dc", "switch", "laptop"], at: 3.2, speed: 190, text: "2", color: COLORS.green, label: "Ticket granted" },
  { path: ["laptop", "switch", "dc"], at: 8.4, speed: 190, text: "1", drop: true, color: COLORS.red, label: "Same request, clock 7 minutes off" },
];

const tags: MapTag[] = [
  { node: "laptop", text: "Clock 10:00:02", mono: true, color: COLORS.amber, place: "above", from: 0, to: 6.5 },
  { node: "laptop", text: "Clock 10:07:09", mono: true, color: COLORS.red, place: "above", from: 6.8, to: 15 },
  { node: "dc", text: "Clock 10:00:00", mono: true, color: COLORS.blue, place: "above", from: 0, to: 15 },
  { node: "dc", text: "Within 5 min: accepted", color: COLORS.green, place: "below", from: 1.4, to: 4.6 },
  { node: "dc", text: "7 min off: KRB_AP_ERR_SKEW", mono: true, color: COLORS.red, place: "below", from: 10.4, to: 15 },
];

export function KerberosClockSkew() {
  return (
    <NetworkMap
      title="Kerberos and clock skew"
      description="A laptop sends a Kerberos ticket request stamped with its clock time. While its clock is within five minutes of the domain controller's, the request is accepted and a ticket comes back. After the laptop clock drifts seven minutes ahead, the same request is refused with a clock skew error and no ticket returns."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={15}
      size={{ wide: [700, 340], narrow: [340, 460] }}
    />
  );
}
