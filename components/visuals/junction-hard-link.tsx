"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// mklink /J C:\AppData D:\AppData   (junction: a folder link, so the old path still works)
// mklink /H copy.txt original.txt   (hard link: a second name for the same file data)
const nodes: MapNode[] = [
  { id: "app", glyph: "laptop", label: "Old app", detail: "opens C:\\AppData", mono: true, wide: { x: 90, y: 100 }, narrow: { x: 170, y: 60 } },
  { id: "junc", glyph: "switch", label: "Junction", detail: "C:\\AppData", mono: true, wide: { x: 370, y: 100 }, narrow: { x: 170, y: 165 } },
  { id: "data", glyph: "server", label: "Real folder", detail: "D:\\AppData", mono: true, wide: { x: 650, y: 100 }, narrow: { x: 170, y: 270 } },
  { id: "n1", glyph: "host", label: "original.txt", mono: true, wide: { x: 110, y: 270 }, narrow: { x: 75, y: 390 } },
  { id: "n2", glyph: "host", label: "copy.txt", mono: true, wide: { x: 110, y: 345 }, narrow: { x: 265, y: 390 } },
  { id: "file", glyph: "server", label: "File data", detail: "one copy on disk", wide: { x: 480, y: 308 }, narrow: { x: 170, y: 500 } },
];

const links: MapLink[] = [
  { from: "app", to: "junc" },
  { from: "junc", to: "data" },
  { from: "n1", to: "file" },
  { from: "n2", to: "file" },
];

const zones: MapZone[] = [
  { label: "Junction: two paths, one folder", tone: "lan", wide: { x: 14, y: 8, w: 712, h: 180 }, narrow: { x: 8, y: 8, w: 324, h: 330 } },
  { label: "Hard link: two names, one file", tone: "lan2", wide: { x: 14, y: 200, w: 712, h: 190 }, narrow: { x: 8, y: 348, w: 324, h: 240 } },
];

const flows: MapFlow[] = [
  { path: ["app", "junc", "data"], color: COLORS.blue, label: "Path followed to the real folder", at: 0, speed: 170, roundTrip: true, quiet: true },
  { path: ["n1", "file"], color: COLORS.green, label: "Either name reaches the data", at: 4, speed: 150, quiet: true },
  { path: ["n2", "file"], color: COLORS.green, at: 5.5, speed: 150, quiet: true },
];

const tags: MapTag[] = [
  { node: "junc", text: "points to D:", place: "above", color: COLORS.blue, from: 1, to: 11, only: "wide" },
  { node: "junc", text: "points to D:", place: "right", color: COLORS.blue, from: 1, to: 11, only: "narrow" },
  { node: "file", text: "deleted with the last name", place: "above", color: COLORS.green, from: 7, to: 13, only: "wide" },
  { node: "file", text: "deleted with the last name", place: "above", color: COLORS.green, from: 7, to: 13, only: "narrow" },
];

export function JunctionHardLink() {
  return (
    <NetworkMap
      title="A junction and a hard link"
      description="Top: an old application opens C:\AppData, a junction, and the request follows it to the real folder on D:. Bottom: two file names, original.txt and copy.txt, both lead to the same file data, which is removed only when the last name is deleted."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 400], narrow: [340, 600] }}
    />
  );
}
