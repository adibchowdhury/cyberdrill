"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// DHCP snooping and dynamic ARP inspection: replies from untrusted ports are dropped at the switch.
const nodes: MapNode[] = [
  { id: "sw", glyph: "switch", label: "Access switch", wide: { x: 360, y: 150 }, narrow: { x: 170, y: 235 } },
  { id: "pc", glyph: "host", label: "Client PC", wide: { x: 90, y: 70 }, narrow: { x: 70, y: 70 } },
  { id: "dhcp", glyph: "server", label: "DHCP server", wide: { x: 630, y: 70 }, narrow: { x: 270, y: 70 } },
  { id: "rogue", glyph: "laptop", label: "Rogue DHCP", wide: { x: 90, y: 235 }, narrow: { x: 70, y: 405 } },
  { id: "spoof", glyph: "laptop", label: "ARP spoofer", wide: { x: 630, y: 235 }, narrow: { x: 270, y: 405 } },
];

const links: MapLink[] = [
  { from: "pc", to: "sw" },
  { from: "dhcp", to: "sw" },
  { from: "rogue", to: "sw" },
  { from: "spoof", to: "sw" },
];

const zones: MapZone[] = [
  { label: "Office network", tone: "lan", wide: { x: 14, y: 14, w: 692, h: 306 }, narrow: { x: 8, y: 8, w: 324, h: 470 } },
];

const request = { color: COLORS.blue, label: "DHCP request" };
const offer = { color: COLORS.green, label: "Offer from the real server" };
const blocked = { color: COLORS.red, label: "Dropped at the switch" };

const flows: MapFlow[] = [
  { path: ["pc", "sw"], at: 0, quiet: true, speed: 200, ...request },
  { path: ["sw", "dhcp"], at: 1.5, speed: 200, ...request },
  { path: ["rogue", "sw"], at: 1.6, drop: true, speed: 200, ...blocked },
  { path: ["dhcp", "sw", "pc"], at: 3.2, speed: 200, ...offer },
  { path: ["spoof", "sw"], at: 7, drop: true, speed: 200, ...blocked },
];

const tags: MapTag[] = [
  { node: "sw", text: "DHCP snooping + DAI", place: "above", color: COLORS.amber, narrowShift: { x: 0, y: 0 } },
  { node: "dhcp", text: "Trusted port", place: "below", color: COLORS.green },
  { node: "rogue", text: "Untrusted port", place: "below", color: COLORS.red },
  { node: "spoof", text: "Untrusted port", place: "below", color: COLORS.red },
];

export function SwitchSnoopingDai() {
  return (
    <NetworkMap
      title="The switch drops rogue DHCP offers and forged ARP"
      description="An access switch with a client, the real DHCP server on a trusted port, a rogue DHCP server and an ARP spoofer on untrusted ports. The client's request reaches the real server and its offer comes back, while the rogue offer and the forged ARP packet are dropped at the switch."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={9.8}
      size={{ wide: [720, 334], narrow: [340, 486] }}
    />
  );
}
