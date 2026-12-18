"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Normal orders are processed; a poison message fails three times and lands in the dead-letter queue.
const nodes: MapNode[] = [
  { id: "orders", glyph: "server", label: "Order service", wide: { x: 70, y: 150 }, narrow: { x: 170, y: 50 } },
  { id: "queue", glyph: "switch", label: "Orders queue", detail: "Service Bus", wide: { x: 300, y: 150 }, narrow: { x: 90, y: 170 } },
  { id: "dlq", glyph: "controller", label: "Dead-letter queue", wide: { x: 300, y: 300 }, narrow: { x: 90, y: 360 } },
  { id: "wa", glyph: "host", label: "Worker A", wide: { x: 590, y: 70 }, narrow: { x: 255, y: 175 } },
  { id: "wb", glyph: "host", label: "Worker B", wide: { x: 590, y: 220 }, narrow: { x: 255, y: 300 } },
];

const links: MapLink[] = [
  { from: "orders", to: "queue" },
  { from: "queue", to: "wa" },
  { from: "queue", to: "wb" },
  { from: "queue", to: "dlq" },
];

const zones: MapZone[] = [
  { label: "Producer", tone: "internet", wide: { x: 14, y: 90, w: 120, h: 120 }, narrow: { x: 8, y: 8, w: 324, h: 100 } },
  { label: "Service Bus namespace", tone: "wan", wide: { x: 190, y: 14, w: 230, h: 340 }, narrow: { x: 8, y: 125, w: 150, h: 330 } },
  { label: "Workers", tone: "lan", wide: { x: 500, y: 14, w: 222, h: 270 }, narrow: { x: 175, y: 125, w: 157, h: 250 } },
];

const flows: MapFlow[] = [
  { path: ["orders", "queue"], color: COLORS.green, label: "Normal order", at: 0, count: 2, gap: 1 },
  { path: ["queue", "wb"], roundTrip: true, color: COLORS.green, label: "Normal order", at: 2.2 },
  { path: ["queue", "wa"], drop: true, color: COLORS.red, label: "Poison message fails and retries", at: 5 },
  { path: ["queue", "wa"], drop: true, color: COLORS.red, label: "Poison message fails and retries", at: 7 },
  { path: ["queue", "wa"], drop: true, color: COLORS.red, label: "Poison message fails and retries", at: 9 },
  { path: ["queue", "dlq"], color: COLORS.amber, label: "Dead-lettered after max delivery count", at: 11.2 },
];

const tags: MapTag[] = [
  { node: "wa", text: "fail 1", place: "above", only: "wide", color: COLORS.red, from: 6.2, to: 8 },
  { node: "wa", text: "fail 2", place: "above", only: "wide", color: COLORS.red, from: 8, to: 10 },
  { node: "wa", text: "fail 3", place: "above", only: "wide", color: COLORS.red, from: 10, to: 13 },
  { node: "wa", text: "fail 1", place: "below", only: "narrow", color: COLORS.red, from: 6.2, to: 8 },
  { node: "wa", text: "fail 2", place: "below", only: "narrow", color: COLORS.red, from: 8, to: 10 },
  { node: "wa", text: "fail 3", place: "below", only: "narrow", color: COLORS.red, from: 10, to: 13 },
  { node: "dlq", text: "kept for review", place: "right", only: "wide", color: COLORS.amber, from: 13, to: 15.5 },
  { node: "dlq", text: "kept for review", place: "below", only: "narrow", color: COLORS.amber, from: 13, to: 15.5 },
];

export function ServiceBusDeadLetter() {
  return (
    <NetworkMap
      title="A poison message ends in the dead-letter queue"
      description="An order service sends messages to a Service Bus queue and workers process them. A normal message is handled by worker B, but a poison message fails on worker A three times in a row, so the queue moves it to the dead-letter queue where it is kept for review."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={16}
      size={{ wide: [740, 380], narrow: [340, 480] }}
    />
  );
}
