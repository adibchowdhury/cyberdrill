"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Frames from three VLANs share one trunk. The tag is added entering the trunk and removed leaving it.
const nodes: MapNode[] = [
  { id: "s1", glyph: "host", label: "Sales PC", detail: "VLAN 10", wide: { x: 70, y: 55 }, narrow: { x: 55, y: 50 } },
  { id: "h1", glyph: "laptop", label: "HR laptop", detail: "VLAN 20", wide: { x: 70, y: 160 }, narrow: { x: 170, y: 50 } },
  { id: "e1", glyph: "host", label: "Eng PC", detail: "VLAN 30", wide: { x: 70, y: 265 }, narrow: { x: 285, y: 50 } },
  { id: "sw1", glyph: "switch", label: "Switch A", wide: { x: 250, y: 160 }, narrow: { x: 170, y: 190 } },
  { id: "sw2", glyph: "switch", label: "Switch B", wide: { x: 500, y: 160 }, narrow: { x: 170, y: 330 } },
  { id: "s2", glyph: "server", label: "Sales server", detail: "VLAN 10", wide: { x: 670, y: 55 }, narrow: { x: 55, y: 450 } },
  { id: "h2", glyph: "server", label: "HR server", detail: "VLAN 20", wide: { x: 670, y: 160 }, narrow: { x: 170, y: 450 } },
  { id: "e2", glyph: "server", label: "Eng server", detail: "VLAN 30", wide: { x: 670, y: 265 }, narrow: { x: 285, y: 450 } },
];

const links: MapLink[] = [
  { from: "s1", to: "sw1" },
  { from: "h1", to: "sw1" },
  { from: "e1", to: "sw1" },
  { from: "sw1", to: "sw2", label: "Trunk" },
  { from: "sw2", to: "s2" },
  { from: "sw2", to: "h2" },
  { from: "sw2", to: "e2" },
];

const zones: MapZone[] = [
  { label: "Access ports, no tag", tone: "lan", wide: { x: 12, y: 8, w: 200, h: 304 }, narrow: { x: 8, y: 6, w: 324, h: 100 } },
  { label: "Access ports, no tag", tone: "lan2", wide: { x: 548, y: 8, w: 192, h: 304 }, narrow: { x: 8, y: 392, w: 324, h: 128 } },
];

const SPEED = 200;
const pos = new Map(nodes.map((n) => [n.id, n.wide]));
const secs = (a: string, b: string) => {
  const p = pos.get(a)!;
  const q = pos.get(b)!;
  return Math.hypot(p.x - q.x, p.y - q.y) / SPEED;
};

const vlans = [
  { src: "s1", dst: "s2", text: "10", color: COLORS.blue, label: "VLAN 10 (Sales)" },
  { src: "h1", dst: "h2", text: "20", color: COLORS.green, label: "VLAN 20 (HR)" },
  { src: "e1", dst: "e2", text: "30", color: COLORS.amber, label: "VLAN 30 (Engineering)" },
];

const flows: MapFlow[] = [];
vlans.forEach((v, i) => {
  const start = i * 0.5;
  const t1 = start + secs(v.src, "sw1") + 0.15;
  const t2 = t1 + secs("sw1", "sw2") + 0.15;
  flows.push({ path: [v.src, "sw1"], at: start, speed: SPEED, quiet: true, color: v.color, label: v.label });
  flows.push({ path: ["sw1", "sw2"], at: t1, speed: SPEED, text: v.text, quiet: true, color: v.color, label: v.label });
  flows.push({ path: ["sw2", v.dst], at: t2, speed: SPEED, color: v.color, label: v.label });
});

const tags: MapTag[] = [
  { node: "sw1", text: "Adds tag", place: "above", color: COLORS.cyan, from: 1.3 },
  { node: "sw2", text: "Removes tag", place: "above", color: COLORS.cyan, from: 3.2 },
];

export function VlanTagging() {
  return (
    <NetworkMap
      title="One trunk, three VLANs"
      description="Three departments send frames into one switch on access ports without tags. Switch A adds an 802.1Q tag with the VLAN number and sends all three VLANs across one trunk cable. Switch B reads the tag, removes it and delivers each frame to the server in its own VLAN."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={7.6}
      size={{ wide: [750, 320], narrow: [340, 530] }}
    />
  );
}
