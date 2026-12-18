"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Logs from a VM, Key Vault and the activity log flow into a Log Analytics workspace; a KQL query reads it and an alert reaches an action group.
const nodes: MapNode[] = [
  { id: "vm", glyph: "server", label: "VM", detail: "Monitor agent", wide: { x: 80, y: 70 }, narrow: { x: 60, y: 70 } },
  { id: "kv", glyph: "server", label: "Key Vault", detail: "Diagnostic setting", wide: { x: 80, y: 170 }, narrow: { x: 60, y: 160 } },
  { id: "act", glyph: "cloud", label: "Activity log", detail: "Diagnostic setting", wide: { x: 80, y: 270 }, narrow: { x: 60, y: 250 } },
  { id: "ws", glyph: "controller", label: "Workspace", detail: "Log Analytics", wide: { x: 390, y: 170 }, narrow: { x: 180, y: 165 } },
  { id: "analyst", glyph: "laptop", label: "Analyst", detail: "KQL query", wide: { x: 690, y: 70 }, narrow: { x: 290, y: 75 } },
  { id: "phone", glyph: "phone", label: "Phone", detail: "SMS", wide: { x: 590, y: 270 }, narrow: { x: 290, y: 215 } },
  { id: "mail", glyph: "laptop", label: "Email", detail: "On-call", wide: { x: 700, y: 270 }, narrow: { x: 290, y: 325 } },
];

const links: MapLink[] = [
  { from: "vm", to: "ws" },
  { from: "kv", to: "ws" },
  { from: "act", to: "ws" },
  { from: "analyst", to: "ws" },
  { from: "ws", to: "phone" },
  { from: "ws", to: "mail" },
];

const zones: MapZone[] = [
  { label: "Azure", tone: "lan", wide: { x: 8, y: 8, w: 500, h: 340 }, narrow: { x: 8, y: 8, w: 218, h: 290 } },
  { label: "Action group", tone: "lan2", wide: { x: 530, y: 212, w: 222, h: 136 }, narrow: { x: 230, y: 165, w: 102, h: 250 } },
];

const LOG = { color: COLORS.blue, label: "Log data", speed: 170, quiet: true };
const flows: MapFlow[] = [
  { path: ["vm", "ws"], at: 0, ...LOG, count: 2, gap: 0.6 },
  { path: ["kv", "ws"], at: 0.3, ...LOG, count: 2, gap: 0.6 },
  { path: ["act", "ws"], at: 0.6, ...LOG, count: 2, gap: 0.6 },
  { path: ["analyst", "ws"], at: 4.2, color: COLORS.amber, label: "Query and result", speed: 170, roundTrip: true },
  { path: ["ws", "phone"], at: 7.4, color: COLORS.red, label: "Alert", speed: 170 },
  { path: ["ws", "mail"], at: 7.4, color: COLORS.red, label: "Alert", speed: 170 },
];

const tags: MapTag[] = [
  { node: "ws", text: "Tables fill", place: "below", color: COLORS.blue, from: 2.4, to: 4.2, shift: { x: 0, y: 4 }, narrowShift: { x: 0, y: 4 } },
  { node: "analyst", text: "Failed sign-ins: 14", place: "below", color: COLORS.amber, from: 5.6, only: "wide" },
  { node: "analyst", text: "Failed sign-ins: 14", place: "above", color: COLORS.amber, from: 5.6, narrowShift: { x: -25, y: 0 }, only: "narrow" },
  { node: "ws", text: "Alert rule fires", place: "below", color: COLORS.red, from: 6.8, shift: { x: 0, y: 4 }, narrowShift: { x: 0, y: 4 } },
];

export function LogAnalyticsPipeline() {
  return (
    <NetworkMap
      title="From a log line to an alert in Log Analytics"
      description="A VM with the monitoring agent, a Key Vault and the subscription's activity log send their logs into one Log Analytics workspace. An analyst runs a query against it, and an alert rule that matches fires and notifies an action group by phone and email."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={11.5}
      size={{ wide: [760, 360], narrow: [340, 425] }}
    />
  );
}
