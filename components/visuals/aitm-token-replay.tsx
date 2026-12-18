"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A victim signs in through a look-alike proxy and approves MFA. The proxy keeps the session token, and the attacker
// replays it from another address. The sign-in log shows the same session used from two different IP addresses.
const nodes: MapNode[] = [
  { id: "user", glyph: "laptop", label: "Victim", detail: "198.51.100.20", mono: true, wide: { x: 80, y: 100 }, narrow: { x: 62, y: 62 } },
  { id: "proxy", glyph: "server", label: "Look-alike proxy", detail: "login.example.net", mono: true, wide: { x: 270, y: 100 }, narrow: { x: 170, y: 62 } },
  { id: "site", glyph: "cloud", label: "Real sign-in service", detail: "login.example.com", mono: true, wide: { x: 560, y: 100 }, narrow: { x: 170, y: 190 } },
  { id: "attacker", glyph: "laptop", label: "Attacker", detail: "203.0.113.77", mono: true, wide: { x: 270, y: 280 }, narrow: { x: 270, y: 62 } },
  { id: "log", glyph: "controller", label: "Sign-in log", wide: { x: 560, y: 280 }, narrow: { x: 90, y: 190 } },
];

const links: MapLink[] = [
  { from: "user", to: "proxy" },
  { from: "proxy", to: "site", kind: "wan" },
  { from: "attacker", to: "site", kind: "wan" },
  { from: "site", to: "log" },
];

const zones: MapZone[] = [
  { label: "Phishing path", tone: "wan", wide: { x: 14, y: 14, w: 400, h: 150 }, narrow: { x: 8, y: 8, w: 324, h: 110 } },
  { label: "Attacker", tone: "internet", wide: { x: 14, y: 190, w: 400, h: 156 }, narrow: { x: 190, y: 8, w: 142, h: 110 } },
  { label: "Identity service", tone: "lan2", wide: { x: 440, y: 14, w: 246, h: 332 }, narrow: { x: 8, y: 130, w: 324, h: 270 } },
];

const flows: MapFlow[] = [
  { path: ["user", "proxy", "site"], at: 0.3, speed: 220, color: COLORS.amber, label: "Password and MFA approval, relayed" },
  { path: ["site", "proxy"], at: 3.2, speed: 220, color: COLORS.violet, label: "Session token, kept by the proxy" },
  { path: ["attacker", "site"], at: 7, speed: 220, color: COLORS.red, label: "Token replayed from another address" },
  { path: ["site", "log"], at: 2.4, speed: 220, color: COLORS.blue, label: "Sign-in events", quiet: true },
  { path: ["site", "log"], at: 8.4, speed: 220, color: COLORS.blue, quiet: true },
];

const rows = [
  { text: "198.51.100.20  MFA ok", from: 3.2 },
  { text: "203.0.113.77  same session", from: 9.2 },
];

const tables: MapTable[] = [
  { node: "log", title: "Sign-in log", place: "left", width: 190, shift: { x: -6, y: 0 }, only: "wide", rows },
  { node: "log", title: "Sign-in log", place: "below", width: 200, narrowShift: { x: 70, y: 10 }, only: "narrow", rows },
];

const tags: MapTag[] = [
  { node: "log", text: "One session, two addresses", color: COLORS.red, place: "above", from: 10.5, to: 15, shift: { x: 0, y: -4 }, narrowShift: { x: 70, y: 0 } },
];

export function AitmTokenReplay() {
  return (
    <NetworkMap
      title="AiTM phishing: a stolen session token"
      description="A victim signs in through a look-alike proxy, which relays the password and MFA approval to the real service and keeps the session token it returns. The attacker then replays that token from a different address without needing the password, and the sign-in log shows one session used from two addresses."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={15}
      size={{ wide: [700, 360], narrow: [340, 410] }}
    />
  );
}
