"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapZone } from "@/components/visuals/network-map";

// An office network at work: the four things lesson 1 says networks are for.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "Laptop", wide: { x: 62, y: 78 }, narrow: { x: 50, y: 492 } },
  { id: "phone", glyph: "phone", label: "Phone", wide: { x: 62, y: 286 }, narrow: { x: 140, y: 492 } },
  { id: "ap", glyph: "ap", label: "Wi-Fi", wide: { x: 120, y: 182 }, narrow: { x: 95, y: 398 } },
  { id: "switch", glyph: "switch", label: "Switch", wide: { x: 240, y: 182 }, narrow: { x: 200, y: 398 } },
  { id: "pc", glyph: "host", label: "Desktop PC", wide: { x: 240, y: 62 }, narrow: { x: 290, y: 398 } },
  { id: "printer", glyph: "printer", label: "Printer", wide: { x: 240, y: 302 }, narrow: { x: 290, y: 492 } },
  { id: "files", glyph: "server", label: "File server", wide: { x: 362, y: 292 }, narrow: { x: 290, y: 304 } },
  { id: "router", glyph: "router", label: "Router", wide: { x: 362, y: 182 }, narrow: { x: 200, y: 304 } },
  { id: "firewall", glyph: "firewall", label: "Firewall", wide: { x: 480, y: 182 }, narrow: { x: 200, y: 214 } },
  { id: "internet", glyph: "cloud", label: "Internet", wide: { x: 590, y: 182 }, narrow: { x: 200, y: 128 } },
  { id: "web", glyph: "server", label: "Website", wide: { x: 676, y: 78 }, narrow: { x: 90, y: 52 } },
  { id: "call", glyph: "server", label: "Video call", wide: { x: 676, y: 286 }, narrow: { x: 286, y: 52 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "ap", kind: "wireless" },
  { from: "phone", to: "ap", kind: "wireless" },
  { from: "ap", to: "switch" },
  { from: "pc", to: "switch" },
  { from: "printer", to: "switch" },
  { from: "files", to: "switch" },
  { from: "switch", to: "router" },
  { from: "router", to: "firewall" },
  { from: "firewall", to: "internet" },
  { from: "internet", to: "web" },
  { from: "internet", to: "call" },
];

const zones: MapZone[] = [
  { label: "Office network", tone: "lan", wide: { x: 14, y: 14, w: 406, h: 336 }, narrow: { x: 8, y: 262, w: 324, h: 270 } },
  { label: "Internet", tone: "internet", wide: { x: 536, y: 14, w: 196, h: 336 }, narrow: { x: 8, y: 8, w: 324, h: 160 } },
];

const flows: MapFlow[] = [
  { path: ["laptop", "ap", "switch", "router", "firewall", "internet", "web"], roundTrip: true, speed: 210, color: COLORS.blue, label: "Opening a website", at: 0 },
  { path: ["pc", "switch", "printer"], color: COLORS.amber, label: "Printing", at: 1.2, count: 3 },
  { path: ["pc", "switch", "files"], roundTrip: true, color: COLORS.green, label: "Opening a shared file", at: 3 },
  { path: ["phone", "ap", "switch", "router", "firewall", "internet", "call"], roundTrip: true, speed: 210, color: COLORS.pink, label: "A video call", at: 4.2 },
  { path: ["pc", "switch", "printer"], color: COLORS.amber, label: "Printing", at: 7.4, count: 3 },
  { path: ["pc", "switch", "files"], roundTrip: true, color: COLORS.green, label: "Opening a shared file", at: 9 },
];

export function NetworkRequestPath() {
  return (
    <NetworkMap
      title="An office network at work"
      description="An office network: a laptop and phone on Wi-Fi, a desktop PC, a printer and a file server joined by a switch, with a router and firewall leading to the internet. Packets move along the cables as the laptop opens a website, the PC prints and opens a shared file, and the phone makes a video call."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      size={{ wide: [746, 364], narrow: [340, 540] }}
    />
  );
}
