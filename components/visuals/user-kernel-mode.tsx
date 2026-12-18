"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows user mode and kernel mode: apps never touch hardware, requests cross into the kernel and its drivers.
const nodes: MapNode[] = [
  { id: "notepad", glyph: "laptop", label: "Notepad", detail: "user mode", wide: { x: 85, y: 100 }, narrow: { x: 85, y: 60 } },
  { id: "browser", glyph: "host", label: "Browser", detail: "user mode", wide: { x: 85, y: 260 }, narrow: { x: 255, y: 60 } },
  { id: "kernel", glyph: "controller", label: "Kernel", detail: "ntoskrnl.exe", wide: { x: 330, y: 180 }, narrow: { x: 85, y: 235 } },
  { id: "drivers", glyph: "switch", label: "Drivers", detail: ".sys files", wide: { x: 450, y: 180 }, narrow: { x: 255, y: 235 } },
  { id: "disk", glyph: "server", label: "Disk", wide: { x: 640, y: 100 }, narrow: { x: 85, y: 390 } },
  { id: "nic", glyph: "modem", label: "Network card", wide: { x: 640, y: 260 }, narrow: { x: 255, y: 390 } },
];

const links: MapLink[] = [
  { from: "notepad", to: "kernel" },
  { from: "browser", to: "kernel" },
  { from: "kernel", to: "drivers" },
  { from: "drivers", to: "disk" },
  { from: "drivers", to: "nic" },
];

const zones: MapZone[] = [
  { label: "User mode", tone: "lan", wide: { x: 14, y: 14, w: 190, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 150 } },
  { label: "Kernel mode", tone: "internet", wide: { x: 240, y: 14, w: 280, h: 332 }, narrow: { x: 8, y: 172, w: 324, h: 130 } },
  { label: "Hardware", tone: "wan", wide: { x: 556, y: 14, w: 170, h: 332 }, narrow: { x: 8, y: 316, w: 324, h: 190 } },
];

const flows: MapFlow[] = [
  { path: ["notepad", "kernel", "drivers", "disk"], roundTrip: true, color: COLORS.blue, label: "Save a file (system call)", at: 0, speed: 150 },
  { path: ["browser", "kernel", "drivers", "nic"], roundTrip: true, color: COLORS.green, label: "Send network traffic", at: 6, speed: 150 },
];

const tags: MapTag[] = [
  { node: "kernel", text: "system call", place: "above", color: COLORS.amber, from: 1, to: 4 },
  { node: "kernel", text: "system call", place: "above", color: COLORS.amber, from: 7, to: 10 },
];

export function UserKernelMode() {
  return (
    <NetworkMap
      title="Apps ask the kernel for hardware"
      description="Notepad and a browser run in user mode and never touch hardware. Each request crosses into kernel mode as a system call, passes through the kernel and a device driver, and only then reaches the disk or the network card, with the answer returning the same way."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 360], narrow: [340, 520] }}
    />
  );
}
