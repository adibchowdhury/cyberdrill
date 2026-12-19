"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Log lines leave two servers through a shipper to a central log server; a burst of errors matches an alert rule that pages the on-call phone.
const nodes: MapNode[] = [
  { id: "web", glyph: "server", label: "web1", wide: { x: 80, y: 80 }, narrow: { x: 80, y: 50 } },
  { id: "app", glyph: "server", label: "app1", wide: { x: 80, y: 250 }, narrow: { x: 260, y: 50 } },
  { id: "ship", glyph: "host", label: "Log shipper", detail: "rsyslog", wide: { x: 270, y: 165 }, narrow: { x: 170, y: 150 } },
  { id: "store", glyph: "server", label: "Central logs", detail: "192.0.2.50", mono: true, wide: { x: 450, y: 165 }, narrow: { x: 170, y: 250 } },
  { id: "rule", glyph: "controller", label: "Alert rule", wide: { x: 650, y: 80 }, narrow: { x: 90, y: 385 } },
  { id: "phone", glyph: "phone", label: "On-call phone", wide: { x: 650, y: 250 }, narrow: { x: 250, y: 385 } },
];

const links: MapLink[] = [
  { from: "web", to: "ship" },
  { from: "app", to: "ship" },
  { from: "ship", to: "store" },
  { from: "store", to: "rule" },
  { from: "rule", to: "phone", kind: "wireless" },
];

const zones: MapZone[] = [
  { label: "Servers", tone: "lan", wide: { x: 14, y: 8, w: 132, h: 314 }, narrow: { x: 8, y: 8, w: 324, h: 120 } },
  { label: "Central logging", tone: "closet", wide: { x: 360, y: 90, w: 180, h: 150 }, narrow: { x: 8, y: 200, w: 324, h: 105 } },
  { label: "Alerting", tone: "wan", wide: { x: 560, y: 8, w: 190, h: 314 }, narrow: { x: 8, y: 320, w: 324, h: 142 } },
];

const SPEED = 190;
const LOG = { color: COLORS.amber, label: "Log lines", speed: SPEED, quiet: true };
const ERR = { color: COLORS.red, label: "Error lines", speed: SPEED, quiet: true };

const flows: MapFlow[] = [
  { path: ["web", "ship", "store"], at: 0, count: 3, gap: 0.6, ...LOG },
  { path: ["app", "ship", "store"], at: 0.3, count: 3, gap: 0.6, ...LOG },
  // A burst of errors from app1.
  { path: ["app", "ship", "store"], at: 4.4, count: 4, gap: 0.35, ...ERR },
  // The rule matches the stored errors, then pages the phone.
  { path: ["store", "rule"], at: 7.4, color: COLORS.violet, label: "Rule checks stored logs", speed: SPEED },
  { path: ["rule", "phone"], at: 8.8, count: 2, gap: 0.7, color: COLORS.cyan, label: "Page to on-call", speed: SPEED },
];

const tags: MapTag[] = [
  { node: "store", text: "Searchable copy", place: "below", color: COLORS.green, from: 2.5, shift: { x: 0, y: 14 }, narrowShift: { x: 0, y: 14 } },
  { node: "rule", text: "5+ errors in 1 min", place: "below", color: COLORS.violet, from: 7.8, shift: { x: 0, y: 14 }, narrowShift: { x: 0, y: 14 } },
  { node: "phone", text: "Paged", place: "below", color: COLORS.cyan, from: 10.2, shift: { x: 0, y: 14 }, narrowShift: { x: 0, y: 14 } },
];

export function LogShipAlert() {
  return (
    <NetworkMap
      title="From a log line to a page"
      description="Two servers send their log lines through a shipper to a central log server. When a burst of error lines arrives, an alert rule matches them and pages the on-call phone."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={14}
      size={{ wide: [760, 330], narrow: [340, 470] }}
    />
  );
}
