"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A bare laptop has no operating system. It asks DHCP for an address, learns where the WDS server is,
// downloads the boot image over TFTP, then Windows PE pulls the install image from the WDS server.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "Bare laptop", detail: "no OS yet", wide: { x: 90, y: 170 }, narrow: { x: 60, y: 90 } },
  { id: "switch", glyph: "switch", label: "Switch", wide: { x: 320, y: 170 }, narrow: { x: 170, y: 220 } },
  { id: "dhcp", glyph: "server", label: "DHCP server", detail: "10.0.20.2", mono: true, wide: { x: 570, y: 90 }, narrow: { x: 60, y: 350 } },
  { id: "wds", glyph: "server", label: "WDS server", detail: "10.0.20.5", mono: true, wide: { x: 570, y: 250 }, narrow: { x: 280, y: 350 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "switch" },
  { from: "switch", to: "dhcp" },
  { from: "switch", to: "wds" },
];

const zones: MapZone[] = [
  { label: "Build network 10.0.20.0/24", tone: "lan", wide: { x: 14, y: 30, w: 672, h: 290 }, narrow: { x: 8, y: 8, w: 324, h: 440 } },
];

const flows: MapFlow[] = [
  { path: ["laptop", "switch", "dhcp"], at: 0, speed: 170, text: "D", color: COLORS.amber, label: "DHCP request (broadcast)" },
  { path: ["dhcp", "switch", "laptop"], at: 2.2, speed: 170, text: "O", color: COLORS.violet, label: "Address and WDS server name" },
  { path: ["laptop", "switch", "wds"], at: 4.4, speed: 170, text: "?", color: COLORS.pink, label: "Ask WDS for a boot file" },
  { path: ["wds", "switch", "laptop"], at: 5.8, speed: 190, text: "B", color: COLORS.blue, label: "Boot image over TFTP", count: 4, gap: 0.45 },
  { path: ["wds", "switch", "laptop"], at: 9.6, speed: 190, text: "I", color: COLORS.green, label: "Install image", count: 4, gap: 0.45 },
];

const tags: MapTag[] = [
  { node: "laptop", text: "Network boot (PXE)", color: COLORS.amber, from: 0, to: 2.2, place: "above" },
  { node: "dhcp", text: "Use WDS 10.0.20.5", color: COLORS.violet, mono: true, from: 2.2, to: 4.4, place: "above" },
  { node: "wds", text: "boot.wim", color: COLORS.blue, mono: true, from: 5.8, to: 9.4, place: "above" },
  { node: "wds", text: "install.wim", color: COLORS.green, mono: true, from: 9.6, to: 13.4, place: "above" },
];

const tables: MapTable[] = [
  {
    node: "laptop",
    title: "Laptop",
    place: "below",
    width: 170,
    narrowShift: { x: 40, y: 0 },
    rows: [
      { text: "Address from DHCP", from: 3.4 },
      { text: "Windows PE running", from: 8.2 },
      { text: "Installing Windows", from: 11.6 },
    ],
  },
];

export function WdsPxeBoot() {
  return (
    <NetworkMap
      title="Network boot with WDS and PXE"
      description="A bare laptop broadcasts a DHCP request. The DHCP server replies with an address and the WDS server's name. The laptop then downloads the boot image from the WDS server over TFTP and starts Windows PE, which pulls the install image from the same server."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={14}
      size={{ wide: [700, 340], narrow: [340, 460] }}
    />
  );
}
