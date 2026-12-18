"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Linux module 72, lesson 2: Prometheus pulls metrics from node_exporter on each server, stores them, and an alert rule that stays true sends an alert through Alertmanager to the on-call phone.
const nodes: MapNode[] = [
  { id: "web", glyph: "server", label: "web01", detail: "node_exporter :9100", wide: { x: 110, y: 110 }, narrow: { x: 80, y: 80 } },
  { id: "db", glyph: "server", label: "db01", detail: "node_exporter :9100", wide: { x: 110, y: 310 }, narrow: { x: 80, y: 230 } },
  { id: "prom", glyph: "server", label: "Prometheus", detail: "stores metrics", wide: { x: 340, y: 210 }, narrow: { x: 250, y: 150 } },
  { id: "am", glyph: "server", label: "Alertmanager", wide: { x: 540, y: 110 }, narrow: { x: 250, y: 280 } },
  { id: "phone", glyph: "phone", label: "On-call phone", wide: { x: 650, y: 310 }, narrow: { x: 250, y: 390 } },
];

const links: MapLink[] = [
  { from: "web", to: "prom" },
  { from: "db", to: "prom" },
  { from: "prom", to: "am" },
  { from: "am", to: "phone", kind: "wireless" },
];

const zones: MapZone[] = [
  { label: "Linux servers", tone: "lan", wide: { x: 14, y: 14, w: 196, h: 392 }, narrow: { x: 8, y: 8, w: 164, h: 300 } },
  { label: "Monitoring host", tone: "closet", wide: { x: 260, y: 14, w: 466, h: 392 }, narrow: { x: 190, y: 8, w: 142, h: 410 } },
];

const flows: MapFlow[] = [
  { path: ["prom", "web"], roundTrip: true, color: COLORS.green, label: "Scrape: Prometheus pulls /metrics", at: 0, speed: 150, count: 2, gap: 5, quiet: true },
  { path: ["prom", "db"], roundTrip: true, color: COLORS.green, label: "Scrape: Prometheus pulls /metrics", at: 0.6, speed: 150, count: 2, gap: 5, quiet: true },
  { path: ["prom", "am"], color: COLORS.red, label: "Alert: rule true for its for duration", at: 10, speed: 140, text: "!" },
  { path: ["am", "phone"], color: COLORS.violet, label: "Notification to on-call", at: 12.5, speed: 130, count: 2, gap: 1, text: "!" },
];

const tags: MapTag[] = [
  { node: "db", text: "disk 92% full", place: "below", color: COLORS.red, from: 6, to: 24 },
  { node: "prom", text: "rule: for 10m", place: "below", color: COLORS.amber, from: 8, to: 24 },
  { node: "phone", text: "paged", place: "below", color: COLORS.violet, from: 15, to: 24 },
];

export function MetricsScrapeAlert() {
  return (
    <NetworkMap
      title="Scrape, store, alert"
      description="Prometheus asks the exporter on each Linux server for its metrics at regular intervals and stores them. When a disk metric stays above its alert threshold for the full waiting time, Prometheus sends an alert to Alertmanager, which notifies the on-call phone."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={24}
      size={{ wide: [740, 420], narrow: [340, 440] }}
    />
  );
}
