"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Linux module 30, lesson 1: a name lookup goes through nsswitch, /etc/hosts and systemd-resolved, then out to DNS and back.
const nodes: MapNode[] = [
  { id: "app", glyph: "laptop", label: "Application", detail: "getaddrinfo()", wide: { x: 70, y: 170 }, narrow: { x: 170, y: 50 } },
  { id: "nss", glyph: "host", label: "nsswitch.conf", detail: "files, then dns", wide: { x: 215, y: 170 }, narrow: { x: 170, y: 150 } },
  { id: "hosts", glyph: "server", label: "/etc/hosts", wide: { x: 215, y: 50 }, narrow: { x: 60, y: 150 } },
  { id: "resolved", glyph: "host", label: "systemd-resolved", detail: "stub resolver", wide: { x: 365, y: 170 }, narrow: { x: 170, y: 255 } },
  { id: "rec", glyph: "router", label: "Recursive resolver", detail: "192.0.2.53", mono: true, wide: { x: 515, y: 170 }, narrow: { x: 170, y: 360 } },
  { id: "auth", glyph: "cloud", label: "DNS servers", detail: "root, TLD, auth", wide: { x: 660, y: 170 }, narrow: { x: 170, y: 465 } },
];

const links: MapLink[] = [
  { from: "app", to: "nss" },
  { from: "nss", to: "hosts" },
  { from: "nss", to: "resolved" },
  { from: "resolved", to: "rec" },
  { from: "rec", to: "auth", kind: "wan" },
];

const zones: MapZone[] = [
  { label: "This machine", tone: "closet", wide: { x: 10, y: 8, w: 410, h: 284 }, narrow: { x: 8, y: 8, w: 324, h: 300 } },
  { label: "Your network", tone: "lan", wide: { x: 440, y: 8, w: 150, h: 284 }, narrow: { x: 8, y: 318, w: 324, h: 100 } },
  { label: "Internet", tone: "internet", wide: { x: 600, y: 8, w: 130, h: 284 }, narrow: { x: 8, y: 428, w: 324, h: 100 } },
];

const flows: MapFlow[] = [
  { path: ["app", "nss", "hosts"], color: COLORS.red, label: "No entry in /etc/hosts", at: 0, speed: 150, drop: true },
  { path: ["app", "nss", "resolved", "rec", "auth"], color: COLORS.blue, label: "DNS question and answer", at: 3, speed: 150, roundTrip: true, quiet: true },
  { path: ["app", "nss", "resolved", "rec"], color: COLORS.green, label: "Repeat lookup, answered from cache", at: 11, speed: 150, roundTrip: true, quiet: true },
];

const tags: MapTag[] = [
  { node: "rec", text: "Asks the DNS tree", place: "above", color: COLORS.blue, from: 5, to: 10, shift: { x: 0, y: -8 }, narrowShift: { x: 100, y: 0 } },
  { node: "rec", text: "Cached for the TTL", place: "below", color: COLORS.green, from: 9, narrowShift: { x: 100, y: 0 } },
];

export function DnsLookupPath() {
  return (
    <NetworkMap
      title="How a name becomes an address"
      description="An application asks the C library for a name. nsswitch.conf sends the question to /etc/hosts first, which has no entry. It then goes to systemd-resolved, which forwards it to a recursive resolver. The resolver asks the root, top-level domain and authoritative servers, and the answer returns to the application. A repeat lookup is answered from cache."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={16}
      size={{ wide: [740, 300], narrow: [340, 540] }}
    />
  );
}
