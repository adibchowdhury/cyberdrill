"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Three sign-ins reach Entra ID. Conditional Access reads the signals (user, device, location, risk)
// and gates each one: a compliant device on a trusted network gets in, a new location gets an MFA
// prompt first, and an unmanaged device with a risky sign-in is blocked.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "Managed laptop", detail: "Intune compliant", wide: { x: 90, y: 70 }, narrow: { x: 70, y: 60 } },
  { id: "unknown", glyph: "laptop", label: "Unknown device", detail: "not enrolled", wide: { x: 90, y: 260 }, narrow: { x: 270, y: 60 } },
  { id: "entra", glyph: "cloud", label: "Entra ID", detail: "Conditional Access", wide: { x: 340, y: 160 }, narrow: { x: 170, y: 200 } },
  { id: "phone", glyph: "phone", label: "Authenticator", detail: "approve sign-in", wide: { x: 340, y: 290 }, narrow: { x: 70, y: 370 } },
  { id: "app", glyph: "server", label: "Microsoft 365", detail: "the app", wide: { x: 610, y: 160 }, narrow: { x: 270, y: 370 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "entra" },
  { from: "unknown", to: "entra" },
  { from: "entra", to: "phone", kind: "wireless" },
  { from: "entra", to: "app" },
];

const zones: MapZone[] = [
  { label: "Conditional Access policy", tone: "internet", wide: { x: 240, y: 26, w: 200, h: 200 }, narrow: { x: 8, y: 120, w: 324, h: 160 } },
  { label: "Your cloud apps", tone: "lan2", wide: { x: 530, y: 26, w: 156, h: 200 }, narrow: { x: 190, y: 310, w: 142, h: 108 } },
];

const flows: MapFlow[] = [
  { path: ["laptop", "entra"], at: 0, speed: 150, text: "1", color: COLORS.blue, label: "Sign-in request" },
  { path: ["entra", "app"], at: 3, speed: 150, text: "OK", color: COLORS.green, label: "Access granted" },
  { path: ["laptop", "entra"], at: 5, speed: 150, text: "2", color: COLORS.blue, label: "Sign-in request" },
  { path: ["entra", "phone"], at: 7.2, speed: 120, roundTrip: true, text: "MFA", color: COLORS.violet, label: "MFA prompt" },
  { path: ["entra", "app"], at: 10, speed: 150, text: "OK", color: COLORS.green, label: "Access granted" },
  { path: ["unknown", "entra"], at: 11.6, speed: 150, drop: true, text: "3", color: COLORS.red, label: "Blocked" },
];

const tags: MapTag[] = [
  { node: "entra", text: "Compliant, trusted network", color: COLORS.green, from: 1.8, to: 4.6, place: "above", narrowShift: { x: 0, y: 6 } },
  { node: "entra", text: "New location: MFA", color: COLORS.violet, from: 6.8, to: 10, place: "above", narrowShift: { x: 0, y: 6 } },
  { node: "entra", text: "Unmanaged, high risk", color: COLORS.red, from: 13.4, to: 16.6, place: "above", narrowShift: { x: 0, y: 6 } },
];

export function ConditionalAccessGate() {
  return (
    <NetworkMap
      title="Conditional Access checks every sign-in"
      description="Three sign-ins reach Microsoft Entra ID. A managed, compliant laptop on a trusted network is granted access. The same laptop from a new location is first asked for MFA on the phone, then granted access. A sign-in from an unknown, unmanaged device with a high risk is blocked."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={17}
      size={{ wide: [700, 350], narrow: [340, 430] }}
    />
  );
}
