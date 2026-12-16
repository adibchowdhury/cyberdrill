"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Lab machines talk to each other on a host-only virtual switch and an analyst machine captures a copy of the traffic.
// A packet aimed at the home network goes nowhere, because the lab network has no route out.
const nodes: MapNode[] = [
  { id: "win", glyph: "laptop", label: "Windows VM", detail: "192.168.56.10", mono: true, wide: { x: 100, y: 84 }, narrow: { x: 70, y: 66 } },
  { id: "linux", glyph: "server", label: "Linux VM", detail: "192.168.56.20", mono: true, wide: { x: 100, y: 276 }, narrow: { x: 270, y: 66 } },
  { id: "switch", glyph: "switch", label: "Virtual switch", detail: "host-only", wide: { x: 270, y: 180 }, narrow: { x: 170, y: 190 } },
  { id: "analyst", glyph: "laptop", label: "Analyst VM", detail: "Wireshark", wide: { x: 400, y: 84 }, narrow: { x: 70, y: 312 } },
  { id: "edge", glyph: "router", label: "", hidden: true, wide: { x: 494, y: 180 }, narrow: { x: 170, y: 322 } },
  { id: "home", glyph: "router", label: "Home router", detail: "real devices", wide: { x: 598, y: 180 }, narrow: { x: 170, y: 466 } },
];

const links: MapLink[] = [
  { from: "win", to: "switch" },
  { from: "linux", to: "switch" },
  { from: "analyst", to: "switch" },
  { from: "switch", to: "edge" },
  { from: "edge", to: "home" },
];

const zones: MapZone[] = [
  { label: "Lab: no route out", tone: "lan2", wide: { x: 14, y: 14, w: 470, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 392 } },
  { label: "Your home network", tone: "internet", wide: { x: 516, y: 90, w: 170, h: 180 }, narrow: { x: 8, y: 420, w: 324, h: 112 } },
];

const lab = { color: COLORS.green, label: "Lab traffic" };
const capture = { color: COLORS.blue, label: "Copy captured for analysis" };
const blocked = { color: COLORS.red, label: "Blocked: lab is isolated" };

const flows: MapFlow[] = [
  { path: ["win", "switch", "linux"], at: 0, speed: 170, roundTrip: true, ...lab },
  { path: ["switch", "analyst"], at: 1.6, speed: 170, quiet: true, ...capture },
  { path: ["win", "switch", "edge"], at: 8, speed: 170, drop: true, ...blocked },
];

const tags: MapTag[] = [
  { node: "analyst", text: "Packets recorded", color: COLORS.blue, place: "right", from: 3, to: 8, only: "wide" },
  { node: "analyst", text: "Packets recorded", color: COLORS.blue, place: "below", from: 3, to: 8, only: "narrow" },
  { node: "home", text: "Never reached", color: COLORS.red, place: "above", from: 10.5, to: 15.6, only: "wide" },
  { node: "home", text: "Never reached", color: COLORS.red, place: "right", from: 10.5, to: 15.6, only: "narrow" },
];

export function IsolatedLab() {
  return (
    <NetworkMap
      title="An isolated security lab"
      description="Two lab virtual machines exchange traffic through a host-only virtual switch while an analyst machine records a copy with Wireshark. A packet from the Windows machine aimed at the home network is stopped, because the lab has no route out."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={16}
      size={{ wide: [700, 360], narrow: [340, 540] }}
    />
  );
}
