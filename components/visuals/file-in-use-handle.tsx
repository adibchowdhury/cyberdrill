"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows module 9: a process holds a handle to a file, so another process cannot delete it until the holder is found.
const nodes: MapNode[] = [
  { id: "excel", glyph: "host", label: "EXCEL.EXE", detail: "PID 4312", wide: { x: 110, y: 100 }, narrow: { x: 85, y: 70 } },
  { id: "explorer", glyph: "laptop", label: "File Explorer", detail: "delete request", wide: { x: 110, y: 260 }, narrow: { x: 255, y: 70 } },
  { id: "file", glyph: "server", label: "report.xlsx", detail: "on disk", wide: { x: 370, y: 180 }, narrow: { x: 170, y: 235 } },
  { id: "procexp", glyph: "laptop", label: "Process Explorer", detail: "Find Handle", wide: { x: 630, y: 180 }, narrow: { x: 170, y: 410 } },
];

const links: MapLink[] = [
  { from: "excel", to: "file" },
  { from: "explorer", to: "file" },
  { from: "procexp", to: "file" },
];

const zones: MapZone[] = [
  { label: "Running processes", tone: "lan", wide: { x: 14, y: 14, w: 210, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 140 } },
  { label: "Disk", tone: "wan", wide: { x: 280, y: 14, w: 180, h: 332 }, narrow: { x: 8, y: 170, w: 324, h: 130 } },
  { label: "Troubleshooting tool", tone: "internet", wide: { x: 516, y: 14, w: 210, h: 332 }, narrow: { x: 8, y: 330, w: 324, h: 160 } },
];

const flows: MapFlow[] = [
  { path: ["excel", "file"], color: COLORS.blue, label: "Open the file (a handle is created)", at: 0, speed: 150, quiet: true },
  { path: ["explorer", "file"], color: COLORS.red, label: "Delete: blocked, file in use", at: 4.5, speed: 150, drop: true },
  { path: ["procexp", "file", "excel"], color: COLORS.violet, label: "Find which process holds the handle", at: 9, speed: 150 },
];

const tags: MapTag[] = [
  { node: "excel", text: "handle open", place: "above", color: COLORS.blue, from: 2, to: 14 },
  { node: "file", text: "locked", place: "above", color: COLORS.red, from: 6, to: 14 },
  { node: "excel", text: "holder found", place: "below", color: COLORS.violet, from: 11.5, to: 14 },
];

export function FileInUseHandle() {
  return (
    <NetworkMap
      title="Who is holding this file open?"
      description="Excel opens report.xlsx and keeps a handle to it. When File Explorer tries to delete the file, the request is blocked because the file is in use. Process Explorer then searches for the handle and points to the process that holds it, EXCEL.EXE."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={14}
      size={{ wide: [740, 360], narrow: [340, 520] }}
    />
  );
}
