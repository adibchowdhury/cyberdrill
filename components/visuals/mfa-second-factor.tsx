"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// The employee signs in with a password and approves a prompt on their phone. An attacker with the same password
// reaches the second step and is stopped, because the prompt goes to a phone the attacker does not have.
const nodes: MapNode[] = [
  { id: "attacker", glyph: "cloud", label: "Attacker", detail: "203.0.113.50", mono: true, wide: { x: 110, y: 90 }, narrow: { x: 170, y: 58 } },
  { id: "laptop", glyph: "laptop", label: "Employee laptop", wide: { x: 90, y: 262 }, narrow: { x: 80, y: 392 } },
  { id: "phone", glyph: "phone", label: "Employee phone", detail: "second factor", wide: { x: 270, y: 262 }, narrow: { x: 262, y: 392 } },
  { id: "signin", glyph: "server", label: "Sign-in service", detail: "password + MFA", wide: { x: 500, y: 110 }, narrow: { x: 110, y: 196 } },
  { id: "app", glyph: "server", label: "Company app", wide: { x: 600, y: 262 }, narrow: { x: 262, y: 196 } },
];

const links: MapLink[] = [
  { from: "attacker", to: "signin", kind: "wan" },
  { from: "laptop", to: "signin" },
  { from: "phone", to: "signin", kind: "wireless" },
  { from: "signin", to: "app" },
];

const zones: MapZone[] = [
  { label: "Internet", tone: "internet", wide: { x: 14, y: 14, w: 230, h: 146 }, narrow: { x: 8, y: 8, w: 324, h: 100 } },
  { label: "Employee", tone: "lan2", wide: { x: 14, y: 190, w: 330, h: 156 }, narrow: { x: 8, y: 318, w: 324, h: 214 } },
  { label: "Company", tone: "lan", wide: { x: 390, y: 14, w: 296, h: 332 }, narrow: { x: 8, y: 122, w: 324, h: 182 } },
];

const password = { color: COLORS.blue, label: "Password" };
const prompt = { color: COLORS.amber, label: "Second-factor prompt" };
const approved = { color: COLORS.green, label: "Approved" };
const blocked = { color: COLORS.red, label: "Blocked: no second factor" };

const flows: MapFlow[] = [
  { path: ["laptop", "signin"], at: 0, speed: 220, ...password },
  { path: ["signin", "phone"], at: 2.4, speed: 220, ...prompt },
  { path: ["phone", "signin"], at: 4.2, speed: 220, ...approved },
  { path: ["signin", "app"], at: 5.8, speed: 220, ...approved },
  { path: ["attacker", "signin"], at: 8.4, speed: 220, ...password },
  { path: ["signin", "phone"], at: 10.2, speed: 220, quiet: true, ...prompt },
  { path: ["attacker", "signin"], at: 12.2, speed: 220, drop: true, ...blocked },
];

const tags: MapTag[] = [
  { node: "phone", text: "Employee taps Approve", color: COLORS.green, place: "above", from: 3.4, to: 7, narrowShift: { x: 0, y: 0 } },
  { node: "attacker", text: "Stolen password", color: COLORS.orange, place: "right", from: 8, to: 14.8, narrowShift: { x: 0, y: 0 } },
  { node: "phone", text: "Attacker cannot approve", color: COLORS.red, place: "above", from: 11, to: 14.8, narrowShift: { x: 0, y: 0 } },
];

export function MfaSecondFactor() {
  return (
    <NetworkMap
      title="Multi-factor authentication: a stolen password is not enough"
      description="An employee signs in with a password, the sign-in service sends a prompt to their phone, they approve it and reach the company app. An attacker who has stolen the same password reaches the second step, but the prompt goes to the employee's phone, so the attacker is blocked."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={15.2}
      size={{ wide: [700, 360], narrow: [340, 540] }}
    />
  );
}
