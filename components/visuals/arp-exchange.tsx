"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag } from "@/components/visuals/network-map";

// "Who has 10.0.10.20?" goes to everyone; only the owner answers; the laptop remembers it.
const nodes: MapNode[] = [
  { id: "host", glyph: "laptop", label: "Laptop", detail: "10.0.10.57", mono: true, wide: { x: 120, y: 90 }, narrow: { x: 62, y: 64 } },
  { id: "switch", glyph: "switch", label: "Switch", wide: { x: 340, y: 170 }, narrow: { x: 170, y: 206 } },
  { id: "server", glyph: "server", label: "File server", detail: "10.0.10.20", mono: true, wide: { x: 570, y: 62 }, narrow: { x: 55, y: 336 } },
  { id: "printer", glyph: "printer", label: "Printer", detail: "10.0.10.30", mono: true, wide: { x: 610, y: 170 }, narrow: { x: 170, y: 336 } },
  { id: "pc", glyph: "host", label: "PC", detail: "10.0.10.40", mono: true, wide: { x: 570, y: 278 }, narrow: { x: 285, y: 336 } },
];

const links: MapLink[] = ["host", "server", "printer", "pc"].map((id) => ({ from: id, to: "switch" }));

const ask = { color: COLORS.amber, label: "ARP request, broadcast to everyone" };
const answer = { color: COLORS.green, label: "ARP reply, straight back" };
const data = { color: COLORS.blue, label: "Data, now sent to the server's MAC" };

const flows: MapFlow[] = [
  { path: ["host", "switch"], at: 0, quiet: true, ...ask },
  { path: ["switch", "server"], at: 1.8, ...ask },
  { path: ["switch", "printer"], at: 1.8, ...ask },
  { path: ["switch", "pc"], at: 1.8, ...ask },
  { path: ["server", "switch", "host"], at: 4, ...answer },
  { path: ["host", "switch", "server"], at: 8, ...data },
];

const tables: MapTable[] = [
  {
    node: "host",
    title: "ARP cache",
    place: "below",
    width: 224,
    shift: { x: 16, y: 10 },
    narrowShift: { x: 152, y: -96 },
    rows: [{ text: "10.0.10.20 → 00-15-5d-0a-14-2c", from: 7.6 }],
  },
];

const tags: MapTag[] = [
  { node: "host", text: "Who has 10.0.10.20?", color: COLORS.amber, from: 0, to: 3.8 },
  { node: "server", text: "That's me", color: COLORS.green, from: 3.4, to: 5.4, place: "above" },
];

export function ArpExchange() {
  return (
    <NetworkMap
      title="ARP: who has this address?"
      description="A laptop needs the MAC address for 10.0.10.20. Its ARP request is broadcast to every device on the switch. Only the file server, which owns that address, replies. The laptop stores the answer in its ARP cache and sends its data straight to the server."
      nodes={nodes}
      links={links}
      flows={flows}
      tables={tables}
      tags={tags}
      loop={12.6}
      size={{ wide: [700, 340], narrow: [340, 400] }}
    />
  );
}
