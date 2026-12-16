"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A change lands in the running configuration (RAM) at once, but survives a reload only after it is saved to the startup configuration.
const nodes: MapNode[] = [
  { id: "admin", glyph: "laptop", label: "Admin laptop", detail: "10.0.99.5", mono: true, wide: { x: 80, y: 170 }, narrow: { x: 60, y: 80 } },
  { id: "router", glyph: "router", label: "Router", detail: "10.0.99.11", mono: true, wide: { x: 340, y: 170 }, narrow: { x: 170, y: 190 } },
  { id: "backup", glyph: "server", label: "Backup server", detail: "10.0.99.30", mono: true, wide: { x: 600, y: 170 }, narrow: { x: 270, y: 350 } },
];

const links: MapLink[] = [
  { from: "admin", to: "router" },
  { from: "router", to: "backup" },
];

const zones: MapZone[] = [
  { label: "Management network 10.0.99.0/24", tone: "closet", wide: { x: 14, y: 14, w: 672, h: 320 }, narrow: { x: 8, y: 8, w: 324, h: 470 } },
];

const flows: MapFlow[] = [
  { path: ["admin", "router"], at: 0, speed: 160, text: "cfg", color: COLORS.amber, label: "A configuration change" },
  { path: ["admin", "router"], at: 5, speed: 160, text: "wr", color: COLORS.green, label: "copy running-config startup-config" },
  { path: ["router", "backup"], at: 9.5, speed: 160, text: "cp", color: COLORS.cyan, label: "Backup copy to a server" },
];

const tags: MapTag[] = [
  { node: "router", text: "Reload now: change lost", color: COLORS.red, from: 3, to: 4.8, place: "above" },
  { node: "router", text: "Reload now: change kept", color: COLORS.green, from: 8, to: 9.6, place: "above" },
  { node: "backup", text: "Safe copy", color: COLORS.cyan, from: 11, to: 14, place: "above" },
];

const tables: MapTable[] = [
  {
    node: "router",
    title: "Running config (RAM)",
    place: "below",
    width: 190,
    shift: { x: -110, y: 0 },
    narrowShift: { x: 0, y: 0 },
    rows: [
      { text: "hostname R1", from: 0 },
      { text: "ntp server 10.0.99.10", from: 1.4 },
    ],
  },
  {
    node: "router",
    title: "Startup config (NVRAM)",
    place: "below",
    width: 190,
    shift: { x: 110, y: 0 },
    narrowShift: { x: 0, y: 95 },
    rows: [
      { text: "hostname R1", from: 0 },
      { text: "ntp server 10.0.99.10", from: 6.4 },
    ],
  },
];

export function RunningStartupConfig() {
  return (
    <NetworkMap
      title="Running and startup configuration"
      description="An admin sends a configuration change to a router. It appears in the running configuration in RAM at once, but a reload at that moment would lose it. The admin then saves with copy running-config startup-config, so a reload would keep the change, and the router sends a backup copy to a server."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={15}
      size={{ wide: [700, 350], narrow: [340, 490] }}
    />
  );
}
