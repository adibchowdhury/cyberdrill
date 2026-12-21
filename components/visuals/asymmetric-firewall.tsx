"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// The request crosses firewall A, which records the session. The reply returns through firewall B, which has no session and drops it.
const nodes: MapNode[] = [
  { id: "cl", glyph: "laptop", label: "Branch host", detail: "10.1.1.25", wide: { x: 60, y: 160 }, narrow: { x: 70, y: 50 } },
  { id: "r1", glyph: "router", label: "Router", wide: { x: 200, y: 160 }, narrow: { x: 70, y: 150 } },
  { id: "fa", glyph: "firewall", label: "Firewall A", wide: { x: 360, y: 65 }, narrow: { x: 70, y: 255 } },
  { id: "fb", glyph: "firewall", label: "Firewall B", wide: { x: 360, y: 255 }, narrow: { x: 260, y: 255 } },
  { id: "r2", glyph: "router", label: "Router", wide: { x: 520, y: 160 }, narrow: { x: 260, y: 150 } },
  { id: "sv", glyph: "server", label: "Server", detail: "10.2.2.10", wide: { x: 670, y: 160 }, narrow: { x: 260, y: 50 } },
];

const links: MapLink[] = [
  { from: "cl", to: "r1" },
  { from: "r1", to: "fa" },
  { from: "r1", to: "fb" },
  { from: "fa", to: "r2" },
  { from: "fb", to: "r2" },
  { from: "r2", to: "sv" },
];

const zones: MapZone[] = [
  { label: "Branch", tone: "lan", wide: { x: 8, y: 105, w: 245, h: 110 }, narrow: { x: 8, y: 6, w: 112, h: 190 } },
  { label: "Data centre", tone: "lan2", wide: { x: 470, y: 105, w: 270, h: 110 }, narrow: { x: 220, y: 6, w: 112, h: 190 } },
];

const flows: MapFlow[] = [
  { path: ["cl", "r1", "fa", "r2", "sv"], at: 0.3, speed: 190, color: COLORS.blue, label: "Request", text: "1" },
  { path: ["sv", "r2", "fb"], at: 4.6, speed: 190, color: COLORS.green, label: "Reply", drop: true },
];

const tags: MapTag[] = [
  { node: "fa", text: "Session saved", place: "above", color: COLORS.blue, from: 2.2 },
  { node: "fb", text: "No session: drop", place: "below", color: COLORS.red, from: 6.4 },
];

export function AsymmetricFirewall() {
  return (
    <NetworkMap
      title="The reply takes a different road"
      description="A branch host sends a request through firewall A, which records the connection. The server's reply returns through firewall B, which has never seen the request, so it has no matching session and drops the reply."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={9.5}
      size={{ wide: [750, 320], narrow: [340, 345] }}
    />
  );
}
