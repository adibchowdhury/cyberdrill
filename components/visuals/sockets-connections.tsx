"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag } from "@/components/visuals/network-map";

// One server, many conversations: each connection is a unique pair of sockets.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "Laptop", detail: "10.0.10.57", mono: true, wide: { x: 80, y: 70 }, narrow: { x: 60, y: 56 } },
  { id: "pc", glyph: "host", label: "PC", detail: "10.0.10.58", mono: true, wide: { x: 80, y: 290 }, narrow: { x: 280, y: 56 } },
  { id: "switch", glyph: "switch", label: "Switch", wide: { x: 240, y: 180 }, narrow: { x: 170, y: 160 } },
  { id: "server", glyph: "server", label: "Server", detail: "10.0.20.10", mono: true, wide: { x: 420, y: 180 }, narrow: { x: 170, y: 290 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "switch" },
  { from: "pc", to: "switch" },
  { from: "switch", to: "server" },
];

const flows: MapFlow[] = [
  { path: ["laptop", "switch", "server"], color: COLORS.blue, label: "Web (HTTPS) to port 443", at: 0, roundTrip: true },
  { path: ["pc", "switch", "server"], color: COLORS.blue, at: 1.6, roundTrip: true },
  { path: ["laptop", "switch", "server"], color: COLORS.green, label: "Remote shell (SSH) to port 22", at: 4.4, roundTrip: true },
];

const tags: MapTag[] = [
  { node: "laptop", text: "from port 50123", mono: true, color: COLORS.blue, place: "right", from: 0, to: 3.6 },
  { node: "pc", text: "from port 50999", mono: true, color: COLORS.blue, place: "right", from: 1.6, to: 5.2, narrowShift: { x: -100, y: 66 } },
  { node: "laptop", text: "from port 50124", mono: true, color: COLORS.green, place: "right", from: 4.4, to: 8 },
];

const tables: MapTable[] = [
  {
    node: "server",
    title: "Listening",
    place: "right",
    width: 120,
    shift: { x: 0, y: -50 },
    narrowShift: { x: -120, y: 108 },
    rows: [{ text: "TCP 443 HTTPS" }, { text: "TCP 22 SSH" }],
  },
  {
    node: "server",
    title: "Open connections",
    place: "right",
    width: 260,
    shift: { x: 0, y: 50 },
    narrowShift: { x: -100, y: 190 },
    rows: [
      { text: "10.0.10.57:50123 ↔ 10.0.20.10:443", from: 1.6 },
      { text: "10.0.10.58:50999 ↔ 10.0.20.10:443", from: 3.2 },
      { text: "10.0.10.57:50124 ↔ 10.0.20.10:22", from: 6 },
    ],
  },
];

export function SocketsConnections() {
  return (
    <NetworkMap
      title="Ports and sockets"
      description="A server at 10.0.20.10 listens on TCP port 443 for HTTPS and port 22 for SSH. A laptop and a PC both connect to port 443, each from its own temporary port, and the laptop opens a second connection to port 22. The server keeps every connection apart by its pair of sockets: source address and port, destination address and port."
      nodes={nodes}
      links={links}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={8.6}
      size={{ wide: [740, 360], narrow: [340, 560] }}
    />
  );
}
