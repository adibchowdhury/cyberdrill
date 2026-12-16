"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Reaching a cloud server needs an address and a port: the firewall lets port 22 through and blocks 3389.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "Your laptop", wide: { x: 70, y: 180 }, narrow: { x: 170, y: 50 } },
  { id: "inet", glyph: "cloud", label: "Internet", wide: { x: 230, y: 180 }, narrow: { x: 170, y: 160 } },
  { id: "fw", glyph: "firewall", label: "Cloud firewall", detail: "203.0.113.25", mono: true, wide: { x: 410, y: 180 }, narrow: { x: 170, y: 290 } },
  { id: "vm", glyph: "server", label: "Linux VM", detail: "10.0.1.4", mono: true, wide: { x: 620, y: 180 }, narrow: { x: 170, y: 440 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "inet" },
  { from: "inet", to: "fw" },
  { from: "fw", to: "vm" },
];

const zones: MapZone[] = [
  { label: "Home", tone: "lan", wide: { x: 14, y: 110, w: 120, h: 140 }, narrow: { x: 8, y: 8, w: 324, h: 100 } },
  { label: "Internet", tone: "internet", wide: { x: 160, y: 110, w: 130, h: 140 }, narrow: { x: 8, y: 120, w: 324, h: 90 } },
  { label: "Virtual network 10.0.0.0/16", tone: "wan", wide: { x: 330, y: 60, w: 396, h: 240 }, narrow: { x: 8, y: 222, w: 324, h: 326 } },
];

const flows: MapFlow[] = [
  { path: ["laptop", "inet", "fw", "vm"], roundTrip: true, color: COLORS.green, label: "SSH on port 22: allowed", at: 0, text: "22" },
  { path: ["laptop", "inet", "fw"], drop: true, color: COLORS.red, label: "RDP on port 3389: blocked", at: 6, text: "3389" },
];

const tags: MapTag[] = [
  { node: "vm", text: "SSH works", place: "below", color: COLORS.green, from: 2.5, to: 12 },
  { node: "fw", text: "allows only 22", place: "below", color: COLORS.red, from: 8.5, to: 12 },
];

export function AddressAndPort() {
  return (
    <NetworkMap
      title="An address and a port reach a cloud server"
      description="A laptop connects across the internet to a Linux virtual machine inside a cloud virtual network. The laptop sends traffic to the server's public address, 203.0.113.25. The firewall rule allows port 22, so the platform passes it on to the machine's private address, 10.0.1.4, inside the virtual network, while traffic to port 3389 is blocked because no rule allows it."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 360], narrow: [340, 560] }}
    />
  );
}
