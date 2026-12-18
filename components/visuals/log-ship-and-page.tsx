"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Linux module 17, lesson 5: web and database servers forward syslog over TCP to a central log server; an alert rule matches and pages the on-call phone.
const nodes: MapNode[] = [
  { id: "web", glyph: "server", label: "web01", detail: "rsyslog client", wide: { x: 110, y: 110 }, narrow: { x: 80, y: 80 } },
  { id: "db", glyph: "server", label: "db01", detail: "rsyslog client", wide: { x: 110, y: 310 }, narrow: { x: 80, y: 220 } },
  { id: "switch", glyph: "switch", label: "Switch", wide: { x: 300, y: 210 }, narrow: { x: 80, y: 340 } },
  { id: "loghost", glyph: "server", label: "loghost", detail: "TCP 514, stored copy", wide: { x: 490, y: 210 }, narrow: { x: 250, y: 220 } },
  { id: "phone", glyph: "phone", label: "On-call phone", wide: { x: 650, y: 330 }, narrow: { x: 250, y: 380 } },
];

const links: MapLink[] = [
  { from: "web", to: "switch" },
  { from: "db", to: "switch" },
  { from: "switch", to: "loghost" },
  { from: "loghost", to: "phone", kind: "wireless" },
];

const zones: MapZone[] = [
  { label: "Servers", tone: "lan", wide: { x: 14, y: 14, w: 186, h: 392 }, narrow: { x: 8, y: 8, w: 164, h: 300 } },
  { label: "Central logging", tone: "closet", wide: { x: 390, y: 14, w: 336, h: 392 }, narrow: { x: 190, y: 8, w: 142, h: 410 } },
];

const flows: MapFlow[] = [
  { path: ["web", "switch", "loghost"], color: COLORS.amber, label: "Log lines over TCP", at: 0, speed: 150, count: 3, gap: 1.1, quiet: true },
  { path: ["db", "switch", "loghost"], color: COLORS.amber, label: "Log lines over TCP", at: 0.5, speed: 150, count: 3, gap: 1.1, quiet: true },
  { path: ["db", "switch", "loghost"], color: COLORS.red, label: "Error line: alert rule matches", at: 6.5, speed: 150, text: "!" },
  { path: ["loghost", "phone"], color: COLORS.violet, label: "Page to on-call", at: 10, speed: 130, count: 2, gap: 1, text: "!" },
];

const tags: MapTag[] = [
  { node: "loghost", text: "copy survives a failed server", place: "above", color: COLORS.green, from: 4, to: 24 },
  { node: "db", text: "disk error", place: "below", color: COLORS.red, from: 6, to: 12 },
  { node: "phone", text: "paged", place: "below", color: COLORS.violet, from: 12.5, to: 24 },
];

export function LogShipAndPage() {
  return (
    <NetworkMap
      title="From a server log to a page"
      description="Two servers forward their log lines over TCP through a switch to a central log server, which keeps a copy. When an error line from the database server matches an alert rule, the log server sends a page to the on-call phone."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={24}
      size={{ wide: [740, 420], narrow: [340, 430] }}
    />
  );
}
