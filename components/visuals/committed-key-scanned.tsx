"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A developer commits an access key to a public repository, a scanning bot finds it and uses it,
// then the team rotates the key and the next attempt is refused.
const nodes: MapNode[] = [
  { id: "dev", glyph: "laptop", label: "Developer", detail: "10.0.5.20", mono: true, wide: { x: 85, y: 190 }, narrow: { x: 80, y: 70 } },
  { id: "repo", glyph: "cloud", label: "Public repo", detail: "Key in history", wide: { x: 345, y: 90 }, narrow: { x: 255, y: 70 } },
  { id: "bot", glyph: "laptop", label: "Scanning bot", detail: "203.0.113.60", mono: true, wide: { x: 345, y: 290 }, narrow: { x: 255, y: 215 } },
  { id: "api", glyph: "cloud", label: "Cloud APIs", detail: "Access key in use", wide: { x: 605, y: 190 }, narrow: { x: 80, y: 350 } },
];

const links: MapLink[] = [
  { from: "dev", to: "repo", kind: "wan" },
  { from: "bot", to: "repo", kind: "wan" },
  { from: "bot", to: "api", kind: "wan" },
  { from: "dev", to: "api" },
];

const zones: MapZone[] = [
  { label: "Your team", tone: "lan", wide: { x: 14, y: 14, w: 160, h: 346 }, narrow: { x: 8, y: 8, w: 150, h: 130 } },
  { label: "Internet", tone: "internet", wide: { x: 230, y: 14, w: 230, h: 346 }, narrow: { x: 170, y: 8, w: 162, h: 290 } },
  { label: "Cloud account", tone: "lan2", wide: { x: 510, y: 14, w: 176, h: 346 }, narrow: { x: 8, y: 310, w: 324, h: 122 } },
];

const commit = { color: COLORS.amber, label: "Key committed by mistake" };
const abuse = { color: COLORS.red, label: "Bot finds and uses the key" };
const rotate = { color: COLORS.green, label: "Team rotates the key" };

const flows: MapFlow[] = [
  { path: ["dev", "repo"], at: 0, speed: 150, ...commit },
  { path: ["bot", "repo"], roundTrip: true, at: 3, speed: 150, ...abuse },
  { path: ["bot", "api"], roundTrip: true, at: 5.5, count: 2, gap: 1.2, speed: 150, ...abuse },
  { path: ["dev", "api"], at: 9, speed: 150, ...rotate },
  { path: ["bot", "api"], drop: true, at: 11.5, speed: 150, ...abuse },
];

const tags: MapTag[] = [
  { node: "repo", text: "Key in history", color: COLORS.amber, place: "above", from: 1, to: 15, shift: { x: 0, y: -2 }, narrowShift: { x: 0, y: -2 } },
  { node: "api", text: "Key active", color: COLORS.red, place: "above", from: 0, to: 9.5, shift: { x: 0, y: -2 }, narrowShift: { x: 0, y: -2 } },
  { node: "api", text: "Key rotated", color: COLORS.green, place: "above", from: 10, to: 15, shift: { x: 0, y: -2 }, narrowShift: { x: 0, y: -2 } },
];

export function CommittedKeyScanned() {
  return (
    <NetworkMap
      title="A committed key is found within minutes"
      description="A developer accidentally commits a cloud access key to a public repository. A scanning bot at a documentation IP address finds it in the repository history and uses it against the cloud APIs. The team then rotates the key and the bot's next attempt is refused."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={15}
      size={{ wide: [700, 374], narrow: [340, 440] }}
    />
  );
}
