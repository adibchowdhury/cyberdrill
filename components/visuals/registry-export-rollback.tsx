"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// reg export saves a key to a .reg file; a change can then be undone with reg import.
const nodes: MapNode[] = [
  { id: "admin", glyph: "laptop", label: "Admin", detail: "PowerShell or regedit", wide: { x: 100, y: 110 }, narrow: { x: 80, y: 70 } },
  { id: "key", glyph: "server", label: "Registry key", detail: "HKLM\\Software\\Contoso", wide: { x: 370, y: 220 }, narrow: { x: 225, y: 215 } },
  { id: "bak", glyph: "host", label: "Backup file", detail: "contoso.reg", wide: { x: 630, y: 310 }, narrow: { x: 110, y: 430 } },
];

const links: MapLink[] = [
  { from: "admin", to: "key" },
  { from: "key", to: "bak" },
];

const zones: MapZone[] = [
  { label: "This server", tone: "lan", wide: { x: 8, y: 20, w: 460, h: 290 }, narrow: { x: 8, y: 8, w: 324, h: 330 } },
  { label: "Safe copy", tone: "lan2", wide: { x: 530, y: 230, w: 202, h: 160 }, narrow: { x: 8, y: 360, w: 324, h: 165 } },
];

const flows: MapFlow[] = [
  { path: ["key", "bak"], color: COLORS.blue, label: "Export: save a backup first", at: 0.5, speed: 150 },
  { path: ["admin", "key"], color: COLORS.amber, label: "Change a value", at: 4.5, speed: 150 },
  { path: ["bak", "key"], color: COLORS.green, label: "Import: roll the change back", at: 9.5, speed: 150 },
];

const tags: MapTag[] = [
  { node: "key", text: "Mode = 0", place: "above", color: COLORS.blue, from: 0, to: 6.5 },
  { node: "key", text: "Mode = 1 (breaks the app)", place: "above", color: COLORS.red, from: 6.5, to: 11.5 },
  { node: "key", text: "Mode = 0", place: "above", color: COLORS.green, from: 11.5, to: 14 },
  { node: "bak", text: "Mode = 0", place: "below", color: COLORS.blue, from: 2, to: 14, only: "wide" },
  { node: "bak", text: "Mode = 0", place: "right", color: COLORS.blue, from: 2, to: 14, only: "narrow", shift: { x: 0, y: 0 } },
];

export function RegistryExportRollback() {
  return (
    <NetworkMap
      title="Export a registry key before you change it"
      description="A copy of the registry key is exported to a .reg file while its value is Mode = 0. When the admin changes the value to Mode = 1 and it breaks the application, importing the .reg file puts Mode = 0 back."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 400], narrow: [340, 540] }}
    />
  );
}
