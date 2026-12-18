"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Linux module 31, lessons 1 and 4: the SSH key exchange with a bastion, then a port forward through it.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "Your laptop", detail: "ssh client", wide: { x: 80, y: 180 }, narrow: { x: 170, y: 60 } },
  { id: "bastion", glyph: "firewall", label: "Bastion", detail: "sshd on port 22", wide: { x: 360, y: 180 }, narrow: { x: 170, y: 215 } },
  { id: "db", glyph: "server", label: "Internal server", detail: "database, port 5432", wide: { x: 640, y: 180 }, narrow: { x: 170, y: 380 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "bastion", kind: "wan", label: "internet" },
  { from: "bastion", to: "db" },
];

const zones: MapZone[] = [
  { label: "Your network", tone: "lan", wide: { x: 14, y: 14, w: 190, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 130 } },
  { label: "Perimeter", tone: "internet", wide: { x: 240, y: 14, w: 240, h: 332 }, narrow: { x: 8, y: 165, w: 324, h: 120 } },
  { label: "Internal network", tone: "lan2", wide: { x: 516, y: 14, w: 210, h: 332 }, narrow: { x: 8, y: 312, w: 324, h: 130 } },
];

const flows: MapFlow[] = [
  { path: ["laptop", "bastion"], roundTrip: true, color: COLORS.blue, label: "Key exchange and login", at: 0, speed: 120, count: 2, gap: 1.6 },
  { path: ["laptop", "bastion", "db"], roundTrip: true, color: COLORS.green, label: "Forwarded port, inside SSH", at: 7, speed: 120, count: 2, gap: 2.4 },
];

const tags: MapTag[] = [
  { node: "bastion", text: "host key checked", place: "above", color: COLORS.amber, from: 1, to: 6 },
  { node: "laptop", text: "-L 5432:db:5432", place: "above", color: COLORS.violet, mono: true, from: 6.5, to: 14 },
  { node: "bastion", text: "encrypted tunnel", place: "above", color: COLORS.green, from: 8, to: 14 },
];

export function SshKeyExchangeTunnel() {
  return (
    <NetworkMap
      title="An SSH connection and a port forward through a bastion"
      description="A laptop and a bastion host exchange keys, the laptop checks the bastion's host key and logs in. Then a port forward carries database traffic from the laptop through the encrypted SSH connection and the bastion to an internal server, and the replies return the same way."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={15}
      size={{ wide: [740, 360], narrow: [340, 460] }}
    />
  );
}
