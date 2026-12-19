"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// An application gateway with a web application firewall in prevention mode. Normal requests reach the private web
// servers; a SQL injection request is blocked at the gateway and written to the log workspace.
const nodes: MapNode[] = [
  { id: "user", glyph: "laptop", label: "Visitor", wide: { x: 80, y: 90 }, narrow: { x: 90, y: 85 } },
  { id: "bad", glyph: "host", label: "Attacker", wide: { x: 80, y: 225 }, narrow: { x: 250, y: 85 } },
  { id: "gw", glyph: "balancer", label: "App Gateway + WAF", wide: { x: 320, y: 125 }, narrow: { x: 100, y: 255 } },
  { id: "log", glyph: "server", label: "Log workspace", wide: { x: 320, y: 250 }, narrow: { x: 250, y: 255 } },
  { id: "w1", glyph: "server", label: "Web server 1", wide: { x: 590, y: 80 }, narrow: { x: 90, y: 435 } },
  { id: "w2", glyph: "server", label: "Web server 2", wide: { x: 590, y: 210 }, narrow: { x: 250, y: 435 } },
];

const links: MapLink[] = [
  { from: "user", to: "gw", kind: "wan" },
  { from: "bad", to: "gw", kind: "wan" },
  { from: "gw", to: "w1" },
  { from: "gw", to: "w2" },
  { from: "gw", to: "log" },
];

const zones: MapZone[] = [
  { label: "Internet", tone: "internet", wide: { x: 12, y: 8, w: 175, h: 304 }, narrow: { x: 8, y: 6, w: 324, h: 150 } },
  { label: "Gateway subnet", tone: "wan", wide: { x: 225, y: 8, w: 190, h: 304 }, narrow: { x: 8, y: 176, w: 324, h: 162 } },
  { label: "Private subnet", tone: "lan", wide: { x: 470, y: 8, w: 268, h: 304 }, narrow: { x: 8, y: 358, w: 324, h: 166 } },
];

const flows: MapFlow[] = [
  { path: ["user", "gw", "w1"], at: 0, color: COLORS.green, label: "Normal request", speed: 120 },
  { path: ["user", "gw", "w2"], at: 1.6, color: COLORS.green, label: "Normal request", speed: 120 },
  { path: ["bad", "gw"], at: 4, color: COLORS.red, label: "SQL injection: blocked", drop: true, speed: 120 },
  { path: ["gw", "log"], at: 5.6, color: COLORS.amber, label: "Logged", speed: 120, quiet: true },
];

const tags: MapTag[] = [
  { node: "gw", text: "Prevention mode", place: "above", color: COLORS.cyan },
  { node: "bad", text: "' OR 1=1 --", place: "below", color: COLORS.red, mono: true, from: 3.4, only: "wide" },
  { node: "bad", text: "' OR 1=1 --", place: "right", color: COLORS.red, mono: true, from: 3.4, only: "narrow", shift: { x: -140, y: 38 } },
];

export function WafBlocksInjection() {
  return (
    <NetworkMap
      title="A web application firewall blocking SQL injection"
      description="Normal requests from a visitor pass through an application gateway with a web application firewall to two web servers in a private subnet. A request carrying a SQL injection string from an attacker is dropped at the gateway, and the event is written to the log workspace."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={9.5}
      size={{ wide: [750, 320], narrow: [340, 530] }}
    />
  );
}
