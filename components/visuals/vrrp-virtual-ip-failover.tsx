"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Linux module 75, lesson 4: VRRP advertisements keep the virtual IP on the master; when they stop, the backup takes it.
const nodes: MapNode[] = [
  { id: "client", glyph: "laptop", label: "Client", detail: "192.0.2.50", mono: true, wide: { x: 80, y: 180 }, narrow: { x: 170, y: 55 } },
  { id: "sw", glyph: "switch", label: "Switch", wide: { x: 280, y: 180 }, narrow: { x: 170, y: 175 } },
  { id: "master", glyph: "server", label: "web1", detail: "keepalived MASTER", wide: { x: 560, y: 90 }, narrow: { x: 80, y: 330 } },
  { id: "backup", glyph: "server", label: "web2", detail: "keepalived BACKUP", wide: { x: 560, y: 275 }, narrow: { x: 260, y: 330 } },
];

const links: MapLink[] = [
  { from: "client", to: "sw" },
  { from: "sw", to: "master" },
  { from: "sw", to: "backup" },
  { from: "master", to: "backup", label: "VRRP" },
];

const zones: MapZone[] = [
  { label: "Clients", tone: "lan", wide: { x: 14, y: 14, w: 300, h: 346 }, narrow: { x: 8, y: 8, w: 324, h: 240 } },
  { label: "Server pair, one virtual IP", tone: "lan2", wide: { x: 360, y: 14, w: 366, h: 346 }, narrow: { x: 8, y: 270, w: 324, h: 190 } },
];

const advert = { color: COLORS.violet, label: "VRRP advertisement" };
const traffic = { color: COLORS.green, label: "Request to 192.0.2.100" };

const flows: MapFlow[] = [
  { path: ["master", "backup"], at: 0.5, count: 3, gap: 1.2, speed: 110, quiet: true, ...advert },
  { path: ["client", "sw", "master"], roundTrip: true, at: 1, speed: 130, ...traffic },
  { path: ["client", "sw", "backup"], roundTrip: true, at: 10.5, speed: 130, ...traffic },
];

const tags: MapTag[] = [
  { node: "master", text: "VIP 192.0.2.100", mono: true, place: "above", color: COLORS.green, from: 0, to: 7 },
  { node: "master", text: "power lost", place: "below", color: COLORS.red, from: 5, to: 15 },
  { node: "backup", text: "no adverts, 3 s", place: "above", color: COLORS.amber, from: 6.5, to: 9, shift: { x: 0, y: -4 }, narrowShift: { x: 0, y: -4 } },
  { node: "backup", text: "VIP 192.0.2.100", mono: true, place: "above", color: COLORS.green, from: 9, to: 15, shift: { x: 0, y: -4 }, narrowShift: { x: 0, y: -4 } },
];

export function VrrpVirtualIpFailover() {
  return (
    <NetworkMap
      title="A virtual IP moves when advertisements stop"
      description="Two servers share one virtual IP address. The master sends VRRP advertisements to the backup and answers client requests. When the master loses power the advertisements stop, the backup notices the silence and takes over the virtual IP, and the client's next request is answered by the backup."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={15}
      size={{ wide: [740, 372], narrow: [340, 470] }}
    />
  );
}
