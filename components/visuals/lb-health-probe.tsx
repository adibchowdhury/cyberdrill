"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Requests alternate between two web VMs. One VM fails its health probes, is marked unhealthy and stops receiving traffic.
const nodes: MapNode[] = [
  { id: "users", glyph: "laptop", label: "Users", wide: { x: 70, y: 165 }, narrow: { x: 170, y: 50 } },
  { id: "lb", glyph: "balancer", label: "Load balancer", detail: "203.0.113.20", mono: true, wide: { x: 300, y: 165 }, narrow: { x: 170, y: 175 } },
  { id: "vm1", glyph: "server", label: "vm-web01", detail: "10.0.1.4", mono: true, wide: { x: 600, y: 75 }, narrow: { x: 90, y: 335 } },
  { id: "vm2", glyph: "server", label: "vm-web02", detail: "10.0.1.5", mono: true, wide: { x: 600, y: 255 }, narrow: { x: 250, y: 335 } },
];

const links: MapLink[] = [
  { from: "users", to: "lb" },
  { from: "lb", to: "vm1" },
  { from: "lb", to: "vm2" },
];

const zones: MapZone[] = [
  { label: "Backend pool", tone: "lan", wide: { x: 470, y: 8, w: 280, h: 314 }, narrow: { x: 8, y: 262, w: 324, h: 190 } },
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

const REQUEST = { color: COLORS.blue, label: "Web requests", speed: SPEED, quiet: true };
const PROBE = { color: COLORS.amber, label: "Health probes", speed: SPEED, quiet: true };

const flows: MapFlow[] = [];
// Both VMs healthy: requests alternate, probes come back fine.
flows.push({ path: ["users", "lb", "vm1"], at: 0, ...REQUEST });
flows.push({ path: ["users", "lb", "vm2"], at: 0.7, ...REQUEST });
flows.push({ path: ["users", "lb", "vm1"], at: 1.4, ...REQUEST });
flows.push({ path: ["users", "lb", "vm2"], at: 2.1, ...REQUEST });
flows.push({ path: ["lb", "vm1"], at: 3.0, roundTrip: true, ...PROBE });
flows.push({ path: ["lb", "vm2"], at: 3.0, roundTrip: true, ...PROBE });
// vm-web02 stops answering: two probes in a row are refused.
const failFrom = 4.6;
flows.push({ path: ["lb", "vm2"], at: 5.4, drop: true, ...PROBE });
flows.push({ path: ["lb", "vm2"], at: 7.0, drop: true, ...PROBE });
const unhealthyFrom = 7.0 + secs(["lb", "vm2"]) + 0.2;
// Marked unhealthy: every request goes to vm-web01.
let at = unhealthyFrom + 0.8;
for (let i = 0; i < 4; i += 1) {
  flows.push({ path: ["users", "lb", "vm1"], at, ...REQUEST });
  at += 0.7;
}
const end = at + secs(["users", "lb", "vm1"]);

const tags: MapTag[] = [
  { node: "vm2", text: "Web service stops", place: "left", color: COLORS.red, from: failFrom, to: unhealthyFrom, shift: { x: -4, y: 0 }, narrowShift: { x: 0, y: -2 } },
  { node: "vm2", text: "Unhealthy", place: "left", color: COLORS.red, from: unhealthyFrom, shift: { x: -4, y: 0 }, narrowShift: { x: 0, y: -2 } },
  { node: "vm1", text: "Healthy", place: "left", color: COLORS.green, from: 3.6, shift: { x: -4, y: 0 }, narrowShift: { x: 0, y: -2 } },
];

export function LbHealthProbe() {
  return (
    <NetworkMap
      title="A health probe takes a failed server out of rotation"
      description="Users' requests are spread across two web servers behind a load balancer, while the load balancer sends health probes to both. When one server stops answering its probes it is marked unhealthy, and from then on every request goes to the remaining server."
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
