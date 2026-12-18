"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Two VPN gateways negotiate an IKE SA (phase 1), then IPsec SAs (phase 2), then data crosses as ESP.
const nodes: MapNode[] = [
  { id: "pc", glyph: "host", label: "Office PC", detail: "10.1.0.10", mono: true, wide: { x: 60, y: 160 }, narrow: { x: 170, y: 50 } },
  { id: "gw1", glyph: "firewall", label: "Gateway A", wide: { x: 200, y: 160 }, narrow: { x: 170, y: 150 } },
  { id: "net", glyph: "cloud", label: "Internet", wide: { x: 375, y: 160 }, narrow: { x: 170, y: 265 } },
  { id: "gw2", glyph: "firewall", label: "Gateway B", wide: { x: 550, y: 160 }, narrow: { x: 170, y: 385 } },
  { id: "srv", glyph: "server", label: "File server", detail: "10.2.0.20", mono: true, wide: { x: 690, y: 160 }, narrow: { x: 170, y: 480 } },
];

const links: MapLink[] = [
  { from: "pc", to: "gw1" },
  { from: "gw1", to: "net", kind: "wan" },
  { from: "net", to: "gw2", kind: "wan" },
  { from: "gw2", to: "srv" },
];

const zones: MapZone[] = [
  { label: "Site A", tone: "lan", wide: { x: 12, y: 8, w: 250, h: 304 }, narrow: { x: 8, y: 6, w: 324, h: 200 } },
  { label: "Internet", tone: "internet", wide: { x: 290, y: 8, w: 170, h: 304 }, narrow: { x: 8, y: 214, w: 324, h: 104 } },
  { label: "Site B", tone: "lan2", wide: { x: 488, y: 8, w: 250, h: 304 }, narrow: { x: 8, y: 326, w: 324, h: 198 } },
];

const flows: MapFlow[] = [
  { path: ["gw1", "net", "gw2"], at: 0, roundTrip: true, color: COLORS.violet, label: "IKE: build the IKE SA (phase 1)", speed: 200 },
  { path: ["gw1", "net", "gw2"], at: 3.4, roundTrip: true, color: COLORS.cyan, label: "IKE: build IPsec SAs (phase 2)", speed: 200 },
  { path: ["pc", "gw1", "net", "gw2", "srv"], at: 7, count: 3, gap: 0.5, text: "ESP", color: COLORS.green, label: "ESP: encrypted data", speed: 170 },
];

const tags: MapTag[] = [
  { node: "gw1", text: "IKE SA", place: "above", color: COLORS.violet, from: 2.6, only: "wide" },
  { node: "gw1", text: "IKE SA", place: "right", color: COLORS.violet, from: 2.6, only: "narrow" },
  { node: "gw2", text: "IPsec SAs", place: "above", color: COLORS.cyan, from: 6.2, only: "wide" },
  { node: "gw2", text: "IPsec SAs", place: "right", color: COLORS.cyan, from: 6.2, only: "narrow" },
  { node: "net", text: "Only ciphertext", place: "below", color: COLORS.green, from: 8, only: "wide" },
  { node: "net", text: "Only ciphertext", place: "right", color: COLORS.green, from: 8, only: "narrow" },
];

export function IpsecIkeEsp() {
  return (
    <NetworkMap
      title="From IKE to encrypted traffic"
      description="Two VPN gateways first exchange IKE messages to build an IKE security association, then a second exchange to build the IPsec security associations. After that, packets from the office PC to the file server cross the internet encrypted as ESP."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={12}
      size={{ wide: [750, 320], narrow: [340, 530] }}
    />
  );
}
