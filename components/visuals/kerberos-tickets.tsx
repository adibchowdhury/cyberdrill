"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Kerberos: the laptop proves who it is to the KDC and gets a TGT, trades the TGT for a service ticket, then shows that ticket to the file server.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "Laptop", detail: "user logs on", wide: { x: 90, y: 170 }, narrow: { x: 62, y: 70 } },
  { id: "switch", glyph: "switch", label: "Switch", wide: { x: 310, y: 170 }, narrow: { x: 170, y: 200 } },
  { id: "kdc", glyph: "server", label: "Domain controller", detail: "KDC, 10.0.10.2", mono: true, wide: { x: 560, y: 85 }, narrow: { x: 60, y: 330 } },
  { id: "fs", glyph: "server", label: "File server", detail: "cifs/HQ-FS01", mono: true, wide: { x: 560, y: 255 }, narrow: { x: 280, y: 330 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "switch" },
  { from: "switch", to: "kdc" },
  { from: "switch", to: "fs" },
];

const zones: MapZone[] = [
  { label: "corp.example.com domain", tone: "lan", wide: { x: 14, y: 30, w: 672, h: 285 }, narrow: { x: 8, y: 8, w: 324, h: 430 } },
];

const flows: MapFlow[] = [
  { path: ["laptop", "switch", "kdc"], at: 0, speed: 190, text: "1", color: COLORS.amber, label: "AS-REQ: prove who I am" },
  { path: ["kdc", "switch", "laptop"], at: 2.6, speed: 190, text: "2", color: COLORS.green, label: "AS-REP: here is your TGT" },
  { path: ["laptop", "switch", "kdc"], at: 5.4, speed: 190, text: "3", color: COLORS.blue, label: "TGS-REQ: TGT plus the service name" },
  { path: ["kdc", "switch", "laptop"], at: 8, speed: 190, text: "4", color: COLORS.violet, label: "TGS-REP: service ticket" },
  { path: ["laptop", "switch", "fs"], at: 10.6, speed: 190, text: "5", color: COLORS.cyan, label: "AP-REQ: show ticket to the server" },
];

const tags: MapTag[] = [
  { node: "kdc", text: "Checks the password proof", color: COLORS.amber, from: 1.4, to: 3, place: "above" },
  { node: "kdc", text: "Looks up the SPN", color: COLORS.blue, from: 6.8, to: 8.4, place: "above" },
  { node: "fs", text: "Ticket accepted", color: COLORS.cyan, from: 12.4, to: 14.4, place: "below" },
];

const tables: MapTable[] = [
  {
    node: "laptop",
    title: "Ticket cache (klist)",
    place: "below",
    width: 200,
    narrowShift: { x: 40, y: 0 },
    rows: [
      { text: "TGT for the domain", from: 4.8 },
      { text: "cifs/HQ-FS01 service ticket", from: 10.2 },
    ],
  },
];

export function KerberosTickets() {
  return (
    <NetworkMap
      title="Kerberos: from logon to file share"
      description="A laptop sends an authentication request to the domain controller, which runs the Key Distribution Center, and gets a Ticket Granting Ticket back. The laptop then presents that ticket and asks for a service ticket for the file server. The domain controller replies, and the laptop shows the service ticket to the file server. The password never goes to the file server."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={14.8}
      size={{ wide: [700, 340], narrow: [340, 460] }}
    />
  );
}
