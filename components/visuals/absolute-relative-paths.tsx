"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// One file, two ways to name it: an absolute path walks down from /, a relative path starts in the current directory.
const nodes: MapNode[] = [
  { id: "root", glyph: "server", label: "/", detail: "root directory", wide: { x: 370, y: 50 }, narrow: { x: 170, y: 45 } },
  { id: "etc", glyph: "server", label: "etc", detail: "/etc", mono: true, wide: { x: 110, y: 160 }, narrow: { x: 60, y: 150 } },
  { id: "home", glyph: "server", label: "home", detail: "/home", mono: true, wide: { x: 370, y: 160 }, narrow: { x: 170, y: 150 } },
  { id: "var", glyph: "server", label: "var", detail: "/var", mono: true, wide: { x: 630, y: 160 }, narrow: { x: 280, y: 150 } },
  { id: "student", glyph: "laptop", label: "student", detail: "you are here (pwd)", wide: { x: 370, y: 270 }, narrow: { x: 170, y: 270 } },
  { id: "notes", glyph: "host", label: "notes.txt", detail: "the file", mono: true, wide: { x: 370, y: 380 }, narrow: { x: 170, y: 390 } },
];

const links: MapLink[] = [
  { from: "root", to: "etc" },
  { from: "root", to: "home" },
  { from: "root", to: "var" },
  { from: "home", to: "student" },
  { from: "student", to: "notes" },
];

const zones: MapZone[] = [
  { label: "The filesystem tree", tone: "lan", wide: { x: 14, y: 14, w: 712, h: 432 }, narrow: { x: 8, y: 8, w: 324, h: 464 } },
];

const flows: MapFlow[] = [
  { path: ["root", "home", "student", "notes"], color: COLORS.blue, label: "Absolute: starts at /", at: 0, speed: 110 },
  { path: ["student", "notes"], color: COLORS.amber, label: "Relative: starts here", at: 6.5, speed: 110 },
];

const tags: MapTag[] = [
  { node: "notes", text: "/home/student/notes.txt", place: "right", color: COLORS.blue, mono: true, from: 0, to: 6, narrowShift: { x: -70, y: 38 }, shift: { x: 0, y: 0 } },
  { node: "notes", text: "notes.txt", place: "right", color: COLORS.amber, mono: true, from: 6.5, to: 13, narrowShift: { x: 0, y: 0 } },
];

export function AbsoluteRelativePaths() {
  return (
    <NetworkMap
      title="Absolute and relative paths"
      description="A directory tree with root at the top and etc, home and var below it. The file notes.txt sits in home slash student. An absolute path walks down from root through home and student to the file, and always starts with a slash. A relative path starts in the current directory, student, and needs only the file name."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 460], narrow: [340, 486] }}
    />
  );
}
