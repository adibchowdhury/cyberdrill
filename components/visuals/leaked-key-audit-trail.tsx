"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A leaked access key is used from an unknown address, the calls show up in the audit log,
// then a responder revokes the key and the next attempt is refused.
const nodes: MapNode[] = [
  { id: "thief", glyph: "laptop", label: "Unknown host", detail: "203.0.113.45", mono: true, wide: { x: 80, y: 105 }, narrow: { x: 80, y: 70 } },
  { id: "api", glyph: "cloud", label: "Cloud APIs", detail: "Access key in use", wide: { x: 330, y: 105 }, narrow: { x: 250, y: 70 } },
  { id: "log", glyph: "server", label: "Audit log", detail: "Separate account", wide: { x: 585, y: 105 }, narrow: { x: 250, y: 215 } },
  { id: "admin", glyph: "laptop", label: "Security team", detail: "10.0.5.12", mono: true, wide: { x: 330, y: 290 }, narrow: { x: 80, y: 360 } },
];

const links: MapLink[] = [
  { from: "thief", to: "api", kind: "wan" },
  { from: "api", to: "log", kind: "fiber" },
  { from: "admin", to: "api" },
];

const zones: MapZone[] = [
  { label: "Internet", tone: "internet", wide: { x: 14, y: 14, w: 150, h: 346 }, narrow: { x: 8, y: 8, w: 150, h: 140 } },
  { label: "Cloud account", tone: "lan2", wide: { x: 190, y: 14, w: 496, h: 346 }, narrow: { x: 8, y: 160, w: 324, h: 150 } },
  { label: "Responders", tone: "lan", wide: { x: 190, y: 220, w: 496, h: 140 }, narrow: { x: 8, y: 320, w: 324, h: 112 } },
];

const misuse = { color: COLORS.red, label: "Calls made with the stolen key" };
const audit = { color: COLORS.amber, label: "Audit events recorded" };
const revoke = { color: COLORS.green, label: "Responder revokes the key" };

const flows: MapFlow[] = [
  { path: ["thief", "api"], roundTrip: true, at: 0, count: 2, gap: 1.2, speed: 160, ...misuse },
  { path: ["api", "log"], at: 1.5, count: 2, gap: 1.2, speed: 160, ...audit },
  { path: ["admin", "api"], at: 6.5, speed: 160, ...revoke },
  { path: ["thief", "api"], drop: true, at: 10, speed: 160, ...misuse },
];

const tags: MapTag[] = [
  { node: "api", text: "Key active", color: COLORS.red, place: "above", from: 0, to: 7.5, shift: { x: 0, y: -4 }, narrowShift: { x: 0, y: -4 } },
  { node: "api", text: "Key revoked", color: COLORS.green, place: "above", from: 8, to: 14, shift: { x: 0, y: -4 }, narrowShift: { x: 0, y: -4 } },
];

const tables: MapTable[] = [
  {
    node: "log",
    title: "Source IP 203.0.113.45",
    rows: [{ text: "ListBuckets", from: 2 }, { text: "GetObject", from: 3.2 }, { text: "Key disabled", from: 8 }],
    place: "below",
    width: 150,
    shift: { x: 0, y: 4 },
    narrowShift: { x: -30, y: 0 },
  },
];

export function LeakedKeyAuditTrail() {
  return (
    <NetworkMap
      title="A leaked access key in the audit log"
      description="An unknown host at a documentation IP address uses a leaked access key to call cloud APIs. Each call is written to the audit log with its source address. A security responder then revokes the key, and the next attempt from the unknown host is refused."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={14}
      size={{ wide: [700, 374], narrow: [340, 440] }}
    />
  );
}
