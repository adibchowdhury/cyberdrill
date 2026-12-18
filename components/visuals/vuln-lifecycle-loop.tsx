"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Cybersecurity module 47, lesson 3: discover, prioritise, remediate, verify, on a loop.
const nodes: MapNode[] = [
  { id: "scanner", glyph: "server", label: "Scanner", detail: "10.0.5.10", mono: true, wide: { x: 90, y: 110 }, narrow: { x: 70, y: 70 } },
  { id: "tickets", glyph: "controller", label: "Ticket queue", detail: "ranked by risk", wide: { x: 90, y: 300 }, narrow: { x: 270, y: 70 } },
  { id: "patch", glyph: "server", label: "Patch system", detail: "10.0.5.20", mono: true, wide: { x: 340, y: 380 }, narrow: { x: 270, y: 395 } },
  { id: "s1", glyph: "server", label: "Web-01", detail: "10.0.30.11", mono: true, wide: { x: 450, y: 70 }, narrow: { x: 70, y: 215 } },
  { id: "s2", glyph: "server", label: "App-01", detail: "10.0.30.12", mono: true, wide: { x: 450, y: 190 }, narrow: { x: 170, y: 215 } },
  { id: "s3", glyph: "server", label: "DB-01", detail: "10.0.30.13", mono: true, wide: { x: 450, y: 310 }, narrow: { x: 270, y: 215 } },
];

const links: MapLink[] = [
  { from: "scanner", to: "s1" },
  { from: "scanner", to: "s2" },
  { from: "scanner", to: "s3" },
  { from: "scanner", to: "tickets" },
  { from: "tickets", to: "patch" },
  { from: "patch", to: "s3" },
];

const zones: MapZone[] = [
  { label: "Security tools", tone: "lan", wide: { x: 14, y: 14, w: 250, h: 330 }, narrow: { x: 8, y: 8, w: 324, h: 130 } },
  { label: "Server rack", tone: "lan2", wide: { x: 360, y: 14, w: 200, h: 390 }, narrow: { x: 8, y: 160, w: 324, h: 130 } },
  { label: "Change window", tone: "wan", wide: { x: 14, y: 355, w: 230, h: 55 }, narrow: { x: 8, y: 315, w: 324, h: 130 } },
];

const flows: MapFlow[] = [
  { path: ["scanner", "s1"], color: COLORS.blue, label: "Scan and rescan", at: 0, roundTrip: true, speed: 140 },
  { path: ["scanner", "s2"], color: COLORS.blue, label: "Scan and rescan", at: 0.4, roundTrip: true, speed: 140 },
  { path: ["scanner", "s3"], color: COLORS.blue, label: "Scan and rescan", at: 0.8, roundTrip: true, speed: 140 },
  { path: ["scanner", "tickets"], color: COLORS.amber, label: "Findings to tickets", at: 4, speed: 130, count: 2, gap: 0.6 },
  { path: ["tickets", "patch", "s3"], color: COLORS.green, label: "Patch deployed", at: 7, speed: 130 },
  { path: ["scanner", "s3"], color: COLORS.blue, label: "Scan and rescan", at: 11, roundTrip: true, speed: 140 },
];

const tags: MapTag[] = [
  { node: "s1", text: "Missing patch", color: COLORS.red, place: "right", from: 2.5, to: 11 },
  { node: "s2", text: "Not exposed", color: COLORS.amber, place: "right", from: 2.5, to: 11 },
  { node: "s3", text: "Exploited in the wild", color: COLORS.red, place: "right", from: 2.5, to: 10, shift: { x: 0, y: 0 } },
  { node: "s3", text: "Rescan: clean", color: COLORS.green, place: "right", from: 12.5, to: 15.5 },
  { node: "tickets", text: "1. DB-01", color: COLORS.amber, place: "below", from: 5.5, to: 11, narrowShift: { x: 0, y: 0 } },
];

export function VulnLifecycleLoop() {
  return (
    <NetworkMap
      title="Scan, rank, patch, rescan"
      description="A scanner sweeps three servers in a rack and finds weaknesses. The findings flow into a ticket queue ranked by risk, with the exposed, actively exploited database server first. A patch is deployed to it, and a rescan then shows the server clean."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={16}
      size={{ wide: [740, 420], narrow: [340, 460] }}
    />
  );
}
