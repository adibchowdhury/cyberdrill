"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag } from "@/components/visuals/network-map";

// The router advertises the prefix; each host builds its own address from it.
const HOSTS = [
  { id: "h1", glyph: "laptop" as const, label: "Laptop", id64: "::a4f1:3c02:9e7b:51d0", wide: { x: 440, y: 60 }, narrow: { x: 60, y: 330 } },
  { id: "h2", glyph: "host" as const, label: "PC", id64: "::6b3e:d210:47c9:0a18", wide: { x: 480, y: 180 }, narrow: { x: 170, y: 330 } },
  { id: "h3", glyph: "phone" as const, label: "Phone", id64: "::e29c:71f5:b804:3d6a", wide: { x: 440, y: 300 }, narrow: { x: 280, y: 330 } },
];

const nodes: MapNode[] = [
  { id: "router", glyph: "router", label: "Router", detail: "fe80::1", mono: true, wide: { x: 80, y: 180 }, narrow: { x: 170, y: 56 } },
  { id: "switch", glyph: "switch", label: "Switch", wide: { x: 270, y: 180 }, narrow: { x: 170, y: 196 } },
  ...HOSTS.map(({ id, glyph, label, wide, narrow }) => ({ id, glyph, label, wide, narrow })),
];

const links: MapLink[] = [{ from: "router", to: "switch" }, ...HOSTS.map((h) => ({ from: "switch", to: h.id }))];

const ra = { color: COLORS.amber, label: "Router Advertisement to ff02::1, all nodes" };
const traffic = { color: COLORS.blue, label: "Traffic using the new address" };

const flows: MapFlow[] = [
  { path: ["router", "switch"], at: 0, quiet: true, ...ra },
  ...HOSTS.map((h) => ({ path: ["switch", h.id], at: 1.54, ...ra })),
  { path: ["h1", "switch", "router"], at: 6, ...traffic },
  { path: ["h3", "switch", "router"], at: 7.2, ...traffic },
];

const tags: MapTag[] = [
  { node: "router", text: "prefix 2001:db8:10::/64", mono: true, color: COLORS.amber, place: "above", from: 0, to: 4 },
  ...HOSTS.map((h, i) => ({
    node: h.id,
    text: `2001:db8:10${h.id64}`,
    mono: true,
    color: COLORS.green,
    place: "right" as const,
    from: 3.4 + i * 0.3,
    only: "wide" as const,
  })),
];

const tables: MapTable[] = [
  {
    node: "switch",
    title: "Addresses built",
    place: "below",
    width: 250,
    narrowShift: { x: 0, y: 150 },
    only: "narrow",
    rows: HOSTS.map((h, i) => ({ text: `2001:db8:10${h.id64}`, from: 3.4 + i * 0.3 })),
  },
];

export function SlaacSequence() {
  return (
    <NetworkMap
      title="SLAAC: hosts build their own addresses"
      description="The router multicasts a Router Advertisement to all nodes on the link, announcing the prefix 2001:db8:10::/64 and itself as the default gateway. Each host combines that prefix with its own random 64-bit interface identifier to make a unique global address, with no DHCP server, and then starts sending traffic."
      nodes={nodes}
      links={links}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={10}
      size={{ wide: [760, 360], narrow: [340, 500] }}
    />
  );
}
