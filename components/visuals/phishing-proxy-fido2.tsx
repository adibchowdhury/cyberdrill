"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A real-time phishing proxy relays a password and a one-time code to the real site and copies the session cookie.
// A FIDO2 key then refuses to sign in because the address is not the real site's.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "User's browser", wide: { x: 100, y: 110 }, narrow: { x: 80, y: 70 } },
  { id: "key", glyph: "phone", label: "FIDO2 key", wide: { x: 100, y: 275 }, narrow: { x: 260, y: 70 } },
  { id: "proxy", glyph: "server", label: "Look-alike proxy", detail: "login.example.net", mono: true, wide: { x: 320, y: 110 }, narrow: { x: 170, y: 240 } },
  { id: "site", glyph: "cloud", label: "Real sign-in page", detail: "login.example.com", mono: true, wide: { x: 570, y: 110 }, narrow: { x: 170, y: 360 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "proxy" },
  { from: "proxy", to: "site", kind: "wan", color: "#71717a" },
  { from: "laptop", to: "key" },
];

const zones: MapZone[] = [
  { label: "User", tone: "lan", wide: { x: 14, y: 14, w: 170, h: 346 }, narrow: { x: 8, y: 8, w: 324, h: 160 } },
  { label: "In the middle", tone: "wan", wide: { x: 220, y: 14, w: 200, h: 346 }, narrow: { x: 8, y: 180, w: 324, h: 120 } },
  { label: "Real site", tone: "internet", wide: { x: 456, y: 14, w: 230, h: 346 }, narrow: { x: 8, y: 312, w: 324, h: 118 } },
];

const flows: MapFlow[] = [
  { path: ["laptop", "proxy", "site"], at: 0, speed: 170, color: COLORS.amber, label: "Password and one-time code, relayed" },
  { path: ["site", "proxy", "laptop"], at: 3.4, speed: 170, color: COLORS.violet, label: "Session cookie returned" },
  { path: ["site", "proxy", "laptop"], at: 8, speed: 170, color: COLORS.blue, label: "FIDO2 sign-in challenge" },
  { path: ["laptop", "key"], drop: true, at: 11, speed: 170, color: COLORS.red, label: "Key refuses the wrong address" },
];

const tags: MapTag[] = [
  { node: "proxy", text: "Cookie copied", color: COLORS.violet, place: "below", from: 5.5, to: 8, shift: { x: 0, y: 0 }, narrowShift: { x: 60, y: -50 } },
  { node: "key", text: ".net is not .com", color: COLORS.red, place: "below", from: 12, to: 15, shift: { x: 0, y: -8 }, narrowShift: { x: 0, y: -8 } },
];

export function PhishingProxyFido2() {
  return (
    <NetworkMap
      title="A phishing proxy against a FIDO2 key"
      description="A user types a password and a one-time code into a look-alike site that relays them to the real sign-in page and copies the session cookie it gets back. Later the real site sends a FIDO2 challenge through the same proxy, and the security key refuses to answer because the address does not match the real site."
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
