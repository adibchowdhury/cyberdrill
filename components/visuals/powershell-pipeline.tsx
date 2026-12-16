"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Get-Service | Where-Object Status -eq Running | Sort-Object Name | Select-Object Name, Status
// Service objects flow through the pipeline; the filter stops the stopped ones.
const nodes: MapNode[] = [
  { id: "get", glyph: "server", label: "Get-Service", detail: "every service", mono: true, wide: { x: 80, y: 190 }, narrow: { x: 90, y: 60 } },
  { id: "where", glyph: "firewall", label: "Where-Object", detail: "Status -eq Running", mono: true, wide: { x: 250, y: 80 }, narrow: { x: 250, y: 150 } },
  { id: "sort", glyph: "switch", label: "Sort-Object", detail: "by Name", mono: true, wide: { x: 420, y: 190 }, narrow: { x: 90, y: 250 } },
  { id: "select", glyph: "router", label: "Select-Object", detail: "Name, Status", mono: true, wide: { x: 590, y: 80 }, narrow: { x: 250, y: 345 } },
  { id: "out", glyph: "laptop", label: "Your screen", wide: { x: 640, y: 300 }, narrow: { x: 170, y: 455 } },
];

const links: MapLink[] = [
  { from: "get", to: "where" },
  { from: "where", to: "sort" },
  { from: "sort", to: "select" },
  { from: "select", to: "out" },
];

const zones: MapZone[] = [
  { label: "One pipeline, joined by |", tone: "lan", wide: { x: 14, y: 10, w: 712, h: 250 }, narrow: { x: 8, y: 8, w: 324, h: 410 } },
];

const flows: MapFlow[] = [
  { path: ["get", "where", "sort", "select", "out"], color: COLORS.green, label: "Running service objects", at: 0, speed: 190, count: 3, gap: 0.7, quiet: true },
  { path: ["get", "where"], color: COLORS.red, label: "Stopped services filtered out", at: 5.5, speed: 190, drop: true, count: 2, gap: 0.8 },
];

const tags: MapTag[] = [
  { node: "out", text: "Name and Status only", place: "left", color: COLORS.green, from: 4, to: 13, only: "wide" },
  { node: "out", text: "Name and Status only", place: "above", color: COLORS.green, from: 4, to: 13, only: "narrow", shift: { x: 0, y: -5 } },
  { node: "where", text: "stopped: dropped", place: "right", color: COLORS.red, from: 6.5, to: 11, only: "wide" },
  { node: "where", text: "stopped: dropped", place: "left", color: COLORS.red, from: 6.5, to: 11, only: "narrow" },
];

export function PowershellPipeline() {
  return (
    <NetworkMap
      title="Objects through a PowerShell pipeline"
      description="Service objects leave Get-Service and pass through Where-Object, Sort-Object and Select-Object, each joined by a pipe. Running services continue to the screen; stopped services are blocked by the Where-Object filter."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 390], narrow: [340, 520] }}
    />
  );
}
