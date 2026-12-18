"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Two attacks on one sign-in service, seen by two counters: failures per account and accounts tried per source.
// Host A guesses many passwords at one account (a per-user count catches it).
// Host B tries one password on each of several accounts (only a per-source count catches it).
const nodes: MapNode[] = [
  { id: "a", glyph: "host", label: "Host A", detail: "198.51.100.10", mono: true, wide: { x: 100, y: 100 }, narrow: { x: 85, y: 70 } },
  { id: "b", glyph: "host", label: "Host B", detail: "203.0.113.50", mono: true, wide: { x: 100, y: 290 }, narrow: { x: 255, y: 70 } },
  { id: "service", glyph: "server", label: "Sign-in service", wide: { x: 307, y: 195 }, narrow: { x: 170, y: 225 } },
  { id: "siem", glyph: "controller", label: "Log counters", wide: { x: 553, y: 195 }, narrow: { x: 170, y: 335 } },
];

const links: MapLink[] = [
  { from: "a", to: "service" },
  { from: "b", to: "service" },
  { from: "service", to: "siem" },
];

const zones: MapZone[] = [
  { label: "Sources", tone: "wan", wide: { x: 14, y: 14, w: 180, h: 372 }, narrow: { x: 8, y: 8, w: 324, h: 150 } },
  { label: "Target", tone: "lan", wide: { x: 222, y: 14, w: 170, h: 372 }, narrow: { x: 8, y: 170, w: 324, h: 110 } },
  { label: "Detection", tone: "lan2", wide: { x: 420, y: 14, w: 266, h: 372 }, narrow: { x: 8, y: 292, w: 324, h: 270 } },
];

const flows: MapFlow[] = [
  { path: ["a", "service"], at: 0, count: 5, gap: 0.6, speed: 200, color: COLORS.amber, label: "Five passwords tried on one account", quiet: true },
  { path: ["b", "service"], at: 0.3, count: 5, gap: 0.6, speed: 200, color: COLORS.pink, label: "One password tried on five accounts", quiet: true },
  { path: ["service", "siem"], at: 2, count: 4, gap: 0.9, speed: 180, color: COLORS.blue, label: "Failed-logon events", quiet: true },
];

const tables: MapTable[] = [
  {
    node: "siem",
    title: "Failures per account",
    place: "above",
    width: 220,
    shift: { x: 0, y: 0 },
    narrowShift: { x: 0, y: 180 },
    rows: [
      { text: "alice   5 failures", from: 4 },
      { text: "bob     1 failure", from: 4.4 },
      { text: "carol   1 failure", from: 4.8 },
      { text: "dave    1 failure", from: 5.2 },
    ],
  },
  {
    node: "siem",
    title: "Accounts tried per source",
    place: "below",
    width: 220,
    shift: { x: 0, y: 0 },
    narrowShift: { x: 0, y: 100 },
    rows: [
      { text: "198.51.100.10  1 account", from: 6 },
      { text: "203.0.113.50   5 accounts", from: 6.6 },
    ],
  },
];

const tags: MapTag[] = [
  { node: "a", text: "Brute force: alice", color: COLORS.red, place: "below", from: 7.5, to: 14 },
  { node: "b", text: "Password spray", color: COLORS.red, place: "below", from: 8.5, to: 14 },
];

export function BruteForceVsSpray() {
  return (
    <NetworkMap
      title="Brute force and password spraying, as the counters see them"
      description="One host sends five password guesses at a single account while a second host sends one guess to each of five accounts. Both produce failed-logon events, but the per-account counter flags only the first, and the per-source counter of accounts tried flags only the second."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tables={tables}
      tags={tags}
      loop={15}
      size={{ wide: [700, 400], narrow: [340, 570] }}
    />
  );
}
