"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A private subnet's route table sends internet traffic to a NAT gateway and on-premises traffic to a VPN gateway.
const nodes: MapNode[] = [
  { id: "app", glyph: "server", label: "App server", detail: "10.20.2.15", wide: { x: 65, y: 70 }, narrow: { x: 70, y: 60 } },
  { id: "rt", glyph: "router", label: "Route table", detail: "private subnet", wide: { x: 230, y: 70 }, narrow: { x: 200, y: 60 } },
  { id: "nat", glyph: "firewall", label: "NAT gateway", detail: "public subnet", wide: { x: 400, y: 70 }, narrow: { x: 70, y: 210 } },
  { id: "net", glyph: "cloud", label: "Internet", wide: { x: 640, y: 70 }, narrow: { x: 70, y: 340 } },
  { id: "vpn", glyph: "router", label: "VPN gateway", wide: { x: 400, y: 245 }, narrow: { x: 250, y: 210 } },
  { id: "dc", glyph: "server", label: "Data centre", detail: "192.168.1.10", wide: { x: 640, y: 245 }, narrow: { x: 250, y: 340 } },
];

const links: MapLink[] = [
  { from: "app", to: "rt" },
  { from: "rt", to: "nat" },
  { from: "nat", to: "net", kind: "wan" },
  { from: "rt", to: "vpn" },
  { from: "vpn", to: "dc", kind: "wan", label: "Encrypted tunnel" },
];

const zones: MapZone[] = [
  { label: "Cloud network 10.20.0.0/16", tone: "lan", wide: { x: 8, y: 8, w: 510, h: 304 }, narrow: { x: 8, y: 6, w: 324, h: 290 } },
  { label: "Outside", tone: "internet", wide: { x: 560, y: 8, w: 182, h: 304 }, narrow: { x: 8, y: 304, w: 324, h: 128 } },
];

const flows: MapFlow[] = [
  { path: ["app", "rt", "nat", "net"], at: 0.3, speed: 190, color: COLORS.blue, label: "To the internet", roundTrip: true },
  { path: ["app", "rt", "vpn", "dc"], at: 6.3, speed: 190, color: COLORS.amber, label: "To the data centre", roundTrip: true },
];

const tags: MapTag[] = [
  { node: "rt", text: "0.0.0.0/0", place: "above", color: COLORS.blue, from: 1.2, to: 6, mono: true },
  { node: "rt", text: "192.168.0.0/16", place: "above", color: COLORS.amber, from: 7.2, mono: true },
];

const tables: MapTable[] = [
  {
    node: "rt",
    title: "Routes",
    place: "below",
    width: 170,
    shift: { x: 0, y: 10 },
    narrowShift: { x: 20, y: 0 },
    rows: [
      { text: "10.20.0.0/16 local", from: 0 },
      { text: "0.0.0.0/0 NAT gw", from: 0 },
      { text: "192.168.0.0/16 VPN gw", from: 0 },
    ],
  },
];

export function CloudRouteTable() {
  return (
    <NetworkMap
      title="A route table picks the exit"
      description="A server in a private subnet sends two packets. The route table matches the default route for an internet destination and sends it to the NAT gateway, then out to the internet. It matches the more specific 192.168.0.0/16 route for a data centre address and sends it to the VPN gateway."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={12.5}
      size={{ wide: [750, 320], narrow: [340, 440] }}
    />
  );
}
