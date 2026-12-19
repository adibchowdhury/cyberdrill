"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A Linux server boots in stages. Each stage hands over to the next, and a failure shows where the chain stopped.
const nodes: MapNode[] = [
  { id: "power", glyph: "outlet", label: "Power on", wide: { x: 60, y: 90 }, narrow: { x: 85, y: 50 } },
  { id: "firmware", glyph: "controller", label: "UEFI firmware", detail: "tests the hardware", wide: { x: 200, y: 90 }, narrow: { x: 255, y: 50 } },
  { id: "grub", glyph: "patchpanel", label: "GRUB", detail: "bootloader", wide: { x: 360, y: 90 }, narrow: { x: 85, y: 170 } },
  { id: "kernel", glyph: "server", label: "Kernel", detail: "starts in RAM", wide: { x: 530, y: 90 }, narrow: { x: 255, y: 170 } },
  { id: "initramfs", glyph: "host", label: "initramfs", detail: "loads drivers", wide: { x: 650, y: 230 }, narrow: { x: 255, y: 290 } },
  { id: "systemd", glyph: "router", label: "systemd", detail: "PID 1, starts services", wide: { x: 410, y: 270 }, narrow: { x: 85, y: 290 } },
  { id: "disk", glyph: "server", label: "Other filesystems", detail: "listed in /etc/fstab", wide: { x: 160, y: 270 }, narrow: { x: 85, y: 420 } },
];

const links: MapLink[] = [
  { from: "power", to: "firmware" },
  { from: "firmware", to: "grub" },
  { from: "grub", to: "kernel" },
  { from: "kernel", to: "initramfs" },
  { from: "initramfs", to: "systemd" },
  { from: "systemd", to: "disk" },
];

const zones: MapZone[] = [
  { label: "Motherboard", tone: "lan", wide: { x: 14, y: 14, w: 290, h: 150 }, narrow: { x: 8, y: 8, w: 324, h: 100 } },
  { label: "Boot disk", tone: "lan2", wide: { x: 310, y: 14, w: 130, h: 150 }, narrow: { x: 8, y: 122, w: 160, h: 96 } },
  { label: "Memory (RAM)", tone: "internet", wide: { x: 460, y: 14, w: 266, h: 332 }, narrow: { x: 176, y: 122, w: 156, h: 224 } },
];

const flows: MapFlow[] = [
  { path: ["power", "firmware"], color: COLORS.amber, label: "Firmware starts", at: 0, speed: 110 },
  { path: ["firmware", "grub"], color: COLORS.blue, label: "Bootloader loaded", at: 2, speed: 110 },
  { path: ["grub", "kernel"], color: COLORS.green, label: "Kernel and initramfs loaded", at: 4, speed: 110 },
  { path: ["kernel", "initramfs", "systemd"], color: COLORS.violet, label: "Root filesystem mounted, systemd starts", at: 6.5, speed: 120 },
  { path: ["systemd", "disk"], color: COLORS.red, label: "A mount fails: emergency mode", at: 10, speed: 110, drop: true },
];

const tags: MapTag[] = [
  { node: "firmware", text: "POST", place: "above", color: COLORS.amber, from: 1, to: 3.5 },
  { node: "grub", text: "boot menu", place: "above", color: COLORS.blue, from: 3, to: 5.5 },
  { node: "kernel", text: "finds hardware", place: "above", color: COLORS.green, from: 5, to: 7.5 },
  { node: "initramfs", text: "mounts /", place: "below", color: COLORS.violet, from: 8, to: 10.5 },
  { node: "systemd", text: "multi-user.target", place: "below", color: COLORS.violet, from: 9.5, to: 11 },
  { node: "systemd", text: "emergency mode", place: "below", color: COLORS.red, from: 12, to: 15 },
];

export function LinuxBootStages() {
  return (
    <NetworkMap
      title="From power on to login, stage by stage"
      description="A Linux server boots through a chain: firmware, the GRUB bootloader, the kernel, the initramfs and systemd. Each stage lights up and hands over to the next, then a filesystem listed in /etc/fstab fails to mount and the chain stops in emergency mode."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 360], narrow: [340, 500] }}
    />
  );
}
