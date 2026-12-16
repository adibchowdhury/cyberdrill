"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Devices send logs, alerts and flow records to monitoring servers; an NTP server keeps every clock the same.
const nodes: MapNode[] = [
  { id: "router", glyph: "router", label: "Router", detail: "10.0.99.11", mono: true, wide: { x: 90, y: 70 }, narrow: { x: 60, y: 60 } },
  { id: "fw", glyph: "firewall", label: "Firewall", detail: "10.0.99.12", mono: true, wide: { x: 90, y: 270 }, narrow: { x: 280, y: 60 } },
  { id: "mgmt", glyph: "switch", label: "Management switch", wide: { x: 330, y: 170 }, narrow: { x: 170, y: 180 } },
  { id: "ntp", glyph: "server", label: "NTP server", detail: "10.0.99.10", mono: true, wide: { x: 580, y: 70 }, narrow: { x: 60, y: 310 } },
  { id: "nms", glyph: "server", label: "Monitoring server", detail: "10.0.99.20", mono: true, wide: { x: 580, y: 270 }, narrow: { x: 280, y: 310 } },
];

const links: MapLink[] = [
  { from: "router", to: "mgmt" },
  { from: "fw", to: "mgmt" },
  { from: "mgmt", to: "ntp" },
  { from: "mgmt", to: "nms" },
];

const zones: MapZone[] = [
  { label: "Management network 10.0.99.0/24", tone: "closet", wide: { x: 14, y: 30, w: 672, h: 300 }, narrow: { x: 8, y: 8, w: 324, h: 410 } },
];

const flows: MapFlow[] = [
  { path: ["ntp", "mgmt", "router"], at: 0, speed: 160, text: "T", color: COLORS.green, label: "NTP: the correct time" },
  { path: ["ntp", "mgmt", "fw"], at: 0.4, speed: 160, text: "T", color: COLORS.green, quiet: true },
  { path: ["router", "mgmt", "nms"], at: 3.5, speed: 160, text: "L", color: COLORS.amber, label: "Syslog: event messages" },
  { path: ["fw", "mgmt", "nms"], at: 6.5, speed: 160, text: "!", color: COLORS.red, label: "SNMP trap: an alert" },
  { path: ["nms", "mgmt", "router"], roundTrip: true, at: 9, speed: 160, text: "?", color: COLORS.violet, label: "SNMP poll and reply" },
  { path: ["router", "mgmt", "nms"], at: 12, speed: 160, text: "F", color: COLORS.cyan, count: 3, gap: 0.3, label: "NetFlow: who talked to whom" },
];

const tags: MapTag[] = [
  { node: "ntp", text: "Same time everywhere", color: COLORS.green, from: 1.6, to: 3.4, place: "below" },
  { node: "nms", text: "Log: Gi0/1 down", color: COLORS.amber, mono: true, from: 5.2, to: 7, place: "above" },
  { node: "nms", text: "Alert raised", color: COLORS.red, from: 8, to: 9.5, place: "above" },
  { node: "nms", text: "Flows stored", color: COLORS.cyan, from: 14, to: 16.4, place: "above" },
];

export function ManagementNetwork() {
  return (
    <NetworkMap
      title="A management network"
      description="Devices on a separate management network use different kinds of traffic. An NTP server sends the correct time to the router and firewall. The router sends syslog messages and the firewall sends an SNMP trap to the monitoring server. The monitoring server polls the router with SNMP and gets a reply, and the router sends NetFlow records about who talked to whom."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={17}
      size={{ wide: [700, 350], narrow: [340, 440] }}
    />
  );
}
