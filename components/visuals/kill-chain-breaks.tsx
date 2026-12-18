"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// An intrusion needs every stage to succeed; a defender who breaks one stage stops the rest.
const nodes: MapNode[] = [
  { id: "attacker", glyph: "cloud", label: "Attacker", detail: "203.0.113.50", mono: true, wide: { x: 80, y: 90 }, narrow: { x: 62, y: 52 } },
  { id: "c2", glyph: "cloud", label: "C2 server", detail: "198.51.100.7", mono: true, wide: { x: 80, y: 280 }, narrow: { x: 278, y: 52 } },
  { id: "mail", glyph: "server", label: "Mail filter", wide: { x: 280, y: 90 }, narrow: { x: 62, y: 196 } },
  { id: "laptop", glyph: "laptop", label: "Staff laptop", wide: { x: 450, y: 185 }, narrow: { x: 170, y: 306 } },
  { id: "egress", glyph: "firewall", label: "Egress filter", wide: { x: 280, y: 280 }, narrow: { x: 278, y: 196 } },
  { id: "files", glyph: "server", label: "File server", wide: { x: 610, y: 185 }, narrow: { x: 170, y: 440 } },
];

const links: MapLink[] = [
  { from: "attacker", to: "mail", kind: "wan" },
  { from: "mail", to: "laptop" },
  { from: "laptop", to: "egress" },
  { from: "egress", to: "c2", kind: "wan" },
  { from: "laptop", to: "files" },
];

const zones: MapZone[] = [
  { label: "Internet", tone: "internet", wide: { x: 14, y: 20, w: 134, h: 322 }, narrow: { x: 8, y: 8, w: 324, h: 112 } },
  { label: "Office network", tone: "lan", wide: { x: 168, y: 20, w: 520, h: 322 }, narrow: { x: 8, y: 134, w: 324, h: 396 } },
];

const delivery = { color: COLORS.amber, label: "Phishing email (delivery)" };
const beacon = { color: COLORS.orange, label: "Call-home traffic (C2)" };
const stopped = { color: COLORS.red, label: "Stopped at this stage" };

const flows: MapFlow[] = [
  { path: ["attacker", "mail"], at: 0, drop: true, speed: 150, ...stopped },
  { path: ["attacker", "mail", "laptop"], at: 4.5, speed: 150, ...delivery },
  { path: ["laptop", "egress", "c2"], at: 8, drop: true, speed: 150, ...beacon },
];

const tags: MapTag[] = [
  { node: "mail", text: "Known lure blocked", color: COLORS.red, place: "above", from: 1.2, to: 4, narrowShift: { x: 20, y: 0 } },
  { node: "mail", text: "New lure gets through", color: COLORS.amber, place: "above", from: 5.2, to: 8, narrowShift: { x: 20, y: 0 } },
  { node: "egress", text: "Call home blocked", color: COLORS.red, place: "below", from: 10.6, to: 14, narrowShift: { x: 0, y: 0 } },
  { node: "files", text: "Data never reached", color: COLORS.green, place: "above", from: 12, to: 14, narrowShift: { x: 0, y: 0 } },
];

export function KillChainBreaks() {
  return (
    <NetworkMap
      title="The kill chain: break any stage and the attack fails"
      description="An attacker sends phishing email toward a staff laptop. The first email is a known lure and the mail filter blocks it at the delivery stage. A new lure gets through to the laptop, but when it tries to call home to the attacker's command and control server, the egress filter blocks the traffic. The attack never reaches the file server."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={14.5}
      size={{ wide: [700, 360], narrow: [340, 540] }}
    />
  );
}
