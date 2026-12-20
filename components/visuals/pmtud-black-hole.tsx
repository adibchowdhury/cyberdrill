"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A small packet crosses a tunnel router, a large packet with DF set is dropped
// there, and the ICMP "fragmentation needed" reply is filtered by a firewall.
const nodes: MapNode[] = [
  { id: "pc", glyph: "laptop", label: "Client", detail: "192.168.1.10", mono: true, wide: { x: 70, y: 190 }, narrow: { x: 170, y: 400 } },
  { id: "fw", glyph: "firewall", label: "Firewall", detail: "drops ICMP", wide: { x: 250, y: 190 }, narrow: { x: 170, y: 300 } },
  { id: "rt", glyph: "router", label: "Tunnel router", detail: "MTU 1400", wide: { x: 440, y: 190 }, narrow: { x: 170, y: 205 } },
  { id: "srv", glyph: "server", label: "Server", detail: "203.0.113.10", mono: true, wide: { x: 650, y: 190 }, narrow: { x: 170, y: 40 } },
];

const links: MapLink[] = [
  { from: "pc", to: "fw" },
  { from: "fw", to: "rt" },
  { from: "rt", to: "srv", kind: "wan", label: "tunnel" },
];

const zones: MapZone[] = [
  { label: "Office", tone: "lan", wide: { x: 14, y: 90, w: 300, h: 200 }, narrow: { x: 8, y: 255, w: 324, h: 205 } },
  { label: "Tunnel path", tone: "wan", wide: { x: 390, y: 90, w: 336, h: 200 }, narrow: { x: 8, y: 8, w: 324, h: 235 } },
];

const small = { color: COLORS.green, label: "Small packet: fits", speed: 170 };
const big = { color: COLORS.orange, label: "Large packet, DF set", speed: 170 };
const icmp = { color: COLORS.red, label: "ICMP \"too big\" reply", speed: 170 };

const flows: MapFlow[] = [
  { path: ["pc", "fw", "rt", "srv"], at: 0.3, ...small },
  { path: ["pc", "fw", "rt"], at: 3.4, drop: true, ...big },
  { path: ["rt", "fw"], at: 6.2, drop: true, ...icmp },
];

const tags: MapTag[] = [
  { node: "rt", text: "Too big: drop", place: "above", color: COLORS.orange, from: 5, to: 8.6 },
  { node: "fw", text: "ICMP blocked", place: "below", color: COLORS.red, from: 7.6 },
  { node: "pc", text: "Waiting...", place: "below", color: COLORS.amber, from: 8.8 },
];

export function PmtudBlackHole() {
  return (
    <NetworkMap
      title="A filtered ICMP reply creates an MTU black hole"
      description="A small packet crosses the tunnel router and reaches the server. A large packet with the Don't Fragment bit set is dropped at the tunnel router because it is too big. The router sends an ICMP fragmentation needed reply, but the firewall drops it, so the client never learns the right size and the session hangs."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={11.5}
      size={{ wide: [740, 362], narrow: [340, 485] }}
    />
  );
}
