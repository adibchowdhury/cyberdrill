"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A VM resolves a storage account name. With the private DNS zone linked, the answer is a private address; with the link removed, it is the public one.
const nodes: MapNode[] = [
  { id: "vm", glyph: "server", label: "vm-app01", detail: "10.20.1.4", mono: true, wide: { x: 70, y: 100 }, narrow: { x: 70, y: 70 } },
  { id: "dns", glyph: "server", label: "Private DNS zone", detail: "privatelink.blob", wide: { x: 290, y: 100 }, narrow: { x: 250, y: 70 } },
  { id: "pe", glyph: "firewall", label: "Private endpoint", detail: "10.20.3.5", mono: true, wide: { x: 290, y: 260 }, narrow: { x: 70, y: 210 } },
  { id: "pdns", glyph: "cloud", label: "Public DNS", wide: { x: 650, y: 100 }, narrow: { x: 250, y: 330 } },
  { id: "stor", glyph: "cloud", label: "Storage account", detail: "203.0.113.45", mono: true, wide: { x: 650, y: 260 }, narrow: { x: 70, y: 330 } },
];

const links: MapLink[] = [
  { from: "vm", to: "dns" },
  { from: "vm", to: "pe" },
  { from: "pe", to: "stor", kind: "fiber" },
  { from: "vm", to: "pdns", kind: "wan" },
  { from: "vm", to: "stor", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "Virtual network 10.20.0.0/16", tone: "lan", wide: { x: 8, y: 12, w: 410, h: 318 }, narrow: { x: 8, y: 12, w: 324, h: 262 } },
  { label: "Public internet", tone: "internet", wide: { x: 500, y: 12, w: 250, h: 318 }, narrow: { x: 8, y: 285, w: 324, h: 140 } },
];

const SPEED = 200;
const pos = new Map(nodes.map((n) => [n.id, n.wide]));
const secs = (path: string[], round = false) => {
  let length = 0;
  for (let i = 1; i < path.length; i += 1) {
    const p = pos.get(path[i - 1])!;
    const q = pos.get(path[i])!;
    length += Math.hypot(p.x - q.x, p.y - q.y);
  }
  return (round ? length * 2 : length) / SPEED;
};

const DNS = { color: COLORS.violet, label: "DNS query and answer", speed: SPEED, quiet: true };
const DATA = { color: COLORS.blue, label: "Traffic to storage", speed: SPEED, quiet: true };

const flows: MapFlow[] = [];
// Zone linked: the query is answered privately and traffic stays inside the network.
flows.push({ path: ["vm", "dns"], at: 0.2, roundTrip: true, text: "?", ...DNS });
const privateData = 0.2 + secs(["vm", "dns"], true) + 0.4;
flows.push({ path: ["vm", "pe", "stor"], at: privateData, count: 2, gap: 0.7, ...DATA });
const brokenAt = privateData + 3.8;
// Link removed: the VM falls back to public DNS and is sent to the public address.
const publicQuery = brokenAt + 1.6;
flows.push({ path: ["vm", "pdns"], at: publicQuery, roundTrip: true, text: "?", ...DNS });
const publicData = publicQuery + secs(["vm", "pdns"], true) + 0.4;
flows.push({ path: ["vm", "stor"], at: publicData, drop: true, color: COLORS.red, label: "Public path refused", speed: SPEED });
const end = publicData + secs(["vm", "stor"]);

const tags: MapTag[] = [
  { node: "vm", text: "10.20.3.5", place: "below", mono: true, color: COLORS.green, from: 1.4, to: brokenAt, shift: { x: 0, y: 4 }, narrowShift: { x: 0, y: 4 } },
  { node: "dns", text: "Linked", place: "above", color: COLORS.green, from: 0, to: brokenAt },
  { node: "dns", text: "Link removed", place: "above", color: COLORS.red, from: brokenAt },
  { node: "vm", text: "203.0.113.45", place: "below", mono: true, color: COLORS.red, from: publicQuery + 1.2, shift: { x: 0, y: 4 }, narrowShift: { x: 0, y: 4 } },
];

export function PrivateDnsPrivatelink() {
  return (
    <NetworkMap
      title="Private DNS decides whether a private endpoint is used"
      description="A virtual machine looks up a storage account name. While the private DNS zone is linked to the network, the answer is a private 10.20 address and traffic stays inside the network. After the link is removed, the machine gets the public address from public DNS and the traffic is refused."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={end + 1.8}
      size={{ wide: [760, 340], narrow: [340, 440] }}
    />
  );
}
