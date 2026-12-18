"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Shared responsibility: the provider runs the facility and hardware, the customer runs identity, data and settings.
const nodes: MapNode[] = [
  { id: "admin", glyph: "laptop", label: "Your admin", wide: { x: 70, y: 90 }, narrow: { x: 85, y: 60 } },
  { id: "attacker", glyph: "host", label: "Attacker", detail: "no credentials", wide: { x: 70, y: 270 }, narrow: { x: 255, y: 60 } },
  { id: "inet", glyph: "cloud", label: "Internet", wide: { x: 210, y: 180 }, narrow: { x: 170, y: 168 } },
  { id: "signin", glyph: "controller", label: "Sign-in and MFA", wide: { x: 400, y: 100 }, narrow: { x: 85, y: 282 } },
  { id: "data", glyph: "server", label: "Your data", detail: "private by setting", wide: { x: 620, y: 100 }, narrow: { x: 255, y: 282 } },
  { id: "dc", glyph: "firewall", label: "Data centre", detail: "guards, power, cooling", wide: { x: 400, y: 270 }, narrow: { x: 85, y: 468 } },
  { id: "host", glyph: "server", label: "Physical hosts", detail: "patched by provider", wide: { x: 620, y: 270 }, narrow: { x: 255, y: 468 } },
];

const links: MapLink[] = [
  { from: "admin", to: "inet" },
  { from: "attacker", to: "inet" },
  { from: "inet", to: "signin" },
  { from: "signin", to: "data" },
  { from: "dc", to: "host" },
  { from: "host", to: "data" },
];

const zones: MapZone[] = [
  { label: "Outside", tone: "lan2", wide: { x: 14, y: 14, w: 120, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 108 } },
  { label: "Internet", tone: "internet", wide: { x: 150, y: 110, w: 120, h: 140 }, narrow: { x: 8, y: 126, w: 324, h: 84 } },
  { label: "You manage: identity and data", tone: "lan", wide: { x: 330, y: 14, w: 396, h: 172 }, narrow: { x: 8, y: 220, w: 324, h: 170 } },
  { label: "Provider manages: facility and hardware", tone: "closet", wide: { x: 330, y: 200, w: 396, h: 146 }, narrow: { x: 8, y: 400, w: 324, h: 160 } },
];

const flows: MapFlow[] = [
  { path: ["admin", "inet", "signin", "data"], roundTrip: true, color: COLORS.green, label: "Your admin signs in with MFA", at: 0 },
  { path: ["attacker", "inet", "signin"], drop: true, color: COLORS.red, label: "Attacker is blocked at sign-in", at: 3.6 },
  { path: ["dc", "host"], roundTrip: true, color: COLORS.amber, label: "Provider keeps the hardware running", at: 6.4, quiet: true },
];

const tags: MapTag[] = [
  { node: "data", text: "your setting", place: "above", color: COLORS.green, from: 1, to: 11 },
  { node: "dc", text: "provider's job", place: "left", color: COLORS.amber, from: 6.4, to: 11, shift: { x: 0, y: 0 }, only: "wide" },
];

export function SharedResponsibilityMap() {
  return (
    <NetworkMap
      title="Who secures what in the cloud"
      description="An administrator signs in with multi-factor authentication and reaches the customer's data, while an attacker without credentials is blocked at sign-in. The customer manages identity, data and settings; the cloud provider manages the data centre, physical hosts and hardware."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 360], narrow: [340, 576] }}
    />
  );
}
