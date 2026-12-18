"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Editing a configuration file safely: back up, edit, test, then reload.
const nodes: MapNode[] = [
  { id: "terminal", glyph: "laptop", label: "Terminal", detail: "SSH session", wide: { x: 70, y: 180 }, narrow: { x: 170, y: 55 } },
  { id: "editor", glyph: "host", label: "nano or vim", detail: "edits the file", wide: { x: 270, y: 90 }, narrow: { x: 85, y: 165 } },
  { id: "config", glyph: "server", label: "Config file", detail: "under /etc", wide: { x: 480, y: 90 }, narrow: { x: 255, y: 165 } },
  { id: "backup", glyph: "server", label: "Backup copy", detail: "file.bak", wide: { x: 480, y: 270 }, narrow: { x: 255, y: 305 } },
  { id: "service", glyph: "controller", label: "Service", detail: "reads the file", wide: { x: 660, y: 180 }, narrow: { x: 85, y: 440 } },
];

const links: MapLink[] = [
  { from: "terminal", to: "editor" },
  { from: "editor", to: "config" },
  { from: "config", to: "backup" },
  { from: "config", to: "service" },
];

const zones: MapZone[] = [
  { label: "You", tone: "lan", wide: { x: 14, y: 14, w: 230, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 210 } },
  { label: "The server", tone: "lan2", wide: { x: 256, y: 14, w: 470, h: 332 }, narrow: { x: 8, y: 230, w: 324, h: 280 } },
];

const flows: MapFlow[] = [
  { path: ["config", "backup"], color: COLORS.amber, label: "1. Copy a backup first", at: 0, speed: 150 },
  { path: ["terminal", "editor", "config"], color: COLORS.blue, label: "2. Edit and save one change", at: 3, speed: 150 },
  { path: ["config", "service"], color: COLORS.green, label: "3. Test, then reload", at: 7, speed: 150 },
];

const tags: MapTag[] = [
  { node: "config", text: "unchanged", place: "above", color: COLORS.amber, from: 0, to: 4.5 },
  { node: "config", text: "changed", place: "above", color: COLORS.blue, from: 5, to: 12 },
  { node: "service", text: "syntax OK", place: "below", color: COLORS.green, from: 9, to: 12 },
];

export function SafeConfigEdit() {
  return (
    <NetworkMap
      title="Edit a configuration file safely"
      description="The administrator first copies the configuration file to a backup, then edits and saves one change in the original, and finally the change is tested and the service reloaded so a mistake never takes it down."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 360], narrow: [340, 520] }}
    />
  );
}
