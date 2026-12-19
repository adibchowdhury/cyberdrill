"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A laptop is blocked until its EAP login, relayed by the switch to a RADIUS server, is accepted.
const nodes: MapNode[] = [
  { id: "pc", glyph: "laptop", label: "Supplicant", detail: "laptop", wide: { x: 85, y: 160 }, narrow: { x: 80, y: 60 } },
  { id: "sw", glyph: "switch", label: "Switch", detail: "authenticator", wide: { x: 330, y: 160 }, narrow: { x: 80, y: 205 } },
  { id: "rad", glyph: "server", label: "RADIUS server", detail: "192.0.2.10", mono: true, wide: { x: 610, y: 85 }, narrow: { x: 260, y: 205 } },
  { id: "app", glyph: "server", label: "File server", detail: "VLAN 20", wide: { x: 610, y: 245 }, narrow: { x: 80, y: 355 } },
];

const links: MapLink[] = [
  { from: "pc", to: "sw" },
  { from: "sw", to: "rad" },
  { from: "sw", to: "app" },
];

const zones: MapZone[] = [
  { label: "Access port", tone: "lan", wide: { x: 8, y: 95, w: 395, h: 130 }, narrow: { x: 8, y: 6, w: 324, h: 270 } },
  { label: "Network services", tone: "lan2", wide: { x: 480, y: 8, w: 262, h: 304 }, narrow: { x: 190, y: 150, w: 142, h: 95 } },
];

const flows: MapFlow[] = [
  { path: ["pc", "sw"], at: 0.3, speed: 170, color: COLORS.red, label: "Data, port closed", drop: true },
  { path: ["pc", "sw"], at: 1.6, speed: 170, color: COLORS.cyan, label: "EAP over LAN", roundTrip: true },
  { path: ["sw", "rad"], at: 3.4, speed: 170, color: COLORS.amber, label: "RADIUS with EAP", roundTrip: true, count: 2, gap: 1.8 },
  { path: ["pc", "sw", "app"], at: 8.4, speed: 170, color: COLORS.green, label: "Data, VLAN 20", roundTrip: true },
];

const tags: MapTag[] = [
  { node: "sw", text: "Port closed", place: "below", color: COLORS.red, from: 0, to: 7.4, narrowShift: { x: 0, y: 0 } },
  { node: "sw", text: "Authorized", place: "below", color: COLORS.green, from: 7.6, narrowShift: { x: 0, y: 0 } },
  { node: "rad", text: "Access-Accept", place: "above", color: COLORS.green, from: 6.6, narrowShift: { x: 0, y: 0 } },
];

export function Dot1xEapExchange() {
  return (
    <NetworkMap
      title="802.1X: the port opens after a RADIUS accept"
      description="A laptop sends data to a switch port that is still closed, so the data is dropped. The laptop and switch exchange EAP messages, the switch relays them to a RADIUS server, and when the server accepts, the port is authorized into VLAN 20 and the laptop reaches the file server."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={12.5}
      size={{ wide: [750, 320], narrow: [340, 430] }}
    />
  );
}
