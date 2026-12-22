"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A domain member finds a domain controller by asking the domain's own DNS server for its SRV records. The same question sent to a public resolver gets no answer, so the domain join or sign-in fails.
const nodes: MapNode[] = [
  { id: "pc", glyph: "laptop", label: "New PC", detail: "HL-PC07", wide: { x: 85, y: 160 }, narrow: { x: 70, y: 70 } },
  { id: "sw", glyph: "switch", label: "Switch", wide: { x: 240, y: 160 }, narrow: { x: 70, y: 200 } },
  { id: "dc1", glyph: "server", label: "HL-DC01", detail: "DNS + AD DS", wide: { x: 430, y: 80 }, narrow: { x: 250, y: 90 } },
  { id: "dc2", glyph: "server", label: "HL-DC02", detail: "DNS + AD DS", wide: { x: 430, y: 225 }, narrow: { x: 250, y: 250 } },
  { id: "rtr", glyph: "router", label: "Router", wide: { x: 240, y: 355 }, narrow: { x: 70, y: 385 } },
  { id: "pub", glyph: "server", label: "Public DNS", detail: "203.0.113.53", mono: true, wide: { x: 600, y: 355 }, narrow: { x: 250, y: 455 } },
];

const links: MapLink[] = [
  { from: "pc", to: "sw" },
  { from: "sw", to: "dc1" },
  { from: "sw", to: "dc2" },
  { from: "dc1", to: "dc2" },
  { from: "sw", to: "rtr" },
  { from: "rtr", to: "pub", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "harborline.local", tone: "lan", wide: { x: 14, y: 8, w: 540, h: 296 }, narrow: { x: 8, y: 8, w: 324, h: 320 } },
  { label: "Internet", tone: "internet", wide: { x: 400, y: 318, w: 314, h: 74 }, narrow: { x: 170, y: 405, w: 162, h: 96 } },
];

const flows: MapFlow[] = [
  { path: ["pc", "sw", "dc1"], color: COLORS.blue, label: "DNS: where is a domain controller?", at: 0.5, speed: 170, roundTrip: true, text: "?" },
  { path: ["pc", "sw", "dc1"], color: COLORS.amber, label: "Join and sign in with the DC", at: 5, speed: 170, roundTrip: true },
  { path: ["dc1", "dc2"], color: COLORS.violet, label: "DCs replicate changes", at: 9.5, speed: 170, roundTrip: true, quiet: true },
  { path: ["pc", "sw", "rtr", "pub"], color: COLORS.red, label: "Same question to a public resolver", at: 11.5, speed: 190, drop: true, text: "?" },
];

const tags: MapTag[] = [
  { node: "dc1", text: "SRV records", color: COLORS.blue, place: "right", from: 2, to: 5, only: "wide" },
  { node: "dc1", text: "SRV records", color: COLORS.blue, place: "left", from: 2, to: 5, only: "narrow" },
  { node: "pc", text: "Joined", color: COLORS.green, place: "above", from: 8, to: 11.5 },
  { node: "pub", text: "Unknown domain", color: COLORS.red, place: "above", from: 14.5, to: 16, narrowShift: { x: 32, y: -2 } },
];

export function AdDnsFindDc() {
  return (
    <NetworkMap
      title="A computer finds its domain controller through DNS"
      description="A new PC asks the domain's own DNS server on HL-DC01 where a domain controller is, gets the answer, then joins and signs in with that domain controller. The two domain controllers copy changes to each other. When the same question goes to a public DNS resolver, it does not know the domain and the request fails."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={16}
      size={{ wide: [724, 410], narrow: [340, 515] }}
    />
  );
}
