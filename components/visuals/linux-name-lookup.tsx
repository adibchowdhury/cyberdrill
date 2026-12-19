"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// One name lookup on a Linux host: the library checks nsswitch order, finds nothing in /etc/hosts,
// asks the local stub resolver, which asks a recursive resolver and then the authoritative server.
const nodes: MapNode[] = [
  { id: "app", glyph: "laptop", label: "Application", detail: "getaddrinfo()", mono: true, wide: { x: 70, y: 100 }, narrow: { x: 80, y: 66 } },
  { id: "nss", glyph: "controller", label: "nsswitch.conf", detail: "hosts: files dns", mono: true, wide: { x: 230, y: 100 }, narrow: { x: 250, y: 66 } },
  { id: "hosts", glyph: "host", label: "/etc/hosts", mono: true, wide: { x: 230, y: 270 }, narrow: { x: 250, y: 200 } },
  { id: "resolved", glyph: "server", label: "systemd-resolved", detail: "127.0.0.53", mono: true, wide: { x: 390, y: 190 }, narrow: { x: 90, y: 200 } },
  { id: "rec", glyph: "server", label: "Recursive resolver", detail: "192.0.2.53", mono: true, wide: { x: 590, y: 100 }, narrow: { x: 90, y: 350 } },
  { id: "auth", glyph: "server", label: "Authoritative", detail: "example.com", wide: { x: 590, y: 280 }, narrow: { x: 250, y: 350 } },
];

const links: MapLink[] = [
  { from: "app", to: "nss" },
  { from: "nss", to: "hosts" },
  { from: "nss", to: "resolved" },
  { from: "resolved", to: "rec", kind: "wan" },
  { from: "rec", to: "auth", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "Linux host", tone: "lan", wide: { x: 14, y: 14, w: 450, h: 344 }, narrow: { x: 8, y: 8, w: 324, h: 262 } },
  { label: "Network and internet", tone: "internet", wide: { x: 490, y: 14, w: 226, h: 344 }, narrow: { x: 8, y: 292, w: 324, h: 130 } },
];

const ask = { color: COLORS.amber, label: "Question: db01.example.com?", speed: 190 };
const miss = { color: COLORS.red, label: "No match in /etc/hosts", speed: 190 };
const answer = { color: COLORS.green, label: "Answer: 203.0.113.20", speed: 190 };

const flows: MapFlow[] = [
  { path: ["app", "nss"], at: 0.2, ...ask },
  { path: ["nss", "hosts"], at: 2, drop: true, ...miss },
  { path: ["nss", "resolved", "rec", "auth"], at: 4.4, ...ask },
  { path: ["auth", "rec", "resolved", "nss", "app"], at: 8.4, ...answer },
];

const tags: MapTag[] = [
  { node: "nss", text: "1. files", place: "above", color: COLORS.amber, from: 1, to: 3.6, shift: { x: 0, y: 0 } },
  { node: "nss", text: "2. dns", place: "above", color: COLORS.amber, from: 3.8, to: 12, shift: { x: 0, y: 0 } },
  { node: "resolved", text: "cache miss", place: "below", color: COLORS.violet, from: 4.8, to: 8, shift: { x: 0, y: 0 } },
  { node: "app", text: "203.0.113.20", place: "below", color: COLORS.green, mono: true, from: 11.4, to: 14, shift: { x: 0, y: 0 } },
];

export function LinuxNameLookup() {
  return (
    <NetworkMap
      title="One lookup, from the application to DNS and back"
      description="An application asks the C library to resolve db01.example.com. The nsswitch.conf order checks local files first, and /etc/hosts has no match. The query goes to the local systemd-resolved stub at 127.0.0.53, which asks a recursive resolver, which asks the authoritative server for example.com. The answer 203.0.113.20 returns along the same path to the application."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={14}
      size={{ wide: [730, 372], narrow: [340, 436] }}
    />
  );
}
