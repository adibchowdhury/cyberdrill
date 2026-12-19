"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Hybrid DNS: an office client asks for a name that has a private endpoint. The office DNS server forwards the
// query over the VPN tunnel to the Private Resolver inbound endpoint, which answers from the linked private DNS zone.
const nodes: MapNode[] = [
  { id: "pc", glyph: "laptop", label: "Office PC", wide: { x: 70, y: 215 }, narrow: { x: 85, y: 90 } },
  { id: "dns", glyph: "server", label: "Office DNS", detail: "192.168.10.10", mono: true, wide: { x: 200, y: 105 }, narrow: { x: 255, y: 90 } },
  { id: "in", glyph: "router", label: "Resolver inbound", detail: "10.10.5.4", mono: true, wide: { x: 460, y: 105 }, narrow: { x: 170, y: 285 } },
  { id: "zone", glyph: "cloud", label: "Private DNS zone", wide: { x: 650, y: 215 }, narrow: { x: 170, y: 440 } },
];

const links: MapLink[] = [
  { from: "pc", to: "dns" },
  { from: "dns", to: "in", kind: "wan", label: "VPN tunnel" },
  { from: "in", to: "zone", kind: "fiber" },
];

const zones: MapZone[] = [
  { label: "Office", tone: "lan", wide: { x: 12, y: 8, w: 255, h: 304 }, narrow: { x: 8, y: 6, w: 324, h: 166 } },
  { label: "Azure hub network", tone: "internet", wide: { x: 320, y: 8, w: 418, h: 304 }, narrow: { x: 8, y: 196, w: 324, h: 328 } },
];

const flows: MapFlow[] = [
  { path: ["pc", "dns", "in", "zone"], at: 0, color: COLORS.blue, label: "DNS query", speed: 120 },
  { path: ["zone", "in", "dns", "pc"], at: 4.2, color: COLORS.green, label: "Answer: private IP", speed: 120 },
];

const tags: MapTag[] = [
  { node: "pc", text: "files.example.com?", place: "above", color: COLORS.blue, mono: true, to: 4.2 },
  { node: "zone", text: "A 10.20.4.5", place: "above", color: COLORS.amber, mono: true, from: 2.8 },
  { node: "pc", text: "10.20.4.5", place: "above", color: COLORS.green, mono: true, from: 8.4 },
];

export function PrivateResolverInbound() {
  return (
    <NetworkMap
      title="Office DNS asking Azure through the resolver"
      description="An office PC asks for a name that has a private endpoint. The office DNS server forwards the query over the VPN tunnel to the Azure DNS Private Resolver inbound endpoint, which looks the name up in the linked private DNS zone. The private IP address comes back along the same path to the PC."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={11.5}
      size={{ wide: [750, 320], narrow: [340, 530] }}
    />
  );
}
