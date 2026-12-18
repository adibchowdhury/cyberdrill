"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// After ransomware, a clean backup is restored into an isolated network in priority order:
// identity first, then the core application, then the file shares, and only then are users let back in.
const nodes: MapNode[] = [
  { id: "backup", glyph: "cloud", label: "Clean backup", detail: "Before the attack", wide: { x: 80, y: 190 }, narrow: { x: 55, y: 205 } },
  { id: "dc", glyph: "server", label: "Identity", detail: "10.0.30.10", mono: true, wide: { x: 340, y: 70 }, narrow: { x: 170, y: 90 } },
  { id: "app", glyph: "server", label: "Core app", detail: "10.0.30.20", mono: true, wide: { x: 340, y: 190 }, narrow: { x: 170, y: 205 } },
  { id: "files", glyph: "server", label: "File shares", detail: "10.0.30.30", mono: true, wide: { x: 340, y: 310 }, narrow: { x: 170, y: 320 } },
  { id: "users", glyph: "laptop", label: "Staff", detail: "Back at work", wide: { x: 610, y: 190 }, narrow: { x: 285, y: 205 } },
];

const links: MapLink[] = [
  { from: "backup", to: "dc", kind: "wan" },
  { from: "backup", to: "app", kind: "wan" },
  { from: "backup", to: "files", kind: "wan" },
  { from: "app", to: "users" },
  { from: "files", to: "users" },
];

const zones: MapZone[] = [
  { label: "Offsite", tone: "wan", wide: { x: 14, y: 14, w: 150, h: 346 }, narrow: { x: 8, y: 8, w: 92, h: 424 } },
  { label: "Isolated recovery network", tone: "lan2", wide: { x: 220, y: 14, w: 250, h: 346 }, narrow: { x: 108, y: 8, w: 118, h: 424 } },
  { label: "Office", tone: "lan", wide: { x: 520, y: 14, w: 166, h: 346 }, narrow: { x: 234, y: 8, w: 98, h: 424 } },
];

const restore = { color: COLORS.green, label: "Restore from the clean backup" };
const service = { color: COLORS.blue, label: "Users reconnect last" };

const flows: MapFlow[] = [
  { path: ["backup", "dc"], at: 0, count: 2, gap: 0.7, speed: 150, ...restore },
  { path: ["backup", "app"], at: 4, count: 2, gap: 0.7, speed: 150, ...restore },
  { path: ["backup", "files"], at: 8, count: 2, gap: 0.7, speed: 150, ...restore },
  { path: ["app", "users"], at: 12, speed: 150, ...service },
  { path: ["files", "users"], at: 12.4, speed: 150, ...service },
];

const step = (id: string, from: number, up: number): MapTag[] => [
  { node: id, text: "Restoring", color: COLORS.amber, place: "above", from, to: up, shift: { x: 0, y: -2 }, narrowShift: { x: 0, y: -2 } },
  { node: id, text: "Scanned, online", color: COLORS.green, place: "above", from: up, to: 15, shift: { x: 0, y: -2 }, narrowShift: { x: 0, y: -2 } },
];

const tags: MapTag[] = [...step("dc", 0, 3), ...step("app", 4, 7), ...step("files", 8, 11)];

export function RestorePriorityOrder() {
  return (
    <NetworkMap
      title="Restoring in priority order"
      description="A clean offsite backup is restored into an isolated recovery network. The identity server comes back first, then the core application, then the file shares, each scanned before it is marked online. Only then do staff reconnect to the restored services."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={15}
      size={{ wide: [700, 374], narrow: [340, 440] }}
    />
  );
}
