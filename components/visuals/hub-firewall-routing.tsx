"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Hub-and-spoke with a firewall in the hub. A user-defined route on each spoke sends traffic for the other
// spoke to the firewall's private IP. Allowed traffic is forwarded across the second peering; the rest is dropped.
const nodes: MapNode[] = [
  { id: "a", glyph: "server", label: "VM in spoke A", detail: "10.20.0.4", mono: true, wide: { x: 110, y: 150 }, narrow: { x: 170, y: 90 } },
  { id: "fw", glyph: "firewall", label: "Hub firewall", detail: "10.10.1.4", mono: true, wide: { x: 375, y: 150 }, narrow: { x: 170, y: 270 } },
  { id: "b", glyph: "server", label: "VM in spoke B", detail: "10.30.0.4", mono: true, wide: { x: 640, y: 150 }, narrow: { x: 170, y: 450 } },
];

const links: MapLink[] = [
  { from: "a", to: "fw", kind: "fiber", label: "peering" },
  { from: "fw", to: "b", kind: "fiber", label: "peering" },
];

const zones: MapZone[] = [
  { label: "Spoke A", tone: "lan", wide: { x: 12, y: 8, w: 200, h: 304 }, narrow: { x: 8, y: 6, w: 324, h: 166 } },
  { label: "Hub", tone: "wan", wide: { x: 275, y: 8, w: 200, h: 304 }, narrow: { x: 8, y: 186, w: 324, h: 166 } },
  { label: "Spoke B", tone: "lan2", wide: { x: 538, y: 8, w: 200, h: 304 }, narrow: { x: 8, y: 366, w: 324, h: 158 } },
];

const flows: MapFlow[] = [
  // Allowed: HTTPS from spoke A to spoke B, through the firewall.
  { path: ["a", "fw", "b"], at: 0, color: COLORS.green, label: "Allowed: HTTPS (443)", speed: 120 },
  // Blocked: SSH from spoke A to spoke B stops at the firewall.
  { path: ["a", "fw"], at: 5.2, color: COLORS.amber, label: "Blocked: SSH (22)", drop: true, speed: 120 },
];

const tags: MapTag[] = [
  { node: "a", text: "Route: 10.30.0.0/16 → 10.10.1.4", place: "above", color: COLORS.blue, mono: true, shift: { x: 20, y: -4 }, only: "wide" },
  { node: "a", text: "UDR → 10.10.1.4", place: "right", color: COLORS.blue, mono: true, only: "narrow" },
  { node: "fw", text: "Allow 443", place: "above", color: COLORS.green, to: 4.8 },
  { node: "fw", text: "Deny 22 · logged", place: "above", color: COLORS.red, from: 5.8 },
];

export function HubFirewallRouting() {
  return (
    <NetworkMap
      title="Spoke-to-spoke traffic through a hub firewall"
      description="Two spoke virtual networks are each peered to a hub that holds a firewall. A route on spoke A sends traffic for spoke B to the firewall. An HTTPS packet is allowed and forwarded across the second peering to spoke B. A second packet for SSH is dropped at the firewall and logged."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={10.5}
      size={{ wide: [750, 320], narrow: [340, 530] }}
    />
  );
}
