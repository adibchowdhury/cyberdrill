"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable } from "@/components/visuals/network-map";

// Each probe goes one hop further: TTL 1 dies at the first router, TTL 2 at the second, and so on.
const nodes: MapNode[] = [
  { id: "pc", glyph: "laptop", label: "Laptop", wide: { x: 70, y: 210 }, narrow: { x: 60, y: 70 } },
  { id: "r1", glyph: "router", label: "Gateway", detail: "10.0.10.1", mono: true, wide: { x: 220, y: 110 }, narrow: { x: 200, y: 70 } },
  { id: "r2", glyph: "router", label: "Provider", detail: "198.51.100.1", mono: true, wide: { x: 380, y: 210 }, narrow: { x: 280, y: 200 } },
  { id: "r3", glyph: "router", label: "Provider", detail: "198.51.100.9", mono: true, wide: { x: 540, y: 110 }, narrow: { x: 170, y: 300 } },
  { id: "web", glyph: "server", label: "Website", detail: "203.0.113.10", mono: true, wide: { x: 690, y: 210 }, narrow: { x: 60, y: 390 } },
];

const links: MapLink[] = [
  { from: "pc", to: "r1" },
  { from: "r1", to: "r2", kind: "wan" },
  { from: "r2", to: "r3", kind: "wan" },
  { from: "r3", to: "web", kind: "wan" },
];

const SPEED = 200;
const hops = ["r1", "r2", "r3", "web"];
const pos = new Map(nodes.map((n) => [n.id, n.wide]));
const travel = (path: string[]) => {
  let length = 0;
  for (let i = 1; i < path.length; i += 1) {
    const a = pos.get(path[i - 1])!;
    const b = pos.get(path[i])!;
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return length / SPEED;
};

const probe = { color: COLORS.blue, label: "Probe, TTL 1, 2, 3, 4" };
const exceeded = { color: COLORS.amber, label: "Time exceeded, back from the router" };
const reply = { color: COLORS.green, label: "Reply from the destination" };

const flows: MapFlow[] = [];
const rows: { text: string; from: number }[] = [];
let clock = 0;
hops.forEach((hop, i) => {
  const out = ["pc", ...hops.slice(0, i + 1)];
  const last = i === hops.length - 1;
  const there = travel(out);
  flows.push({ path: out, at: clock, speed: SPEED, drop: !last, text: String(i + 1), ...probe });
  const back = [...out].reverse();
  flows.push({ path: back, at: clock + there + 0.15, speed: SPEED, ...(last ? reply : exceeded) });
  const done = clock + there + 0.15 + travel(back);
  const node = nodes.find((n) => n.id === hop)!;
  rows.push({ text: `${i + 1}   ${node.detail}`, from: done });
  clock = done + 0.3;
});

const tables: MapTable[] = [
  {
    node: "pc",
    title: "tracert 203.0.113.10",
    place: "below",
    width: 170,
    shift: { x: 60, y: 0 },
    narrowShift: { x: 110, y: 290 },
    rows,
  },
];

export function TracerouteTtl() {
  return (
    <NetworkMap
      title="Traceroute, one hop at a time"
      description="Traceroute sends probes with a TTL of 1, then 2, 3 and 4. Each router lowers the TTL by one; the router where it reaches zero drops the probe and sends back an ICMP time exceeded message, revealing its address. The last probe reaches the website, which replies. The trace lists every hop in order."
      nodes={nodes}
      links={links}
      flows={flows}
      tables={tables}
      loop={clock + 2}
      size={{ wide: [760, 380], narrow: [340, 600] }}
    />
  );
}
