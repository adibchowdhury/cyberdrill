"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A server with a fixed address and the company's own DNS server: a workstation finds it by name every time, and the server uses the gateway to leave the subnet.
const nodes: MapNode[] = [
  { id: "pc", glyph: "laptop", label: "Workstation", detail: "DHCP", wide: { x: 85, y: 60 }, narrow: { x: 60, y: 55 } },
  { id: "sw", glyph: "switch", label: "Switch", wide: { x: 240, y: 190 }, narrow: { x: 170, y: 150 } },
  { id: "dns", glyph: "server", label: "DNS server", detail: "10.0.10.10", mono: true, wide: { x: 85, y: 320 }, narrow: { x: 60, y: 255 } },
  { id: "fs", glyph: "server", label: "HQ-FS01", detail: "10.0.10.21 static", mono: true, wide: { x: 395, y: 60 }, narrow: { x: 280, y: 55 } },
  { id: "gw", glyph: "router", label: "Gateway", detail: "10.0.10.1", mono: true, wide: { x: 395, y: 320 }, narrow: { x: 280, y: 255 } },
  { id: "net", glyph: "cloud", label: "Internet", detail: "Windows Update", wide: { x: 620, y: 320 }, narrow: { x: 170, y: 400 } },
];

const links: MapLink[] = [
  { from: "pc", to: "sw" },
  { from: "dns", to: "sw" },
  { from: "fs", to: "sw" },
  { from: "gw", to: "sw" },
  { from: "gw", to: "net", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "Office subnet 10.0.10.0/24", tone: "lan", wide: { x: 14, y: 8, w: 480, h: 376 }, narrow: { x: 8, y: 8, w: 324, h: 336 } },
  { label: "Internet", tone: "internet", wide: { x: 530, y: 250, w: 180, h: 134 }, narrow: { x: 8, y: 352, w: 324, h: 100 } },
];

const flows: MapFlow[] = [
  { path: ["pc", "sw", "dns"], color: COLORS.amber, label: "Where is HQ-FS01? (DNS question)", at: 0.5, speed: 170 },
  { path: ["dns", "sw", "pc"], color: COLORS.green, label: "10.0.10.21 (DNS answer)", at: 3, speed: 170 },
  { path: ["pc", "sw", "fs"], color: COLORS.blue, label: "Connects to the file server", at: 5.5, speed: 170, roundTrip: true },
  { path: ["fs", "sw", "gw", "net"], color: COLORS.violet, label: "Server leaves the subnet via the gateway", at: 9, speed: 170, roundTrip: true },
];

const tags: MapTag[] = [
  { node: "dns", text: "Company DNS only", color: COLORS.amber, place: "right", from: 0.5, to: 5, only: "wide" },
  { node: "dns", text: "Company DNS", color: COLORS.amber, place: "below", from: 0.5, to: 5, only: "narrow" },
  { node: "fs", text: "Same address every day", color: COLORS.blue, place: "right", from: 6, to: 12.5, only: "wide" },
  { node: "fs", text: "Never changes", color: COLORS.blue, place: "below", from: 6, to: 12.5, only: "narrow" },
  { node: "gw", text: "Default gateway", color: COLORS.violet, place: "above", from: 10, to: 13, only: "wide" },
];

export function StaticServerAddress() {
  return (
    <NetworkMap
      title="A server people can always find"
      description="A workstation asks the company DNS server for HQ-FS01 and is told 10.0.10.21. It then connects to the file server, which keeps that same static address. Later the server sends traffic to the internet through its default gateway, 10.0.10.1."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={14}
      size={{ wide: [724, 392], narrow: [340, 460] }}
    />
  );
}
