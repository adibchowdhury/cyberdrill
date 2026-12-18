"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A Linux program asks for a name. nsswitch checks /etc/hosts first and finds
// nothing, then the query goes to systemd-resolved, a recursive resolver and
// the authoritative server, and the answer comes back the same way.
const nodes: MapNode[] = [
  { id: "app", glyph: "host", label: "Application", detail: "getaddrinfo()", mono: true, wide: { x: 60, y: 130 }, narrow: { x: 60, y: 70 } },
  { id: "ns", glyph: "controller", label: "nsswitch", detail: "hosts: files dns", mono: true, wide: { x: 180, y: 130 }, narrow: { x: 170, y: 70 } },
  { id: "hosts", glyph: "patchpanel", label: "/etc/hosts", mono: true, wide: { x: 180, y: 290 }, narrow: { x: 170, y: 190 } },
  { id: "res", glyph: "balancer", label: "systemd-resolved", wide: { x: 310, y: 130 }, narrow: { x: 280, y: 70 } },
  { id: "rec", glyph: "server", label: "Recursive resolver", detail: "192.0.2.53", mono: true, wide: { x: 490, y: 130 }, narrow: { x: 90, y: 310 } },
  { id: "auth", glyph: "server", label: "Authoritative", detail: "example.com", wide: { x: 640, y: 130 }, narrow: { x: 250, y: 310 } },
];

const links: MapLink[] = [
  { from: "app", to: "ns" },
  { from: "ns", to: "hosts" },
  { from: "ns", to: "res" },
  { from: "res", to: "rec", kind: "wan" },
  { from: "rec", to: "auth", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "Linux host", tone: "lan", wide: { x: 14, y: 14, w: 350, h: 344 }, narrow: { x: 8, y: 8, w: 324, h: 250 } },
  { label: "DNS servers", tone: "internet", wide: { x: 400, y: 14, w: 306, h: 344 }, narrow: { x: 8, y: 270, w: 324, h: 120 } },
];

const flows: MapFlow[] = [
  { path: ["app", "ns", "hosts"], at: 0.3, drop: true, color: COLORS.amber, label: "Local file checked first", speed: 150 },
  { path: ["app", "ns", "res", "rec", "auth"], at: 3.6, roundTrip: true, color: COLORS.cyan, label: "DNS query and answer", speed: 190 },
];

const tags: MapTag[] = [
  { node: "hosts", text: "No entry", place: "right", color: COLORS.amber, from: 2.4, to: 3.4 },
  { node: "rec", text: "Cached for TTL", place: "above", color: COLORS.green, from: 7.4, narrowShift: { x: 0, y: 0 } },
  { node: "app", text: "Address", place: "above", color: COLORS.green, from: 9.4, narrowShift: { x: 0, y: 0 } },
];

export function DnsLookupChain() {
  return (
    <NetworkMap
      title="From a name to an address on Linux"
      description="A program calls getaddrinfo, which follows nsswitch. The /etc/hosts file is checked first and has no entry. The query then goes to systemd-resolved, on to a recursive resolver and to the authoritative server for the domain, and the answer returns along the same path to the program, with the resolver caching it for the record's TTL."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={11.5}
      size={{ wide: [720, 372], narrow: [340, 396] }}
    />
  );
}
