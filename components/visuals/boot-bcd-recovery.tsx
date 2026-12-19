"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag } from "@/components/visuals/network-map";

// The Windows boot chain: firmware starts the Boot Manager, which reads the BCD, then winload and the kernel.
// On the second boot the BCD is corrupt, the chain breaks, and the Windows Recovery Environment takes over.
const nodes: MapNode[] = [
  { id: "firmware", glyph: "controller", label: "UEFI firmware", detail: "finds the ESP", wide: { x: 90, y: 90 }, narrow: { x: 60, y: 60 } },
  { id: "bootmgr", glyph: "host", label: "Boot Manager", detail: "bootmgfw.efi", mono: true, wide: { x: 310, y: 90 }, narrow: { x: 240, y: 60 } },
  { id: "bcd", glyph: "server", label: "BCD store", detail: "\\EFI\\Microsoft\\Boot\\BCD", mono: true, wide: { x: 310, y: 255 }, narrow: { x: 125, y: 200 } },
  { id: "winload", glyph: "host", label: "Windows loader", detail: "winload.efi", mono: true, wide: { x: 530, y: 90 }, narrow: { x: 240, y: 190 } },
  { id: "kernel", glyph: "host", label: "Kernel", detail: "ntoskrnl.exe", mono: true, wide: { x: 600, y: 255 }, narrow: { x: 240, y: 330 } },
  { id: "winre", glyph: "laptop", label: "Windows RE", detail: "recovery", wide: { x: 90, y: 255 }, narrow: { x: 110, y: 340 } },
];

const links: MapLink[] = [
  { from: "firmware", to: "bootmgr" },
  { from: "bootmgr", to: "bcd" },
  { from: "bootmgr", to: "winload" },
  { from: "winload", to: "kernel" },
  { from: "bcd", to: "winre" },
];

const flows: MapFlow[] = [
  { path: ["firmware", "bootmgr"], at: 0, speed: 170, color: COLORS.blue, label: "Boot hands over" },
  { path: ["bootmgr", "bcd"], at: 1.4, speed: 150, roundTrip: true, text: "R", color: COLORS.green, label: "Reads the BCD" },
  { path: ["bootmgr", "winload"], at: 3.6, speed: 170, color: COLORS.blue, label: "Boot hands over" },
  { path: ["winload", "kernel"], at: 5, speed: 150, color: COLORS.blue, label: "Boot hands over" },
  { path: ["firmware", "bootmgr"], at: 8.6, speed: 170, color: COLORS.blue, label: "Boot hands over" },
  { path: ["bootmgr", "bcd"], at: 10, speed: 150, drop: true, text: "R", color: COLORS.red, label: "BCD corrupt: boot stops" },
  { path: ["bcd", "winre"], at: 12.2, speed: 150, roundTrip: true, text: "fix", color: COLORS.amber, label: "Windows RE repairs" },
];

const tags: MapTag[] = [
  { node: "kernel", text: "Windows starts", color: COLORS.green, from: 6.8, to: 8.4, place: "above" },
  { node: "bcd", text: "Corrupt", color: COLORS.red, from: 11.2, to: 12.8, place: "above", narrowShift: { x: 24, y: 0 } },
  { node: "bcd", text: "Rebuilt", color: COLORS.green, from: 14.6, to: 17.4, place: "above", narrowShift: { x: 24, y: 0 } },
  { node: "winre", text: "bootrec /rebuildbcd", color: COLORS.amber, mono: true, from: 12.4, to: 17.4, place: "below" },
];

export function BootBcdRecovery() {
  return (
    <NetworkMap
      title="The boot chain, a corrupt BCD and Windows RE"
      description="On the first boot, UEFI firmware starts the Boot Manager, which reads the BCD, then starts the Windows loader and the kernel, and Windows starts. On the second boot the BCD is corrupt, so the chain stops at the Boot Manager. The Windows Recovery Environment takes over and rebuilds the BCD."
      nodes={nodes}
      links={links}
      flows={flows}
      tags={tags}
      loop={18}
      size={{ wide: [700, 340], narrow: [340, 420] }}
    />
  );
}
