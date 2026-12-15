"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode } from "@/components/visuals/network-map";

// Three links side by side: bandwidth is how many packets fit at once, latency is how long each one takes.
const row = (id: string, y: number, ny: number): MapNode[] => [
  { id: `${id}-pc`, glyph: "host", label: "PC", wide: { x: 70, y }, narrow: { x: 40, y: ny } },
  { id: `${id}-server`, glyph: "server", label: "Server", wide: { x: 650, y }, narrow: { x: 300, y: ny } },
];

const nodes: MapNode[] = [...row("fast", 60, 54), ...row("thin", 175, 174), ...row("far", 290, 294)];

const links: MapLink[] = [
  { from: "fast-pc", to: "fast-server", label: "1 Gbps · 5 ms" },
  { from: "thin-pc", to: "thin-server", label: "10 Mbps · 5 ms" },
  { from: "far-pc", to: "far-server", label: "1 Gbps · 600 ms (satellite)" },
];

const flows: MapFlow[] = [
  { path: ["fast-pc", "fast-server"], color: COLORS.blue, label: "High bandwidth: many packets at once", at: 0, count: 12, gap: 0.16, speed: 200 },
  { path: ["thin-pc", "thin-server"], color: COLORS.amber, label: "Low bandwidth: few packets per second", at: 0, count: 3, gap: 1.3, speed: 200 },
  { path: ["far-pc", "far-server"], color: COLORS.pink, label: "High latency: each packet arrives late", at: 0, count: 12, gap: 0.16, speed: 70 },
];

export function BandwidthLatency() {
  return (
    <NetworkMap
      title="Bandwidth and latency"
      description="Three links side by side. A high-bandwidth link carries a dense stream of packets, a low-bandwidth link carries only a few per second, and a long satellite link carries many packets that each take much longer to arrive."
      nodes={nodes}
      links={links}
      flows={flows}
      loop={11}
      size={{ wide: [720, 340], narrow: [340, 340] }}
    />
  );
}
