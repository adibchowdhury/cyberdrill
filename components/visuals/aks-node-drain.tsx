"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Requests reach pods on three nodes. Node 1 is drained during an upgrade and its pod is rescheduled onto a new node.
const nodes: MapNode[] = [
  { id: "users", glyph: "laptop", label: "Users", wide: { x: 60, y: 212 }, narrow: { x: 170, y: 40 } },
  { id: "ingress", glyph: "balancer", label: "Ingress controller", wide: { x: 230, y: 212 }, narrow: { x: 170, y: 125 } },
  { id: "svc", glyph: "switch", label: "Service", detail: "10.0.8.12", mono: true, wide: { x: 400, y: 212 }, narrow: { x: 170, y: 215 } },
  { id: "p1", glyph: "host", label: "Pod web-1", wide: { x: 630, y: 62 }, narrow: { x: 60, y: 350 } },
  { id: "p2", glyph: "host", label: "Pod web-2", wide: { x: 630, y: 212 }, narrow: { x: 170, y: 350 } },
  { id: "p3", glyph: "host", label: "Pod web-3", wide: { x: 630, y: 362 }, narrow: { x: 280, y: 350 } },
];

const links: MapLink[] = [
  { from: "users", to: "ingress" },
  { from: "ingress", to: "svc" },
  { from: "svc", to: "p1" },
  { from: "svc", to: "p2" },
  { from: "svc", to: "p3" },
];

const zones: MapZone[] = [
  { label: "Node 1", tone: "lan", wide: { x: 520, y: 7, w: 230, h: 130 }, narrow: { x: 8, y: 290, w: 104, h: 150 } },
  { label: "Node 2", tone: "lan", wide: { x: 520, y: 157, w: 230, h: 130 }, narrow: { x: 118, y: 290, w: 104, h: 150 } },
  { label: "Node 3 (new)", tone: "lan2", wide: { x: 520, y: 307, w: 230, h: 130 }, narrow: { x: 228, y: 290, w: 104, h: 150 } },
];

const REQ = { color: COLORS.blue, label: "Requests", speed: 230, quiet: true };
const flows: MapFlow[] = [];
// Before the drain: requests reach pod 1 and pod 2.
flows.push({ path: ["users", "ingress", "svc", "p1"], at: 0, ...REQ });
flows.push({ path: ["users", "ingress", "svc", "p2"], at: 0.7, ...REQ });
flows.push({ path: ["users", "ingress", "svc", "p1"], at: 1.4, ...REQ });
flows.push({ path: ["users", "ingress", "svc", "p2"], at: 2.1, ...REQ });
// During the drain: only pod 2 receives traffic.
flows.push({ path: ["users", "ingress", "svc", "p2"], at: 5.0, ...REQ });
flows.push({ path: ["users", "ingress", "svc", "p2"], at: 5.7, ...REQ });
// After the reschedule: pod 2 and pod 3 share traffic.
flows.push({ path: ["users", "ingress", "svc", "p3"], at: 8.6, ...REQ });
flows.push({ path: ["users", "ingress", "svc", "p2"], at: 9.3, ...REQ });
flows.push({ path: ["users", "ingress", "svc", "p3"], at: 10.0, ...REQ });

const tags: MapTag[] = [
  { node: "p1", text: "Draining", place: "left", only: "wide", color: COLORS.amber, from: 3.4, to: 6.2, shift: { x: -2, y: 0 }, narrowShift: { x: 0, y: -4 } },
  { node: "p1", text: "Evicted", place: "left", only: "wide", color: COLORS.red, from: 6.2, shift: { x: -2, y: 0 }, narrowShift: { x: 0, y: -4 } },
  { node: "p3", text: "Scheduled", place: "left", only: "wide", color: COLORS.green, from: 7.0, to: 8.4, shift: { x: -2, y: 0 }, narrowShift: { x: 0, y: -4 } },
  { node: "p3", text: "Ready", place: "left", only: "wide", color: COLORS.green, from: 8.4, shift: { x: -2, y: 0 }, narrowShift: { x: 0, y: -4 } },
  { node: "p1", text: "Draining", place: "below", color: COLORS.amber, from: 3.4, to: 6.2, narrowShift: { x: 0, y: 22 }, only: "narrow" },
  { node: "p1", text: "Evicted", place: "below", color: COLORS.red, from: 6.2, narrowShift: { x: 0, y: 22 }, only: "narrow" },
  { node: "p3", text: "Scheduled", place: "below", color: COLORS.green, from: 7.0, to: 8.4, narrowShift: { x: 0, y: 22 }, only: "narrow" },
  { node: "p3", text: "Ready", place: "below", color: COLORS.green, from: 8.4, narrowShift: { x: 0, y: 22 }, only: "narrow" },
];

export function AksNodeDrain() {
  return (
    <NetworkMap
      title="Draining a node moves its pods without dropping traffic"
      description="Requests flow from users through an ingress controller and a service to pods on two nodes. During an upgrade the first node is drained, its pod is evicted and rescheduled onto a new node, and requests keep reaching the other pod the whole time."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={12.6}
      size={{ wide: [760, 444], narrow: [340, 470] }}
    />
  );
}
