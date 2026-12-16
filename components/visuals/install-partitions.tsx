"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A Windows install: an ISO becomes bootable media, the PC boots it, and Setup creates the four standard UEFI/GPT partitions.
const nodes: MapNode[] = [
  { id: "iso", glyph: "cloud", label: "Windows ISO", wide: { x: 80, y: 90 }, narrow: { x: 85, y: 55 } },
  { id: "usb", glyph: "host", label: "Bootable USB", detail: "FAT32", wide: { x: 80, y: 270 }, narrow: { x: 255, y: 55 } },
  { id: "setup", glyph: "laptop", label: "Windows Setup", detail: "PC boots the USB", wide: { x: 330, y: 180 }, narrow: { x: 170, y: 185 } },
  { id: "esp", glyph: "patchpanel", label: "EFI System", wide: { x: 610, y: 55 }, narrow: { x: 85, y: 335 } },
  { id: "msr", glyph: "controller", label: "MSR", wide: { x: 610, y: 135 }, narrow: { x: 255, y: 335 } },
  { id: "win", glyph: "server", label: "Windows (C:)", wide: { x: 610, y: 225 }, narrow: { x: 85, y: 445 } },
  { id: "rec", glyph: "firewall", label: "Recovery", wide: { x: 610, y: 310 }, narrow: { x: 255, y: 445 } },
];

const links: MapLink[] = [
  { from: "iso", to: "usb" },
  { from: "usb", to: "setup" },
  { from: "setup", to: "esp" },
  { from: "setup", to: "msr" },
  { from: "setup", to: "win" },
  { from: "setup", to: "rec" },
];

const zones: MapZone[] = [
  { label: "Installation media", tone: "wan", wide: { x: 14, y: 14, w: 190, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 100 } },
  { label: "New PC", tone: "lan", wide: { x: 240, y: 14, w: 180, h: 332 }, narrow: { x: 8, y: 130, w: 324, h: 110 } },
  { label: "Disk (GPT)", tone: "lan2", wide: { x: 460, y: 14, w: 266, h: 332 }, narrow: { x: 8, y: 262, w: 324, h: 240 } },
];

const flows: MapFlow[] = [
  { path: ["iso", "usb"], color: COLORS.amber, label: "Write the ISO as bootable media", at: 0, speed: 110 },
  { path: ["usb", "setup"], color: COLORS.blue, label: "Firmware boots the installer", at: 2.5, speed: 110 },
  { path: ["setup", "esp"], color: COLORS.green, label: "Setup creates the partitions", at: 5, speed: 150 },
  { path: ["setup", "msr"], color: COLORS.green, label: "Setup creates the partitions", at: 5.7, speed: 150 },
  { path: ["setup", "win"], color: COLORS.green, label: "Setup creates the partitions", at: 6.4, speed: 150 },
  { path: ["setup", "rec"], color: COLORS.green, label: "Setup creates the partitions", at: 7.1, speed: 150 },
];

const tags: MapTag[] = [
  { node: "esp", text: "boot files", place: "right", color: COLORS.green, from: 6.5, to: 11 },
  { node: "msr", text: "hidden", place: "right", color: COLORS.green, from: 7.2, to: 11 },
  { node: "win", text: "OS and data", place: "right", color: COLORS.green, from: 7.9, to: 11 },
  { node: "rec", text: "WinRE", place: "right", color: COLORS.green, from: 8.6, to: 11 },
];

export function InstallPartitions() {
  return (
    <NetworkMap
      title="From ISO to a partitioned disk"
      description="A Windows ISO is written as bootable USB media. The new PC boots it into Windows Setup, which then creates the four standard partitions on a GPT disk: the EFI System Partition, the Microsoft Reserved Partition, the Windows partition and the Recovery partition."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 360], narrow: [340, 520] }}
    />
  );
}
