"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows module 35, lessons 3 and 4: a remote laptop reaches a session host through the RD Gateway and the Connection Broker.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "Remote laptop", detail: "home Wi-Fi", wide: { x: 85, y: 205 }, narrow: { x: 170, y: 55 } },
  { id: "fw1", glyph: "firewall", label: "Edge firewall", detail: "443 in only", wide: { x: 255, y: 205 }, narrow: { x: 170, y: 150 } },
  { id: "gw", glyph: "server", label: "RD Gateway", detail: "in the DMZ", wide: { x: 255, y: 345 }, narrow: { x: 85, y: 245 } },
  { id: "broker", glyph: "server", label: "Connection Broker", detail: "tracks sessions", wide: { x: 470, y: 90 }, narrow: { x: 255, y: 245 } },
  { id: "rd1", glyph: "server", label: "Session host 1", detail: "busy", wide: { x: 650, y: 190 }, narrow: { x: 85, y: 420 } },
  { id: "rd2", glyph: "server", label: "Session host 2", detail: "lighter load", wide: { x: 650, y: 330 }, narrow: { x: 255, y: 420 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "fw1", kind: "wan" },
  { from: "fw1", to: "gw" },
  { from: "gw", to: "broker" },
  { from: "broker", to: "rd1" },
  { from: "broker", to: "rd2" },
  { from: "gw", to: "rd2" },
];

const zones: MapZone[] = [
  { label: "Internet", tone: "internet", wide: { x: 14, y: 100, w: 150, h: 200 }, narrow: { x: 8, y: 8, w: 324, h: 100 } },
  { label: "DMZ", tone: "wan", wide: { x: 190, y: 120, w: 140, h: 290 }, narrow: { x: 8, y: 115, w: 324, h: 190 } },
  { label: "Internal network", tone: "lan", wide: { x: 380, y: 14, w: 350, h: 396 }, narrow: { x: 8, y: 330, w: 324, h: 150 } },
];

const flows: MapFlow[] = [
  { path: ["laptop", "fw1", "gw"], color: COLORS.blue, label: "RDP inside HTTPS (443)", at: 0, speed: 120, text: "443" },
  { path: ["gw", "broker"], color: COLORS.amber, label: "Who is this user, where do they go?", at: 4, speed: 120, text: "?" },
  { path: ["broker", "rd2"], color: COLORS.violet, label: "Broker picks a host", at: 6.5, speed: 120, text: "1" },
  { path: ["gw", "rd2"], color: COLORS.green, label: "Session flows through the gateway", at: 9, speed: 120, roundTrip: true, count: 2, gap: 2.4, text: "RDP" },
  { path: ["laptop", "fw1"], color: COLORS.red, label: "Direct 3389: blocked", at: 13, speed: 120, drop: true, text: "3389" },
];

const tags: MapTag[] = [
  { node: "gw", text: "checks user and policy", place: "below", color: COLORS.amber, from: 3, to: 8 },
  { node: "rd1", text: "busy", place: "below", color: COLORS.red, from: 6, to: 16 },
  { node: "rd2", text: "chosen", place: "below", color: COLORS.green, from: 7.5, to: 16 },
];

export function RdGatewayBroker() {
  return (
    <NetworkMap
      title="Remote Desktop through a gateway and broker"
      description="A remote laptop sends RDP wrapped in HTTPS on port 443 through the edge firewall to the RD Gateway in the DMZ. The gateway asks the Connection Broker, which picks the session host with the lighter load. The session then flows back and forth through the gateway. A direct attempt on port 3389 is blocked at the firewall, shown by a red cross."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={17}
      size={{ wide: [740, 420], narrow: [340, 500] }}
    />
  );
}
