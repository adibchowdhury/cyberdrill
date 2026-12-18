"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows module 29, lesson 2: a client asks DNS for the domain controller SRV record, gets an answer, then contacts the nearest DC by site.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "Laptop", detail: "HQ site", wide: { x: 80, y: 175 }, narrow: { x: 62, y: 70 } },
  { id: "switch", glyph: "switch", label: "Switch", wide: { x: 215, y: 175 }, narrow: { x: 170, y: 170 } },
  { id: "dns", glyph: "server", label: "DNS server", detail: "10.0.10.3", mono: true, wide: { x: 385, y: 85 }, narrow: { x: 70, y: 280 } },
  { id: "dc1", glyph: "server", label: "HQ-DC01", detail: "HQ site, 10.0.10.2", mono: true, wide: { x: 385, y: 265 }, narrow: { x: 270, y: 280 } },
  { id: "dc2", glyph: "server", label: "BR-DC01", detail: "Branch, 10.1.10.2", mono: true, wide: { x: 610, y: 175 }, narrow: { x: 170, y: 410 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "switch" },
  { from: "switch", to: "dns" },
  { from: "switch", to: "dc1" },
  { from: "switch", to: "dc2", kind: "wan", label: "WAN" },
];

const zones: MapZone[] = [
  { label: "HQ site", tone: "lan", wide: { x: 14, y: 30, w: 500, h: 300 }, narrow: { x: 8, y: 8, w: 324, h: 345 } },
  { label: "Branch site", tone: "wan", wide: { x: 540, y: 30, w: 146, h: 300 }, narrow: { x: 8, y: 365, w: 324, h: 105 } },
];

const flows: MapFlow[] = [
  { path: ["laptop", "switch", "dns"], at: 0, speed: 190, text: "1", color: COLORS.amber, label: "SRV query: where is a domain controller?" },
  { path: ["dns", "switch", "laptop"], at: 3, speed: 190, text: "2", color: COLORS.green, label: "Answer: server names and port 389" },
  { path: ["laptop", "switch", "dc1"], at: 7, speed: 190, text: "3", roundTrip: true, color: COLORS.blue, label: "LDAP and Kerberos to the nearest DC" },
];

const tags: MapTag[] = [
  { node: "dns", text: "Finds the SRV records", color: COLORS.amber, from: 1.6, to: 3.2, place: "above", narrowShift: { x: 0, y: 0 } },
  { node: "dc1", text: "Same site: chosen", color: COLORS.blue, from: 9, to: 15, place: "below", narrowShift: { x: 0, y: 0 } },
  { node: "dc2", text: "Other site: not used", color: "#a1a1aa", from: 9, to: 15, place: "below", narrowShift: { x: 0, y: 0 } },
];

const answerRows = [
  { text: "HQ-DC01, port 389, same site", from: 4.4 },
  { text: "BR-DC01, port 389, other site", from: 4.8 },
];

const tables: MapTable[] = [
  { node: "laptop", title: "Answer (SRV records)", place: "below", width: 200, shift: { x: 40, y: 0 }, only: "wide", rows: answerRows },
  { node: "laptop", title: "Answer (SRV records)", place: "right", width: 200, shift: { x: 0, y: 0 }, only: "narrow", rows: answerRows },
];

export function DcLocatorSrv() {
  return (
    <NetworkMap
      title="How a client finds a domain controller"
      description="A laptop in the HQ site asks its DNS server for the SRV record that lists domain controllers. DNS answers with the names and port 389 of the HQ and branch domain controllers. The laptop picks the domain controller in its own site and sends its LDAP and Kerberos traffic there, not across the WAN."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={15.5}
      size={{ wide: [700, 360], narrow: [340, 490] }}
    />
  );
}
