"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A laptop asks its resolver; the resolver walks root, TLD and authoritative servers, then answers and caches.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "Laptop", detail: "10.0.10.57", mono: true, wide: { x: 90, y: 170 }, narrow: { x: 60, y: 62 } },
  { id: "resolver", glyph: "server", label: "Resolver", detail: "10.0.10.2", mono: true, wide: { x: 270, y: 150 }, narrow: { x: 190, y: 120 } },
  { id: "root", glyph: "server", label: "Root server", wide: { x: 570, y: 56 }, narrow: { x: 56, y: 330 } },
  { id: "tld", glyph: "server", label: "TLD (.com)", wide: { x: 570, y: 170 }, narrow: { x: 170, y: 330 } },
  { id: "auth", glyph: "server", label: "Authoritative", detail: "example.com", wide: { x: 570, y: 282 }, narrow: { x: 284, y: 330 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "resolver" },
  { from: "resolver", to: "root", kind: "wan" },
  { from: "resolver", to: "tld", kind: "wan" },
  { from: "resolver", to: "auth", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "Office network", tone: "lan", wide: { x: 14, y: 14, w: 378, h: 312 }, narrow: { x: 8, y: 8, w: 324, h: 224 } },
  { label: "Internet: the DNS hierarchy", tone: "internet", wide: { x: 450, y: 14, w: 236, h: 330 }, narrow: { x: 8, y: 262, w: 324, h: 176 } },
];

const ask = { color: COLORS.amber, label: "Question: www.example.com?" };
const refer = { color: COLORS.violet, label: "Resolver asks, server points onward" };
const answer = { color: COLORS.green, label: "The answer: 203.0.113.10" };

const flows: MapFlow[] = [
  { path: ["laptop", "resolver"], at: 0, speed: 200, ...ask },
  { path: ["resolver", "root"], roundTrip: true, at: 1.4, speed: 240, ...refer },
  { path: ["resolver", "tld"], roundTrip: true, at: 4.2, speed: 240, ...refer },
  { path: ["resolver", "auth"], roundTrip: true, at: 7, speed: 240, ...answer },
  { path: ["resolver", "laptop"], at: 9.8, speed: 200, ...answer },
];

const tags: MapTag[] = [
  { node: "laptop", text: "www.example.com?", color: COLORS.amber, from: 0, to: 2, place: "above", shift: { x: 0, y: 0 } },
  { node: "root", text: "Ask .com", color: COLORS.violet, from: 3, to: 4.4, place: "above" },
  { node: "tld", text: "Ask example.com", color: COLORS.violet, from: 5.8, to: 7.2, place: "above" },
  { node: "auth", text: "203.0.113.10", color: COLORS.green, mono: true, from: 8.6, to: 10.4, place: "above" },
];

const tables: MapTable[] = [
  {
    node: "resolver",
    title: "Resolver cache",
    place: "below",
    width: 212,
    narrowShift: { x: 0, y: 0 },
    rows: [{ text: "www.example.com → 203.0.113.10", from: 9.2 }],
  },
];

export function DnsResolution() {
  return (
    <NetworkMap
      title="DNS: following one lookup"
      description="A laptop asks its resolver for www.example.com. The resolver asks a root server, which points to the .com servers, then asks a .com server, which points to the example.com authoritative server. That server gives the address 203.0.113.10. The resolver returns it to the laptop and keeps a copy in its cache."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={13.4}
      size={{ wide: [700, 358], narrow: [340, 452] }}
    />
  );
}
