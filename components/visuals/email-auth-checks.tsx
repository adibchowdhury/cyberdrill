"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A receiving gateway checks SPF, DKIM and DMARC records published in DNS.
// A genuine message passes and is delivered; a spoofed one from an unauthorised server fails and is quarantined.
const nodes: MapNode[] = [
  { id: "send", glyph: "server", label: "Sending server", detail: "198.51.100.25", mono: true, wide: { x: 80, y: 90 }, narrow: { x: 70, y: 70 } },
  { id: "spoof", glyph: "laptop", label: "Spoofer", detail: "203.0.113.99", mono: true, wide: { x: 80, y: 280 }, narrow: { x: 70, y: 400 } },
  { id: "gw", glyph: "firewall", label: "Mail gateway", detail: "mx.example.com", wide: { x: 340, y: 190 }, narrow: { x: 170, y: 235 } },
  { id: "dns", glyph: "cloud", label: "DNS", detail: "example.net", wide: { x: 340, y: 60 }, narrow: { x: 270, y: 70 } },
  { id: "inbox", glyph: "laptop", label: "Inbox", wide: { x: 610, y: 190 }, narrow: { x: 270, y: 405 } },
];

const links: MapLink[] = [
  { from: "send", to: "gw" },
  { from: "spoof", to: "gw" },
  { from: "gw", to: "dns", kind: "wan", color: "#71717a" },
  { from: "gw", to: "inbox" },
];

const zones: MapZone[] = [
  { label: "Sending side", tone: "lan", wide: { x: 14, y: 14, w: 170, h: 346 }, narrow: { x: 8, y: 8, w: 108, h: 470 } },
  { label: "Receiving side", tone: "lan2", wide: { x: 230, y: 130, w: 466, h: 230 }, narrow: { x: 124, y: 150, w: 208, h: 328 } },
  { label: "Public DNS", tone: "internet", wide: { x: 230, y: 14, w: 466, h: 104 }, narrow: { x: 124, y: 8, w: 208, h: 132 } },
];

const mail = { color: COLORS.blue, label: "Message from the real server" };
const forged = { color: COLORS.orange, label: "Spoofed message" };
const lookup = { color: COLORS.violet, label: "SPF, DKIM and DMARC lookups" };
const verdict = { color: COLORS.green, label: "Delivered after all checks pass" };
const refused = { color: COLORS.red, label: "Quarantined: DMARC fail" };

const flows: MapFlow[] = [
  { path: ["send", "gw"], at: 0, speed: 170, ...mail },
  { path: ["gw", "dns"], at: 1.8, roundTrip: true, speed: 170, count: 3, gap: 0.9, ...lookup },
  { path: ["gw", "inbox"], at: 6, speed: 170, ...verdict },
  { path: ["spoof", "gw"], at: 8.5, speed: 170, ...forged },
  { path: ["gw", "dns"], at: 10.3, roundTrip: true, speed: 170, quiet: true, ...lookup },
  { path: ["gw", "inbox"], at: 12, drop: true, speed: 170, ...refused },
];

const tags: MapTag[] = [
  { node: "gw", text: "SPF pass, DKIM pass, DMARC pass", place: "above", color: COLORS.green, from: 4.8, to: 8, shift: { x: 0, y: 0 }, narrowShift: { x: 0, y: 0 } },
  { node: "gw", text: "SPF fail, DMARC fail", place: "above", color: COLORS.red, from: 11.5, to: 16, shift: { x: 0, y: 0 }, narrowShift: { x: 0, y: 0 } },
];

const tables: MapTable[] = [
  {
    node: "dns",
    title: "TXT records",
    place: "right",
    width: 190,
    only: "wide",
    rows: [
      { text: "SPF: allowed servers", from: 2 },
      { text: "DKIM: public key", from: 2.9 },
      { text: "DMARC: policy", from: 3.8 },
    ],
  },
];

export function EmailAuthChecks() {
  return (
    <NetworkMap
      title="SPF, DKIM and DMARC checks at the mail gateway"
      description="A sending server delivers a message to a receiving mail gateway, which looks up the sender's SPF, DKIM and DMARC records in DNS. All three checks pass and the message is delivered to the inbox. Then a spoofer on an unauthorised address sends a forged message with the same domain; the gateway repeats the lookups, the checks fail and the message is quarantined instead of delivered."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      tables={tables}
      loop={16}
      size={{ wide: [710, 374], narrow: [340, 486] }}
    />
  );
}
