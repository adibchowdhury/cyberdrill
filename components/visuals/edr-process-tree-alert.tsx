"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A Word document starts hidden PowerShell, which runs a DLL from a temp folder that connects out.
// The EDR agent reports each process to the console, which builds the tree and raises an alert.
const nodes: MapNode[] = [
  { id: "word", glyph: "laptop", label: "Word", detail: "WINWORD.EXE", mono: true, wide: { x: 80, y: 100 }, narrow: { x: 60, y: 60 } },
  { id: "ps", glyph: "laptop", label: "PowerShell", detail: "-w hidden -enc", mono: true, wide: { x: 230, y: 100 }, narrow: { x: 170, y: 60 } },
  { id: "dll", glyph: "laptop", label: "rundll32", detail: "AppData Temp x.dll", mono: true, wide: { x: 380, y: 100 }, narrow: { x: 270, y: 60 } },
  { id: "remote", glyph: "cloud", label: "Remote host", detail: "198.51.100.23", mono: true, wide: { x: 610, y: 100 }, narrow: { x: 261, y: 190 } },
  { id: "console", glyph: "controller", label: "EDR console", wide: { x: 230, y: 310 }, narrow: { x: 90, y: 190 } },
];

const links: MapLink[] = [
  { from: "word", to: "ps" },
  { from: "ps", to: "dll" },
  { from: "dll", to: "remote", kind: "wan" },
  { from: "word", to: "console" },
  { from: "ps", to: "console" },
  { from: "dll", to: "console" },
];

const zones: MapZone[] = [
  { label: "Sales laptop (EDR agent)", tone: "lan", wide: { x: 14, y: 14, w: 460, h: 220 }, narrow: { x: 8, y: 8, w: 324, h: 120 } },
  { label: "Internet", tone: "internet", wide: { x: 530, y: 14, w: 156, h: 220 }, narrow: { x: 190, y: 140, w: 142, h: 118 } },
  { label: "EDR service", tone: "lan2", wide: { x: 14, y: 252, w: 672, h: 140 }, narrow: { x: 8, y: 140, w: 170, h: 118 } },
];

const flows: MapFlow[] = [
  { path: ["word", "ps"], at: 0.5, speed: 170, color: COLORS.orange, label: "Process starts a child" },
  { path: ["ps", "dll"], at: 3, speed: 170, color: COLORS.orange, label: "Process starts a child" },
  { path: ["dll", "remote"], at: 5.5, speed: 170, color: COLORS.red, label: "Outbound connection" },
  { path: ["word", "console"], at: 1.4, speed: 170, color: COLORS.blue, label: "Agent telemetry", quiet: true },
  { path: ["ps", "console"], at: 3.9, speed: 170, color: COLORS.blue, label: "Agent telemetry", quiet: true },
  { path: ["dll", "console"], at: 6.4, speed: 170, color: COLORS.blue, label: "Agent telemetry", quiet: true },
];

const rows = [
  { text: "WINWORD.EXE", from: 2.2 },
  { text: " > powershell.exe", from: 4.7 },
  { text: "  > rundll32.exe", from: 7.2 },
  { text: "   > 198.51.100.23:443", from: 8.5 },
];

const tables: MapTable[] = [
  { node: "console", title: "Process tree", place: "right", width: 210, shift: { x: 20, y: 0 }, only: "wide", rows },
  { node: "console", title: "Process tree", place: "below", width: 210, narrowShift: { x: 70, y: 10 }, only: "narrow", rows },
];

const tags: MapTag[] = [
  { node: "console", text: "Alert: Office spawned PowerShell", color: COLORS.red, place: "above", from: 10, to: 14, shift: { x: 100, y: -4 }, narrowShift: { x: 20, y: -8 } },
];

export function EdrProcessTreeAlert() {
  return (
    <NetworkMap
      title="Reading an EDR alert: the process tree"
      description="A Word document starts a hidden PowerShell, which runs a library from a temp folder that connects to an outside address. The EDR agent reports each step to the EDR console, which builds a process tree and raises an alert because Office should not start a shell."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={15}
      size={{ wide: [700, 404], narrow: [340, 360] }}
    />
  );
}
