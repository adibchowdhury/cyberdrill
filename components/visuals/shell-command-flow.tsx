"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// What happens when you press Enter: the shell reads the line, finds the program, runs it, and shows its output.
const nodes: MapNode[] = [
  { id: "terminal", glyph: "laptop", label: "Terminal", detail: "shows text", wide: { x: 80, y: 90 }, narrow: { x: 85, y: 60 } },
  { id: "shell", glyph: "controller", label: "Shell", detail: "bash", wide: { x: 240, y: 230 }, narrow: { x: 255, y: 160 } },
  { id: "program", glyph: "host", label: "Program", detail: "/usr/bin/ls", mono: true, wide: { x: 480, y: 90 }, narrow: { x: 85, y: 330 } },
  { id: "files", glyph: "server", label: "Files", detail: "/etc", mono: true, wide: { x: 640, y: 230 }, narrow: { x: 255, y: 440 } },
];

const links: MapLink[] = [
  { from: "terminal", to: "shell" },
  { from: "shell", to: "program" },
  { from: "program", to: "files" },
  { from: "program", to: "terminal" },
];

const zones: MapZone[] = [
  { label: "Your session", tone: "lan", wide: { x: 14, y: 14, w: 310, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 240 } },
  { label: "The system", tone: "lan2", wide: { x: 350, y: 14, w: 376, h: 332 }, narrow: { x: 8, y: 262, w: 324, h: 250 } },
];

const flows: MapFlow[] = [
  { path: ["terminal", "shell"], color: COLORS.blue, label: "You type ls -l /etc and press Enter", at: 0 },
  { path: ["shell", "program"], color: COLORS.amber, label: "The shell finds and starts the program", at: 2.6 },
  { path: ["program", "files"], roundTrip: true, color: COLORS.green, label: "The program reads the files", at: 5 },
  { path: ["program", "terminal"], color: COLORS.pink, label: "It writes its output straight to your screen", at: 8.4 },
];

const tags: MapTag[] = [
  { node: "shell", text: "searches PATH", place: "below", color: COLORS.amber, from: 2, to: 5, mono: true },
];

export function ShellCommandFlow() {
  return (
    <NetworkMap
      title="What happens when you press Enter"
      description="You type a command in the terminal. The shell reads it, searches the PATH for the program, and starts it. The program reads the files it was asked about, and writes its output straight to your terminal screen, while the shell waits for it to finish."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 360], narrow: [340, 530] }}
    />
  );
}
