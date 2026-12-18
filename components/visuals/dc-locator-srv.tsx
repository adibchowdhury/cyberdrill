"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A client finds a domain controller by asking DNS for the _ldap._tcp.dc._msdcs SRV record, then contacts the one in its own site.
const nodes: MapNode[] = [
  { id: "client", glyph: "laptop", label: "Client", detail: "10.1.0.50", mono: true, wide: { x: 90, y: 110 }, narrow: { x: 70, y: 70 } },
  { id: "dns", glyph: "server", label: "DNS server", detail: "10.1.0.10", mono: true, wide: { x: 300, y: 110 }, narrow: { x: 250, y: 70 } },
  { id: "dca", glyph: "server", label: "DC1", detail: "10.1.0.11", mono: true, wide: { x: 300, y: 280 }, narrow: { x: 70, y: 215 } },
  { id: "dcb", glyph: "server", label: "DC2", detail: "10.2.0.11", mono: true, wide: { x: 590, y: 280 }, narrow: { x: 230, y: 380 } },
];

const links: MapLink[] = [
  { from: "client", to: "dns" },
  { from: "client", to: "dca" },
  { from: "dca", to: "dcb", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "Site HQ", tone: "lan", wide: { x: 14, y: 20, w: 400, h: 300 }, narrow: { x: 8, y: 8, w: 324, h: 290 } },
  { label: "Site Branch", tone: "wan", wide: { x: 470, y: 190, w: 216, h: 130 }, narrow: { x: 8, y: 312, w: 324, h: 140 } },
];

const flows: MapFlow[] = [
  { path: ["client", "dns"], at: 0.5, speed: 220, color: COLORS.amber, label: "Query: where is a DC?" },
  { path: ["dns", "client"], at: 2.4, speed: 220, color: COLORS.green, label: "SRV answer: DC names and ports" },
  { path: ["client", "dca"], at: 6.5, speed: 220, roundTrip: true, color: COLORS.blue, label: "LDAP to the DC in its own site" },
];

const rows = [
  { text: "DC1  port 389  prio 0", from: 3.4 },
  { text: "DC2  port 389  prio 0", from: 3.8 },
];

const tables: MapTable[] = [
  { node: "dns", title: "_ldap._tcp.dc._msdcs", place: "right", width: 190, shift: { x: 10, y: 0 }, only: "wide", rows },
  { node: "dns", title: "_ldap._tcp.dc._msdcs", place: "below", width: 190, narrowShift: { x: 0, y: 0 }, only: "narrow", rows },
];

const tags: MapTag[] = [
  { node: "client", text: "Site: HQ", color: COLORS.cyan, place: "below" },
  { node: "dca", text: "Same site: chosen", color: COLORS.green, place: "left", from: 8, to: 15, only: "wide" },
  { node: "dca", text: "Same site: chosen", color: COLORS.green, place: "below", from: 8, to: 15, only: "narrow" },
];

export function DcLocatorSrv() {
  return (
    <NetworkMap
      title="Finding a domain controller with DNS"
      description="A client in the HQ site asks DNS for the _ldap._tcp.dc._msdcs SRV record. DNS answers with the names and ports of every domain controller, and the client then connects to the domain controller in its own site rather than the one across the WAN in the branch site."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={15}
      size={{ wide: [700, 340], narrow: [340, 470] }}
    />
  );
}
