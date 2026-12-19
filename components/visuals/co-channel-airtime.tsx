"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Three access points and their clients on the same channel hear each other, so they transmit in turn.
const nodes: MapNode[] = [
  { id: "a1", glyph: "ap", label: "AP 1", detail: "channel 6", wide: { x: 140, y: 85 }, narrow: { x: 85, y: 60 } },
  { id: "a2", glyph: "ap", label: "AP 2", detail: "channel 6", wide: { x: 375, y: 85 }, narrow: { x: 85, y: 190 } },
  { id: "a3", glyph: "ap", label: "AP 3", detail: "channel 6", wide: { x: 610, y: 85 }, narrow: { x: 85, y: 320 } },
  { id: "c1", glyph: "laptop", label: "Client 1", wide: { x: 140, y: 235 }, narrow: { x: 255, y: 60 } },
  { id: "c2", glyph: "laptop", label: "Client 2", wide: { x: 375, y: 235 }, narrow: { x: 255, y: 190 } },
  { id: "c3", glyph: "laptop", label: "Client 3", wide: { x: 610, y: 235 }, narrow: { x: 255, y: 320 } },
];

const links: MapLink[] = [
  { from: "c1", to: "a1", kind: "wireless" },
  { from: "c2", to: "a2", kind: "wireless" },
  { from: "c3", to: "a3", kind: "wireless" },
];

const zones: MapZone[] = [
  { label: "One shared channel", tone: "wan", wide: { x: 8, y: 6, w: 734, h: 308 }, narrow: { x: 8, y: 6, w: 324, h: 400 } },
];

const flows: MapFlow[] = [
  { path: ["c1", "a1"], at: 0.5, speed: 120, color: COLORS.green, label: "Client 1 turn", roundTrip: true },
  { path: ["c2", "a2"], at: 3, speed: 120, color: COLORS.blue, label: "Client 2 turn", roundTrip: true },
  { path: ["c3", "a3"], at: 5.5, speed: 120, color: COLORS.pink, label: "Client 3 turn", roundTrip: true },
];

const tags: MapTag[] = [
  { node: "a2", text: "Waiting", place: "above", color: COLORS.red, from: 0.4, to: 2.8, narrowShift: { x: 0, y: 0 } },
  { node: "a3", text: "Waiting", place: "above", color: COLORS.red, from: 0.4, to: 5.3, narrowShift: { x: 0, y: 0 } },
  { node: "a1", text: "Waiting", place: "above", color: COLORS.red, from: 3, to: 8, narrowShift: { x: 0, y: 0 } },
  { node: "a3", text: "Waiting", place: "above", color: COLORS.red, from: 5.5, to: 5.6, narrowShift: { x: 0, y: 0 } },
  { node: "a2", text: "Waiting", place: "above", color: COLORS.red, from: 5.5, to: 8, narrowShift: { x: 0, y: 0 } },
  { node: "a3", text: "1/3 of airtime each", place: "below", color: COLORS.amber, from: 8.2, only: "wide" },
];

export function CoChannelAirtime() {
  return (
    <NetworkMap
      title="Co-channel contention: taking turns"
      description="Three access points on channel 6 can hear each other, so only one client transmits at a time while the others wait. Nothing is corrupted, but each client gets about a third of the airtime."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={10}
      size={{ wide: [750, 320], narrow: [340, 410] }}
    />
  );
}
