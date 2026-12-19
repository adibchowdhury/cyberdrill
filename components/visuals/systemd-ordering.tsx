"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// systemd keeps ordering (After=) and requirement (Requires=, Wants=) apart: start order is one question, what must also run is another.
const nodes: MapNode[] = [
  { id: "net", glyph: "router", label: "network-online", detail: "target", wide: { x: 70, y: 180 }, narrow: { x: 170, y: 50 } },
  { id: "db", glyph: "server", label: "postgresql", detail: "Requires= + After=", wide: { x: 260, y: 80 }, narrow: { x: 85, y: 170 } },
  { id: "cache", glyph: "server", label: "redis", detail: "Wants= + After=", wide: { x: 260, y: 280 }, narrow: { x: 255, y: 170 } },
  { id: "app", glyph: "host", label: "payroll-api", detail: "the service", wide: { x: 470, y: 180 }, narrow: { x: 170, y: 290 } },
  { id: "web", glyph: "balancer", label: "nginx", detail: "needs the API", wide: { x: 660, y: 180 }, narrow: { x: 170, y: 420 } },
];

const links: MapLink[] = [
  { from: "net", to: "db" },
  { from: "net", to: "cache" },
  { from: "db", to: "app" },
  { from: "cache", to: "app" },
  { from: "app", to: "web" },
];

const zones: MapZone[] = [
  { label: "Dependencies", tone: "lan", wide: { x: 150, y: 14, w: 220, h: 332 }, narrow: { x: 8, y: 114, w: 324, h: 112 } },
];

const flows: MapFlow[] = [
  { path: ["net", "db", "app", "web"], color: COLORS.green, label: "After=: units start in order", at: 0, speed: 120 },
  { path: ["net", "cache", "app"], color: COLORS.blue, label: "Wants=: soft, failure is tolerated", at: 4.5, speed: 120 },
  { path: ["db", "app"], color: COLORS.red, label: "Requires=: db failed, app not started", at: 9, speed: 120, drop: true },
];

const tags: MapTag[] = [
  { node: "net", text: "first", place: "below", color: COLORS.green, from: 0.5, to: 3 },
  { node: "db", text: "then db", place: "above", color: COLORS.green, from: 1.5, to: 4 },
  { node: "app", text: "then app", place: "above", color: COLORS.green, from: 3, to: 6 },
  { node: "cache", text: "fails: app still starts", place: "below", color: COLORS.blue, from: 7, to: 9 },
  { node: "db", text: "failed", place: "above", color: COLORS.red, from: 9, to: 13 },
  { node: "app", text: "not started", place: "below", color: COLORS.red, from: 10.5, to: 13 },
];

export function SystemdOrdering() {
  return (
    <NetworkMap
      title="Ordering is not the same as requirement"
      description="Units start in order along After= cables, from the network target to the database to the API to the web server. A failed Wants= dependency such as redis lets the API start anyway, but a failed Requires= dependency such as postgresql stops the API from starting."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 360], narrow: [340, 500] }}
    />
  );
}
