"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A pipeline: stdout of each command feeds the next; stderr skips the pipe and goes to the terminal.
const nodes: MapNode[] = [
  { id: "file", glyph: "server", label: "access.log", detail: "input file", wide: { x: 70, y: 90 }, narrow: { x: 85, y: 55 } },
  { id: "grep", glyph: "host", label: "grep", detail: "keeps matching lines", wide: { x: 260, y: 90 }, narrow: { x: 255, y: 55 } },
  { id: "sort", glyph: "host", label: "sort", detail: "orders lines", wide: { x: 450, y: 90 }, narrow: { x: 85, y: 200 } },
  { id: "uniq", glyph: "host", label: "uniq -c", detail: "counts repeats", wide: { x: 640, y: 90 }, narrow: { x: 255, y: 200 } },
  { id: "terminal", glyph: "laptop", label: "Terminal", detail: "screen", wide: { x: 360, y: 280 }, narrow: { x: 170, y: 380 } },
];

const links: MapLink[] = [
  { from: "file", to: "grep" },
  { from: "grep", to: "sort" },
  { from: "sort", to: "uniq" },
  { from: "uniq", to: "terminal" },
  { from: "grep", to: "terminal" },
];

const zones: MapZone[] = [
  { label: "Pipeline: each | joins stdout to the next stdin", tone: "lan", wide: { x: 14, y: 14, w: 712, h: 170 }, narrow: { x: 8, y: 8, w: 324, h: 270 } },
  { label: "Your terminal", tone: "lan2", wide: { x: 230, y: 214, w: 260, h: 132 }, narrow: { x: 8, y: 300, w: 324, h: 200 } },
];

const flows: MapFlow[] = [
  { path: ["file", "grep", "sort", "uniq", "terminal"], color: COLORS.blue, label: "stdout flows down the pipe", at: 0, count: 3, gap: 1.2, speed: 150 },
  { path: ["grep", "terminal"], color: COLORS.red, label: "stderr skips the pipe", at: 7, speed: 150 },
];

const tags: MapTag[] = [
  { node: "grep", text: "error message", place: "above", color: COLORS.red, from: 7, to: 11 },
];

export function PipelineStreams() {
  return (
    <NetworkMap
      title="A pipeline and the two output streams"
      description="Lines from a file pass through grep, sort and uniq in turn, each command's standard output feeding the next one's standard input, and the result prints on the terminal. An error message from grep takes a separate route straight to the terminal because only standard output travels through a pipe."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 360], narrow: [340, 520] }}
    />
  );
}
