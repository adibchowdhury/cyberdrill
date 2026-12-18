"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Two laptops query the same resolver. The resolver log shows a normal lookup and a repeating lookup of an odd name.
const nodes: MapNode[] = [
  { id: "pc", glyph: "laptop", label: "Laptop A", detail: "10.0.10.21", mono: true, wide: { x: 90, y: 90 }, narrow: { x: 62, y: 60 } },
  { id: "bad", glyph: "laptop", label: "Laptop B", detail: "10.0.10.57", mono: true, wide: { x: 90, y: 270 }, narrow: { x: 62, y: 190 } },
  { id: "resolver", glyph: "server", label: "DNS resolver", detail: "10.0.10.2", mono: true, wide: { x: 290, y: 180 }, narrow: { x: 190, y: 125 } },
  { id: "dns", glyph: "cloud", label: "Internet DNS", wide: { x: 580, y: 180 }, narrow: { x: 170, y: 440 } },
];

const links: MapLink[] = [
  { from: "pc", to: "resolver" },
  { from: "bad", to: "resolver" },
  { from: "resolver", to: "dns", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "Office network", tone: "lan", wide: { x: 14, y: 14, w: 400, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 310 } },
  { label: "Internet", tone: "internet", wide: { x: 470, y: 14, w: 216, h: 332 }, narrow: { x: 8, y: 372, w: 324, h: 166 } },
];

const normal = { color: COLORS.green, label: "Normal lookup" };
const beacon = { color: COLORS.orange, label: "Repeating lookup of an odd name" };

const flows: MapFlow[] = [
  { path: ["pc", "resolver", "dns"], roundTrip: true, at: 0, speed: 200, ...normal },
  { path: ["bad", "resolver", "dns"], roundTrip: true, at: 3.5, speed: 200, ...beacon },
  { path: ["bad", "resolver", "dns"], roundTrip: true, at: 6.5, speed: 200, ...beacon },
  { path: ["bad", "resolver", "dns"], roundTrip: true, at: 9.5, speed: 200, ...beacon },
];

const tags: MapTag[] = [
  { node: "bad", text: "Every 3 seconds", color: COLORS.orange, place: "below", from: 7, to: 14, narrowShift: { x: 0, y: 0 } },
];

const tables: MapTable[] = [
  {
    node: "resolver",
    title: "Resolver log",
    place: "below",
    width: 236,
    narrowShift: { x: 0, y: 0 },
    rows: [
      { text: ".21 → www.example.com", from: 1.2 },
      { text: ".57 → x7k2q.example.net", from: 4.5 },
      { text: ".57 → x7k2q.example.net", from: 7.5 },
      { text: ".57 → x7k2q.example.net", from: 10.5 },
    ],
  },
];

export function DnsLogBeacon() {
  return (
    <NetworkMap
      title="Reading a DNS log: spotting a beacon"
      description="Two laptops use the same DNS resolver. Laptop A looks up a normal website once. Laptop B looks up the same random-looking name again and again at regular intervals. The resolver log fills with the repeating entries, which is the pattern a defender looks for when malware is calling home."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={14.5}
      size={{ wide: [700, 360], narrow: [340, 552] }}
    />
  );
}
