"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// The UEFI boot chain: firmware tests the hardware, checks signatures with Secure Boot and the TPM, then hands over to Windows.
const nodes: MapNode[] = [
  { id: "power", glyph: "outlet", label: "Power on", wide: { x: 60, y: 180 }, narrow: { x: 170, y: 50 } },
  { id: "firmware", glyph: "controller", label: "UEFI firmware", detail: "tests CPU, RAM", wide: { x: 270, y: 110 }, narrow: { x: 85, y: 170 } },
  { id: "tpm", glyph: "firewall", label: "TPM chip", detail: "keeps measurements", wide: { x: 270, y: 280 }, narrow: { x: 255, y: 170 } },
  { id: "esp", glyph: "patchpanel", label: "EFI System Partition", detail: "boot manager", wide: { x: 570, y: 110 }, narrow: { x: 85, y: 360 } },
  { id: "windows", glyph: "server", label: "Windows", detail: "kernel starts", wide: { x: 570, y: 280 }, narrow: { x: 255, y: 360 } },
];

const links: MapLink[] = [
  { from: "power", to: "firmware" },
  { from: "firmware", to: "tpm" },
  { from: "firmware", to: "esp" },
  { from: "esp", to: "windows" },
];

const zones: MapZone[] = [
  { label: "Motherboard", tone: "lan", wide: { x: 130, y: 14, w: 270, h: 332 }, narrow: { x: 8, y: 104, w: 324, h: 130 } },
  { label: "Boot disk (GPT)", tone: "lan2", wide: { x: 440, y: 14, w: 290, h: 332 }, narrow: { x: 8, y: 290, w: 324, h: 140 } },
];

const flows: MapFlow[] = [
  { path: ["power", "firmware"], color: COLORS.amber, label: "Power reaches the firmware", at: 0, speed: 110 },
  { path: ["firmware", "tpm"], roundTrip: true, color: COLORS.cyan, label: "Boot steps measured by the TPM", at: 2.5, speed: 110 },
  { path: ["firmware", "esp"], color: COLORS.green, label: "Secure Boot checks the signature", at: 5, speed: 130 },
  { path: ["esp", "windows"], color: COLORS.blue, label: "Boot manager starts Windows", at: 8, speed: 120 },
];

const tags: MapTag[] = [
  { node: "firmware", text: "POST", place: "above", color: COLORS.amber, from: 1, to: 4 },
  { node: "tpm", text: "stores hashes", place: "below", color: COLORS.cyan, from: 3.5, to: 7 },
  { node: "esp", text: "signature OK", place: "above", color: COLORS.green, from: 6.5, to: 11 },
  { node: "windows", text: "boot", place: "below", color: COLORS.blue, from: 9.5, to: 12 },
];

export function BootChain() {
  return (
    <NetworkMap
      title="From power button to Windows"
      description="When a PC powers on, the UEFI firmware tests the hardware, the TPM records measurements of the boot steps, and Secure Boot checks the boot manager's signature on the EFI System Partition before the boot manager starts Windows."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 360], narrow: [340, 460] }}
    />
  );
}
