"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Normal Kerberos: a sign-in gives a TGT, the TGT gets a service ticket, the ticket goes to the server.
// Then one account asks the KDC for many service tickets in a row with RC4 encryption; each request is logged as event 4769 and reaches the SIEM.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "Client", detail: "10.0.10.21", mono: true, wide: { x: 80, y: 200 }, narrow: { x: 60, y: 90 } },
  { id: "dc", glyph: "server", label: "Domain controller", detail: "KDC", wide: { x: 300, y: 80 }, narrow: { x: 270, y: 90 } },
  { id: "app", glyph: "server", label: "SQL server", detail: "10.0.10.30", mono: true, wide: { x: 300, y: 290 }, narrow: { x: 130, y: 230 } },
  { id: "siem", glyph: "cloud", label: "SIEM", wide: { x: 590, y: 90 }, narrow: { x: 170, y: 370 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "dc" },
  { from: "laptop", to: "app" },
  { from: "dc", to: "siem", kind: "wan", color: "#71717a" },
];

const zones: MapZone[] = [
  { label: "Domain network", tone: "lan", wide: { x: 14, y: 14, w: 430, h: 346 }, narrow: { x: 8, y: 8, w: 324, h: 306 } },
  { label: "Monitoring", tone: "internet", wide: { x: 490, y: 14, w: 196, h: 346 }, narrow: { x: 8, y: 330, w: 324, h: 100 } },
];

const signin = { color: COLORS.blue, label: "Sign-in: ticket granting ticket" };
const service = { color: COLORS.green, label: "Service ticket, used normally" };
const roast = { color: COLORS.red, label: "Many service ticket requests (RC4)" };
const event = { color: COLORS.violet, label: "Event 4769 sent to the SIEM" };

const flows: MapFlow[] = [
  { path: ["laptop", "dc"], roundTrip: true, at: 0, speed: 170, ...signin },
  { path: ["laptop", "dc"], roundTrip: true, at: 2.8, speed: 170, ...service },
  { path: ["laptop", "app"], roundTrip: true, at: 5.2, speed: 170, ...service },
  { path: ["laptop", "dc"], roundTrip: true, at: 8, speed: 170, count: 3, gap: 1.1, ...roast },
  { path: ["dc", "siem"], at: 9.4, speed: 170, count: 3, gap: 1.1, ...event },
];

const tags: MapTag[] = [
  { node: "laptop", text: "Same account, 3 SPNs", color: COLORS.red, place: "below", from: 8.5, to: 15, shift: { x: 0, y: 0 }, narrowShift: { x: 45, y: 0 } },
];

const tables: MapTable[] = [
  {
    node: "siem",
    title: "Security log",
    place: "below",
    width: 170,
    only: "wide",
    rows: [
      { text: "4768 TGT issued", from: 1 },
      { text: "4769 SQL ticket, AES", from: 3.6 },
      { text: "4769 x3, RC4 (0x17)", from: 10 },
    ],
  },
];

export function Kerberoasting4769() {
  return (
    <NetworkMap
      title="Kerberos tickets and the 4769 events"
      description="A client signs in to the domain controller and receives a ticket granting ticket, then asks for a service ticket and presents it to a SQL server, which is normal Kerberos. Later the same account requests several service tickets in a row using RC4 encryption, which is how Kerberoasting looks on the network. Each request is logged on the domain controller as event 4769 and sent to the SIEM, where the burst of RC4 tickets stands out."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={15}
      size={{ wide: [700, 374], narrow: [340, 440] }}
    />
  );
}
