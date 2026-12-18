"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Linux module 64, lesson 4: HAProxy health checks mark a backend down after repeated failures and back up after passes.
const nodes: MapNode[] = [
  { id: "clients", glyph: "laptop", label: "Clients", wide: { x: 70, y: 165 }, narrow: { x: 170, y: 50 } },
  { id: "ha", glyph: "balancer", label: "HAProxy", detail: "203.0.113.20", mono: true, wide: { x: 300, y: 165 }, narrow: { x: 170, y: 175 } },
  { id: "app1", glyph: "server", label: "app1", detail: "10.0.0.11", mono: true, wide: { x: 600, y: 75 }, narrow: { x: 90, y: 335 } },
  { id: "app2", glyph: "server", label: "app2", detail: "10.0.0.12", mono: true, wide: { x: 600, y: 255 }, narrow: { x: 250, y: 335 } },
];

const links: MapLink[] = [
  { from: "clients", to: "ha" },
  { from: "ha", to: "app1" },
  { from: "ha", to: "app2" },
];

const zones: MapZone[] = [
  { label: "backend app_servers", tone: "lan", wide: { x: 470, y: 8, w: 270, h: 314 }, narrow: { x: 8, y: 262, w: 324, h: 190 } },
];

const SPEED = 240;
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

const REQ = { color: COLORS.blue, label: "Client requests", speed: SPEED, quiet: true };
const CHECK = { color: COLORS.amber, label: "GET /health checks", speed: SPEED, quiet: true };
const hop = secs(["ha", "app2"]);

const flows: MapFlow[] = [];
flows.push({ path: ["clients", "ha", "app1"], at: 0, ...REQ });
flows.push({ path: ["clients", "ha", "app2"], at: 0.7, ...REQ });
flows.push({ path: ["ha", "app1"], at: 1.6, roundTrip: true, ...CHECK });
flows.push({ path: ["ha", "app2"], at: 1.6, roundTrip: true, ...CHECK });
// app2 stops answering: three failed checks in a row (fall 3).
const failFrom = 3.2;
flows.push({ path: ["ha", "app2"], at: 3.8, drop: true, ...CHECK });
flows.push({ path: ["ha", "app2"], at: 5.2, drop: true, ...CHECK });
flows.push({ path: ["ha", "app2"], at: 6.6, drop: true, ...CHECK });
const downAt = 6.6 + hop + 0.2;
let t = downAt + 0.7;
for (let i = 0; i < 3; i += 1) {
  flows.push({ path: ["clients", "ha", "app1"], at: t, ...REQ });
  t += 0.7;
}
// app2 comes back: two passing checks in a row (rise 2).
const backFrom = t + 0.2;
const pass1 = backFrom + 0.6;
const pass2 = pass1 + 1.4;
flows.push({ path: ["ha", "app2"], at: pass1, roundTrip: true, ...CHECK });
flows.push({ path: ["ha", "app2"], at: pass2, roundTrip: true, ...CHECK });
const upAt = pass2 + 2 * hop + 0.2;
t = upAt + 0.7;
flows.push({ path: ["clients", "ha", "app2"], at: t, ...REQ });
flows.push({ path: ["clients", "ha", "app1"], at: t + 0.7, ...REQ });
const end = t + 0.7 + secs(["clients", "ha", "app1"]);

const shift = { x: -4, y: 0 };
const nShift = { x: 0, y: -2 };
const tags: MapTag[] = [
  { node: "app1", text: "UP", place: "left", color: COLORS.green, shift, narrowShift: nShift },
  { node: "app2", text: "UP", place: "left", color: COLORS.green, from: 0, to: failFrom, shift, narrowShift: nShift },
  { node: "app2", text: "Checks failing", place: "left", color: COLORS.red, from: failFrom, to: downAt, shift, narrowShift: nShift },
  { node: "app2", text: "DOWN", place: "left", color: COLORS.red, from: downAt, to: backFrom, shift, narrowShift: nShift },
  { node: "app2", text: "Checks passing", place: "left", color: COLORS.amber, from: backFrom, to: upAt, shift, narrowShift: nShift },
  { node: "app2", text: "UP", place: "left", color: COLORS.green, from: upAt, shift, narrowShift: nShift },
];

export function HaproxyHealthCheck() {
  return (
    <NetworkMap
      title="HAProxy health checks take a failed server out of rotation"
      description="HAProxy spreads client requests across two application servers and sends each one a health check on a timer. When one server fails three checks in a row it is marked down and every request goes to the other. When it passes two checks in a row it is marked up and requests are shared again."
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
