"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// The office router and the VPN gateway swap routes over BGP inside two tunnels. Tunnel 1 drops and traffic moves to tunnel 2.
const nodes: MapNode[] = [
  { id: "office", glyph: "router", label: "Office router", detail: "AS 65000", wide: { x: 70, y: 165 }, narrow: { x: 70, y: 50 } },
  { id: "t1", glyph: "switch", label: "", hidden: true, wide: { x: 380, y: 75 }, narrow: { x: 80, y: 190 } },
  { id: "t2", glyph: "switch", label: "", hidden: true, wide: { x: 380, y: 255 }, narrow: { x: 260, y: 190 } },
  { id: "gw", glyph: "router", label: "VPN gateway", detail: "AS 65515", wide: { x: 690, y: 165 }, narrow: { x: 170, y: 350 } },
];

const links: MapLink[] = [
  { from: "office", to: "t1", kind: "wan" },
  { from: "t1", to: "gw", kind: "wan", label: "Tunnel 1" },
  { from: "office", to: "t2", kind: "wan" },
  { from: "t2", to: "gw", kind: "wan", label: "Tunnel 2" },
];

const zones: MapZone[] = [
  { label: "Internet: encrypted IPsec tunnels", tone: "internet", wide: { x: 215, y: 12, w: 330, h: 306 }, narrow: { x: 8, y: 105, w: 324, h: 175 } },
];

const SPEED = 200;
const pos = new Map(nodes.map((n) => [n.id, n.wide]));
const secs = (path: string[]) => {
  let length = 0;
  for (let i = 1; i < path.length; i += 1) {
    const p = pos.get(path[i - 1])!;
    const q = pos.get(path[i])!;
    length += Math.hypot(p.x - q.x, p.y - q.y);
  }
  return length / SPEED;
};

const BGP = { color: COLORS.green, label: "BGP route updates", speed: SPEED, quiet: true };
const DATA = { color: COLORS.blue, label: "Encrypted traffic", speed: SPEED, quiet: true };

const flows: MapFlow[] = [];
// BGP sessions come up in both tunnels and routes are exchanged.
flows.push({ path: ["office", "t1", "gw"], at: 0, roundTrip: true, ...BGP });
flows.push({ path: ["office", "t2", "gw"], at: 0.3, roundTrip: true, ...BGP });
// Traffic uses both tunnels.
flows.push({ path: ["office", "t1", "gw"], at: 4.2, count: 2, gap: 0.8, ...DATA });
flows.push({ path: ["office", "t2", "gw"], at: 4.6, count: 2, gap: 0.8, ...DATA });
// Tunnel 1 drops: a packet is lost at the break, the BGP session times out and its routes are withdrawn.
const downAt = 7.4;
flows.push({ path: ["office", "t1"], at: downAt, drop: true, ...DATA });
const withdrawn = downAt + 1.6;
// All traffic now takes tunnel 2.
flows.push({ path: ["office", "t2", "gw"], at: withdrawn + 0.4, count: 3, gap: 0.8, ...DATA });
const end = withdrawn + 0.4 + 2 * 0.8 + secs(["office", "t2", "gw"]);

const tags: MapTag[] = [
  { node: "t1", text: "Tunnel 1 drops", place: "above", color: COLORS.red, from: downAt, narrowShift: { x: 0, y: 0 } },
  { node: "t2", text: "Carries all traffic", place: "below", color: COLORS.green, from: withdrawn, narrowShift: { x: 0, y: 0 } },
];

const rows = [{ text: "10.20.0.0/16 via T1", from: 1.8 }, { text: "10.20.0.0/16 via T2", from: 2.2 }];

const tables: MapTable[] = [
  { node: "office", title: "Learned over BGP", place: "below", width: 160, shift: { x: 50, y: -5 }, rows, only: "wide" },
  { node: "office", title: "Learned over BGP", place: "right", width: 160, rows, only: "narrow" },
];

export function VpnBgpFailover() {
  return (
    <NetworkMap
      title="BGP reroutes traffic when a tunnel drops"
      description="An office router and a cloud VPN gateway exchange routes over BGP inside two encrypted tunnels and send traffic through both. When tunnel 1 drops, its routes are withdrawn and all traffic moves to tunnel 2."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={end + 1.6}
      size={{ wide: [760, 330], narrow: [340, 440] }}
    />
  );
}
