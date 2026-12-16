"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Typing a command: Windows searches each folder in PATH, in order, until it finds the program.
const nodes: MapNode[] = [
  { id: "term", glyph: "laptop", label: "Terminal", detail: "you type a command", wide: { x: 80, y: 85 }, narrow: { x: 170, y: 50 } },
  { id: "sys32", glyph: "server", label: "C:\\Windows\\System32", detail: "PATH entry 1", mono: true, wide: { x: 320, y: 85 }, narrow: { x: 85, y: 175 } },
  { id: "win", glyph: "server", label: "C:\\Windows", detail: "PATH entry 2", mono: true, wide: { x: 320, y: 200 }, narrow: { x: 255, y: 175 } },
  { id: "ipconfig", glyph: "host", label: "ipconfig.exe", mono: true, wide: { x: 620, y: 85 }, narrow: { x: 85, y: 305 } },
  { id: "tools", glyph: "server", label: "C:\\Tools", mono: true, wide: { x: 320, y: 335 }, narrow: { x: 255, y: 335 } },
  { id: "mytool", glyph: "host", label: "mytool.exe", mono: true, wide: { x: 620, y: 335 }, narrow: { x: 255, y: 450 } },
];

const links: MapLink[] = [
  { from: "term", to: "sys32" },
  { from: "sys32", to: "win" },
  { from: "win", to: "tools" },
  { from: "sys32", to: "ipconfig" },
  { from: "tools", to: "mytool" },
];

const zones: MapZone[] = [
  { label: "Folders in PATH, searched in order", tone: "lan", wide: { x: 230, y: 14, w: 200, h: 245 }, narrow: { x: 8, y: 112, w: 324, h: 128 } },
  { label: "Not in PATH yet", tone: "closet", wide: { x: 230, y: 275, w: 200, h: 100 }, narrow: { x: 175, y: 275, w: 157, h: 225 } },
];

const flows: MapFlow[] = [
  { path: ["term", "sys32", "ipconfig"], color: COLORS.green, label: "ipconfig: found in the first folder", at: 0, speed: 170, text: "1" },
  { path: ["term", "sys32", "win"], color: COLORS.red, label: "mytool: not found, so an error", at: 3.5, speed: 170, drop: true },
  { path: ["term", "sys32", "win", "tools", "mytool"], color: COLORS.amber, label: "mytool: found after C:\\Tools joins PATH", at: 8, speed: 170 },
];

const tags: MapTag[] = [
  { node: "ipconfig", text: "runs", place: "right", color: COLORS.green, from: 2, to: 7.5, only: "wide" },
  { node: "ipconfig", text: "runs", place: "below", color: COLORS.green, from: 2, to: 7.5, only: "narrow" },
  { node: "win", text: "not recognized", place: "right", color: COLORS.red, from: 6, to: 8, only: "wide" },
  { node: "tools", text: "added to PATH", place: "right", color: COLORS.amber, from: 7.5, to: 14, only: "wide" },
  { node: "mytool", text: "runs", place: "right", color: COLORS.amber, from: 11.5, to: 14, only: "wide" },
  { node: "mytool", text: "runs", place: "left", color: COLORS.amber, from: 11.5, to: 14, only: "narrow" },
];

export function PathSearch() {
  return (
    <NetworkMap
      title="How Windows searches PATH"
      description="Typing ipconfig makes Windows search the folders in PATH in order and run ipconfig.exe from the first folder. A program in C:\Tools is not found, and gives a not-recognized error, until C:\Tools is added to PATH; then the search reaches it and it runs."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 390], narrow: [340, 520] }}
    />
  );
}
