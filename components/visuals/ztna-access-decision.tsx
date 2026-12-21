"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Zero trust access decision: every request is checked against identity and device posture
// before the identity-aware proxy lets it through. A managed, healthy laptop is allowed;
// an unmanaged laptop with the same user is refused.
const nodes: MapNode[] = [
  { id: "c1", glyph: "laptop", label: "Managed laptop", detail: "disk encrypted", wide: { x: 70, y: 70 }, narrow: { x: 55, y: 70 } },
  { id: "c2", glyph: "laptop", label: "Unmanaged laptop", detail: "no posture report", wide: { x: 70, y: 280 }, narrow: { x: 55, y: 340 } },
  { id: "px", glyph: "firewall", label: "Identity-aware proxy", detail: "enforcement point", wide: { x: 300, y: 175 }, narrow: { x: 170, y: 205 } },
  { id: "idp", glyph: "cloud", label: "Identity provider", detail: "MFA, user, groups", wide: { x: 300, y: 55 }, narrow: { x: 170, y: 70 } },
  { id: "pol", glyph: "controller", label: "Policy engine", detail: "decision point", wide: { x: 530, y: 55 }, narrow: { x: 285, y: 70 } },
  { id: "app", glyph: "server", label: "Finance app", detail: "198.51.100.30", wide: { x: 530, y: 280 }, narrow: { x: 285, y: 340 } },
];

const links: MapLink[] = [
  { from: "c1", to: "px" },
  { from: "c2", to: "px" },
  { from: "px", to: "idp" },
  { from: "idp", to: "pol" },
  { from: "px", to: "app" },
];

const zones: MapZone[] = [
  { label: "Decision: who and what device", tone: "internet", wide: { x: 210, y: 10, w: 440, h: 110 }, narrow: { x: 100, y: 10, w: 232, h: 120 } },
  { label: "Private application network", tone: "lan", wide: { x: 440, y: 230, w: 266, h: 120 }, narrow: { x: 100, y: 280, w: 232, h: 120 } },
];

const request = { color: COLORS.blue, label: "Access request" };
const check = { color: COLORS.amber, label: "Identity and posture check" };
const allowed = { color: COLORS.green, label: "Allowed, per application" };
const refused = { color: COLORS.red, label: "Refused" };

const flows: MapFlow[] = [
  { path: ["c1", "px"], at: 0, speed: 170, ...request },
  { path: ["px", "idp", "pol"], at: 1, roundTrip: true, speed: 170, ...check },
  { path: ["c1", "px", "app"], at: 4.5, roundTrip: true, speed: 170, ...allowed },
  { path: ["c2", "px"], at: 8.5, speed: 170, ...request },
  { path: ["px", "idp", "pol"], at: 9.5, roundTrip: true, speed: 170, ...check },
  { path: ["c2", "px"], at: 13, drop: true, speed: 170, ...refused },
];

const tags: MapTag[] = [
  { node: "pol", text: "Healthy: allow", place: "below", color: COLORS.green, from: 3.5, to: 8, narrowShift: { x: 0, y: 0 } },
  { node: "pol", text: "Not compliant: deny", place: "below", color: COLORS.red, from: 12, to: 16, narrowShift: { x: -55, y: 0 } },
];

export function ZtnaAccessDecision() {
  return (
    <NetworkMap
      title="Every request is decided before the app is reachable"
      description="A managed laptop asks the identity-aware proxy for the finance app. The proxy checks the user with the identity provider and the device with the policy engine, then allows access to that one application. An unmanaged laptop makes the same request, fails the check and is refused without ever reaching the application network."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={16}
      size={{ wide: [720, 374], narrow: [340, 414] }}
    />
  );
}
