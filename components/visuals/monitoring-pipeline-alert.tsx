"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Linux module 72, lesson 2: Prometheus pulls metrics from exporters, logs go to a central store, and a firing alert rule pages the on-call phone.
const nodes: MapNode[] = [
  { id: "web1", glyph: "server", label: "web1", detail: "node_exporter", wide: { x: 85, y: 95 }, narrow: { x: 85, y: 60 } },
  { id: "db1", glyph: "server", label: "db1", detail: "node_exporter", wide: { x: 85, y: 275 }, narrow: { x: 255, y: 60 } },
  { id: "prom", glyph: "controller", label: "Prometheus", detail: "pulls metrics", wide: { x: 310, y: 95 }, narrow: { x: 85, y: 215 } },
  { id: "logs", glyph: "server", label: "Log store", detail: "central logs", wide: { x: 310, y: 275 }, narrow: { x: 255, y: 215 } },
  { id: "alert", glyph: "controller", label: "Alertmanager", detail: "routes alerts", wide: { x: 495, y: 95 }, narrow: { x: 85, y: 320 } },
  { id: "phone", glyph: "phone", label: "On-call phone", wide: { x: 650, y: 95 }, narrow: { x: 255, y: 420 } },
];

const links: MapLink[] = [
  { from: "prom", to: "web1" },
  { from: "prom", to: "db1" },
  { from: "web1", to: "logs" },
  { from: "db1", to: "logs" },
  { from: "prom", to: "alert" },
  { from: "alert", to: "phone" },
];

const zones: MapZone[] = [
  { label: "Servers", tone: "lan", wide: { x: 14, y: 14, w: 160, h: 346 }, narrow: { x: 8, y: 8, w: 324, h: 112 } },
  { label: "Central monitoring", tone: "lan2", wide: { x: 220, y: 14, w: 340, h: 346 }, narrow: { x: 8, y: 140, w: 324, h: 236 } },
  { label: "On call", tone: "internet", wide: { x: 580, y: 14, w: 146, h: 346 }, narrow: { x: 8, y: 392, w: 324, h: 100 } },
];

const flows: MapFlow[] = [
  { path: ["prom", "web1"], roundTrip: true, at: 0.5, speed: 120, color: COLORS.blue, label: "Metrics scrape" },
  { path: ["prom", "db1"], roundTrip: true, at: 1.3, speed: 120, color: COLORS.blue, label: "Metrics scrape" },
  { path: ["web1", "logs"], at: 3, speed: 120, quiet: true, color: COLORS.violet, label: "Logs shipped" },
  { path: ["db1", "logs"], at: 3.8, speed: 120, quiet: true, color: COLORS.violet, label: "Logs shipped" },
  { path: ["prom", "web1"], roundTrip: true, at: 6, speed: 120, color: COLORS.blue, label: "Metrics scrape" },
  { path: ["prom", "db1"], roundTrip: true, at: 6.8, speed: 120, color: COLORS.blue, label: "Metrics scrape" },
  { path: ["prom", "alert", "phone"], at: 10, speed: 120, color: COLORS.red, label: "Alert page" },
];

const tags: MapTag[] = [
  { node: "web1", text: ":9100/metrics", mono: true, place: "below", color: COLORS.blue },
  { node: "db1", text: "disk 96% full", place: "below", color: COLORS.red, from: 7.5, to: 15 },
  { node: "prom", text: "rule: disk > 90%", place: "below", color: COLORS.amber, from: 8.5, to: 15 },
  { node: "phone", text: "page sent", place: "below", color: COLORS.green, from: 12, to: 15 },
];

export function MonitoringPipelineAlert() {
  return (
    <NetworkMap
      title="Metrics, logs and an alert that pages you"
      description="Two servers run node_exporter. Prometheus pulls their metrics on a schedule, and the servers also ship logs to a central log store. When one server's disk passes 90 percent, a Prometheus alert rule fires, Alertmanager routes it, and the on-call phone is paged."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={15}
      size={{ wide: [740, 372], narrow: [340, 505] }}
    />
  );
}
