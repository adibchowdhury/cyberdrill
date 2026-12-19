"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Out of band (IDS): a SPAN port or tap copies traffic to a sensor, which raises an alert but cannot stop the packet.
// Inline (IPS): the device sits in the path, so it can drop the packet.
const nodes: MapNode[] = [
  { id: "c1", glyph: "laptop", label: "Client", wide: { x: 70, y: 75 }, narrow: { x: 50, y: 70 } },
  { id: "sw", glyph: "switch", label: "Switch", detail: "SPAN port", wide: { x: 260, y: 75 }, narrow: { x: 150, y: 70 } },
  { id: "s1", glyph: "server", label: "Server", wide: { x: 470, y: 75 }, narrow: { x: 280, y: 70 } },
  { id: "ids", glyph: "host", label: "Suricata sensor", detail: "IDS", wide: { x: 260, y: 160 }, narrow: { x: 150, y: 175 } },
  { id: "siem", glyph: "cloud", label: "SIEM", wide: { x: 630, y: 160 }, narrow: { x: 280, y: 175 } },
  { id: "c2", glyph: "laptop", label: "Client", wide: { x: 70, y: 285 }, narrow: { x: 50, y: 325 } },
  { id: "ips", glyph: "firewall", label: "Inline IPS", detail: "in the path", wide: { x: 260, y: 285 }, narrow: { x: 150, y: 325 } },
  { id: "s2", glyph: "server", label: "Server", wide: { x: 470, y: 285 }, narrow: { x: 280, y: 325 } },
];

const links: MapLink[] = [
  { from: "c1", to: "sw" },
  { from: "sw", to: "s1" },
  { from: "sw", to: "ids", color: "#a78bfa" },
  { from: "ids", to: "siem", kind: "wan", color: "#71717a" },
  { from: "c2", to: "ips" },
  { from: "ips", to: "s2" },
];

const zones: MapZone[] = [
  { label: "Passive: tap or SPAN copy", tone: "lan", wide: { x: 14, y: 14, w: 692, h: 190 }, narrow: { x: 8, y: 8, w: 324, h: 230 } },
  { label: "Active: inline", tone: "lan2", wide: { x: 14, y: 218, w: 692, h: 142 }, narrow: { x: 8, y: 252, w: 324, h: 150 } },
];

const traffic = { color: COLORS.blue, label: "Normal traffic" };
const copy = { color: COLORS.violet, label: "Copy sent to the sensor" };
const alert = { color: COLORS.amber, label: "Alert sent to the SIEM" };
const blocked = { color: COLORS.red, label: "Malicious packet dropped" };

const flows: MapFlow[] = [
  { path: ["c1", "sw", "s1"], at: 0, speed: 170, ...traffic },
  { path: ["sw", "ids"], at: 0.9, speed: 170, ...copy },
  { path: ["ids", "siem"], at: 2.3, speed: 170, ...alert },
  { path: ["c2", "ips", "s2"], at: 6, speed: 170, ...traffic },
  { path: ["c2", "ips"], at: 9, drop: true, speed: 170, ...blocked },
];

const tags: MapTag[] = [
  { node: "s1", text: "Packet still arrives", place: "above", color: COLORS.amber, from: 2, to: 6, narrowShift: { x: 0, y: 0 } },
  { node: "ips", text: "Rule match: drop", place: "above", color: COLORS.red, from: 10, to: 15, narrowShift: { x: 0, y: 0 } },
];

export function IdsTapVsInline() {
  return (
    <NetworkMap
      title="A tap or SPAN port compared with an inline IPS"
      description="Top: a switch forwards a client's traffic to a server and also copies it through a SPAN port to a Suricata sensor, which sends an alert to the SIEM; the packet still reaches the server. Bottom: an inline IPS sits in the path between a client and a server, passes normal traffic and drops a malicious packet so it never arrives."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={16}
      size={{ wide: [720, 374], narrow: [340, 414] }}
    />
  );
}
