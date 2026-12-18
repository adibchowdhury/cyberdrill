"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// cp leaves the original in place; mv takes it away.
const nodes: MapNode[] = [
  { id: "cpsrc", glyph: "server", label: "project", detail: "~/project", mono: true, wide: { x: 110, y: 100 }, narrow: { x: 85, y: 70 } },
  { id: "cpdst", glyph: "server", label: "archive", detail: "~/archive", mono: true, wide: { x: 630, y: 100 }, narrow: { x: 255, y: 70 } },
  { id: "mvsrc", glyph: "server", label: "project", detail: "~/project", mono: true, wide: { x: 110, y: 270 }, narrow: { x: 85, y: 270 } },
  { id: "mvdst", glyph: "server", label: "archive", detail: "~/archive", mono: true, wide: { x: 630, y: 270 }, narrow: { x: 255, y: 270 } },
];

const links: MapLink[] = [
  { from: "cpsrc", to: "cpdst" },
  { from: "mvsrc", to: "mvdst" },
];

const zones: MapZone[] = [
  { label: "cp todo.txt ~/archive/", tone: "lan", wide: { x: 14, y: 14, w: 712, h: 164 }, narrow: { x: 8, y: 8, w: 324, h: 190 } },
  { label: "mv todo.txt ~/archive/", tone: "wan", wide: { x: 14, y: 190, w: 712, h: 164 }, narrow: { x: 8, y: 210, w: 324, h: 190 } },
];

const flows: MapFlow[] = [
  { path: ["cpsrc", "cpdst"], color: COLORS.green, label: "cp: a copy is made", at: 0, speed: 130 },
  { path: ["mvsrc", "mvdst"], color: COLORS.amber, label: "mv: the file itself moves", at: 6, speed: 130 },
];

const tags: MapTag[] = [
  { node: "cpsrc", text: "todo.txt", place: "below", color: COLORS.green, mono: true },
  { node: "cpdst", text: "todo.txt (copy)", place: "below", color: COLORS.green, mono: true, from: 4.5 },
  { node: "mvsrc", text: "todo.txt", place: "below", color: COLORS.amber, mono: true, from: 0, to: 10 },
  { node: "mvsrc", text: "gone", place: "below", color: COLORS.amber, mono: true, from: 10 },
  { node: "mvdst", text: "todo.txt", place: "below", color: COLORS.amber, mono: true, from: 10 },
];

export function CopyVsMove() {
  return (
    <NetworkMap
      title="Copying and moving a file"
      description="Two rows show the same file, todo.txt, in the project directory. With cp, a copy travels to the archive directory and the original stays in project, so the file now exists twice. With mv, the file itself travels to archive, and project no longer has it."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 370], narrow: [340, 410] }}
    />
  );
}
