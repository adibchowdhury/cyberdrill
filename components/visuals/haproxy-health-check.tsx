"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Requests flow from clients through HAProxy to two web servers. One server
// fails its health check, HAProxy marks it down, and traffic shifts to the other.
const nodes: MapNode[] = [
  { id: "c1", glyph: "laptop", label: "Client A", detail: "198.51.100.10", mono: true, wide: { x: 70, y: 100 }, narrow: { x: 90, y: 52 } },
  { id: "c2", glyph: "laptop", label: "Client B", detail: "198.51.100.20", mono: true, wide: { x: 70, y: 280 }, narrow: { x: 250, y: 52 } },
  { id: "lb", glyph: "balancer", label: "HAProxy", detail: "10.0.0.5", mono: true, wide: { x: 330, y: 190 }, narrow: { x: 170, y: 170 } },
  { id: "w1", glyph: "server", label: "Web 1", detail: "10.0.0.11", mono: true, wide: { x: 600, y: 100 }, narrow: { x: 90, y: 310 } },
  { id: "w2", glyph: "server", label: "Web 2", detail: "10.0.0.12", mono: true, wide: { x: 600, y: 280 }, narrow: { x: 250, y: 310 } },
];

const links: MapLink[] = [
  { from: "c1", to: "lb" },
  { from: "c2", to: "lb" },
  { from: "lb", to: "w1" },
  { from: "lb", to: "w2" },
];

const zones: MapZone[] = [
  { label: "Clients", tone: "internet", wide: { x: 14, y: 14, w: 176, h: 344 }, narrow: { x: 8, y: 8, w: 324, h: 100 } },
  { label: "Backend pool", tone: "lan", wide: { x: 500, y: 14, w: 200, h: 344 }, narrow: { x: 8, y: 256, w: 324, h: 132 } },
];

const request = { color: COLORS.orange, label: "Client requests", speed: 210 };
const check = { color: COLORS.cyan, label: "Health check GET /health", speed: 210 };

const flows: MapFlow[] = [
  // Both servers healthy: checks pass and requests are shared.
  { path: ["lb", "w1"], at: 0.2, roundTrip: true, quiet: true, ...check },
  { path: ["lb", "w2"], at: 0.5, roundTrip: true, quiet: true, ...check },
  { path: ["c1", "lb", "w1"], at: 1.4, roundTrip: true, ...request },
  { path: ["c2", "lb", "w2"], at: 2.4, roundTrip: true, ...request },
  // Web 1 has failed: the checks get no answer, three in a row.
  { path: ["lb", "w1"], at: 6.2, drop: true, ...check },
  { path: ["lb", "w1"], at: 7, drop: true, ...check },
  { path: ["lb", "w2"], at: 7.4, roundTrip: true, quiet: true, ...check },
  // Web 1 is marked down: every request goes to Web 2.
  { path: ["c1", "lb", "w2"], at: 9.4, roundTrip: true, ...request },
  { path: ["c2", "lb", "w2"], at: 10.8, roundTrip: true, ...request },
];

const tags: MapTag[] = [
  { node: "w1", text: "Healthy", place: "above", color: COLORS.green, to: 5.4 },
  { node: "w1", text: "Check failing", place: "above", color: COLORS.red, from: 5.4, to: 8.6 },
  { node: "w1", text: "Marked down", place: "above", color: COLORS.red, from: 8.6 },
  { node: "w2", text: "Healthy", place: "below", color: COLORS.green },
  { node: "lb", text: "fall 3", place: "above", color: COLORS.amber, from: 8, to: 9.2, narrowShift: { x: 0, y: 0 } },
];

export function HaproxyHealthCheck() {
  return (
    <NetworkMap
      title="Health checks: HAProxy stops using a failed server"
      description="Two clients send requests to HAProxy, which shares them between Web 1 and Web 2 while it sends a health check to each server. Web 1 fails: its health checks get no answer, so after three failures HAProxy marks it down. Later requests from both clients go only to Web 2, so users still get answers."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={13.5}
      size={{ wide: [720, 372], narrow: [340, 396] }}
    />
  );
}
