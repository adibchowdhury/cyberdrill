"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// What the kernel does: programs in user space never touch the hardware, they ask the kernel.
const nodes: MapNode[] = [
  { id: "terminal", glyph: "laptop", label: "Terminal", detail: "you type ls", wide: { x: 70, y: 100 }, narrow: { x: 85, y: 60 } },
  { id: "program", glyph: "host", label: "Program", detail: "runs in user space", wide: { x: 200, y: 250 }, narrow: { x: 255, y: 60 } },
  { id: "kernel", glyph: "controller", label: "Kernel", detail: "system calls", wide: { x: 370, y: 180 }, narrow: { x: 170, y: 224 } },
  { id: "disk", glyph: "server", label: "Disk", wide: { x: 600, y: 90 }, narrow: { x: 85, y: 390 } },
  { id: "nic", glyph: "modem", label: "Network card", wide: { x: 600, y: 270 }, narrow: { x: 255, y: 390 } },
];

const links: MapLink[] = [
  { from: "terminal", to: "program" },
  { from: "program", to: "kernel" },
  { from: "kernel", to: "disk" },
  { from: "kernel", to: "nic" },
];

const zones: MapZone[] = [
  { label: "User space", tone: "lan", wide: { x: 14, y: 14, w: 250, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 150 } },
  { label: "Kernel space", tone: "internet", wide: { x: 290, y: 14, w: 160, h: 332 }, narrow: { x: 8, y: 172, w: 324, h: 130 } },
  { label: "Hardware", tone: "wan", wide: { x: 476, y: 14, w: 250, h: 332 }, narrow: { x: 8, y: 316, w: 324, h: 190 } },
];

const flows: MapFlow[] = [
  { path: ["terminal", "program", "kernel", "disk"], roundTrip: true, color: COLORS.blue, label: "Read files from the disk", at: 0, speed: 150 },
  { path: ["program", "kernel", "nic"], roundTrip: true, color: COLORS.green, label: "Send data over the network", at: 6, speed: 150 },
];

const tags: MapTag[] = [
  { node: "kernel", text: "checks the request", place: "above", color: COLORS.amber, from: 2.5, to: 5, narrowShift: { x: 0, y: 0 } },
  { node: "kernel", text: "checks the request", place: "above", color: COLORS.amber, from: 8, to: 11 },
];

export function LinuxKernelStack() {
  return (
    <NetworkMap
      title="Programs ask the kernel for hardware"
      description="A terminal and a program in user space never touch the hardware. Each request passes through the kernel, which checks it and then reads the disk or sends data through the network card, and the answer travels back the same way."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 360], narrow: [340, 520] }}
    />
  );
}
