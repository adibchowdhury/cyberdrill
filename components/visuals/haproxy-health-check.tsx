"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Requests alternate across two web servers behind HAProxy. HAProxy's health checks to one server fail three times in a row, so HAProxy marks it DOWN and sends everything to the other.
const nodes: MapNode[] = [
  { id: "clients", glyph: "laptop", label: "Clients", wide: { x: 70, y: 165 }, narrow: { x: 170, y: 50 } },
  { id: "haproxy", glyph: "balancer", label: "HAProxy", detail: "203.0.113.10", mono: true, wide: { x: 300, y: 165 }, narrow: { x: 170, y: 175 } },
  { id: "web1", glyph: "server", label: "web1", detail: "10.0.2.11", mono: true, wide: { x: 600, y: 75 }, narrow: { x: 90, y: 335 } },
  { id: "web2", glyph: "server", label: "web2", detail: "10.0.2.12", mono: true, wide: { x: 600, y: 255 }, narrow: { x: 250, y: 335 } },
];

const links: MapLink[] = [
  { from: "clients", to: "haproxy" },
  { from: "haproxy", to: "web1" },
  { from: "haproxy", to: "web2" },
];

const zones: MapZone[] = [
  { label: "Backend servers", tone: "lan", wide: { x: 470, y: 8, w: 280, h: 314 }, narrow: { x: 8, y: 262, w: 324, h: 190 } },
];

const SPEED = 230;
const pos = new Map(nodes.map((n) => [n.id, n.wide]));
const secs = (path: string[]) => {
  let length = 0;
  for (let i = 1; i < path.length; i += 1) {
    const p = pos.get(path[i - 1])!;
    const q = pos.get(path[i])!;
    length += Math.hypot(p.x - q.x, p.y - q.y);
  }
  return length / SPEED;
};

const REQUEST = { color: COLORS.blue, label: "Client requests", speed: SPEED, quiet: true };
const CHECK = { color: COLORS.amber, label: "Health checks (GET /health)", speed: SPEED, quiet: true };

const flows: MapFlow[] = [];
// Both servers healthy: requests alternate and checks come back with a reply.
flows.push({ path: ["clients", "haproxy", "web1"], at: 0, ...REQUEST });
flows.push({ path: ["clients", "haproxy", "web2"], at: 0.7, ...REQUEST });
flows.push({ path: ["clients", "haproxy", "web1"], at: 1.4, ...REQUEST });
flows.push({ path: ["clients", "haproxy", "web2"], at: 2.1, ...REQUEST });
flows.push({ path: ["haproxy", "web1"], at: 3.0, roundTrip: true, ...CHECK });
flows.push({ path: ["haproxy", "web2"], at: 3.0, roundTrip: true, ...CHECK });
// web2 stops answering: three checks in a row fail (fall 3).
const failFrom = 4.4;
const checkFails = [5.0, 6.2, 7.4];
checkFails.forEach((t) => flows.push({ path: ["haproxy", "web2"], at: t, drop: true, ...CHECK }));
const downFrom = 7.4 + secs(["haproxy", "web2"]) + 0.2;
// Marked DOWN: every request goes to web1.
let at = downFrom + 0.8;
for (let i = 0; i < 4; i += 1) {
  flows.push({ path: ["clients", "haproxy", "web1"], at, ...REQUEST });
  at += 0.7;
}
const end = at + secs(["clients", "haproxy", "web1"]);

const tags: MapTag[] = [
  { node: "web1", text: "UP", place: "left", color: COLORS.green, from: 3.6, shift: { x: -4, y: 0 }, narrowShift: { x: 0, y: -2 } },
  { node: "web2", text: "App stops", place: "left", color: COLORS.red, from: failFrom, to: downFrom, shift: { x: -4, y: 0 }, narrowShift: { x: 0, y: -2 } },
  { node: "web2", text: "DOWN", place: "left", color: COLORS.red, from: downFrom, shift: { x: -4, y: 0 }, narrowShift: { x: 0, y: -2 } },
];

export function HaproxyHealthCheck() {
  return (
    <NetworkMap
      title="HAProxy health checks take a failed server out of service"
      description="Clients' requests are shared between two web servers behind HAProxy, while HAProxy sends health checks to both. When one server fails three checks in a row, HAProxy marks it down, and from then on every request goes to the other server."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={end + 1.6}
      size={{ wide: [760, 330], narrow: [340, 470] }}
    />
  );
}
