"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows module 34, lesson 2: two requests reach one IIS server on the same IP and port; the host name in each request picks the site.
const nodes: MapNode[] = [
  { id: "pc1", glyph: "laptop", label: "Staff PC", detail: "Opens the intranet", wide: { x: 80, y: 85 }, narrow: { x: 85, y: 70 } },
  { id: "pc2", glyph: "laptop", label: "Finance PC", detail: "Opens reports", wide: { x: 80, y: 250 }, narrow: { x: 255, y: 70 } },
  { id: "iis", glyph: "server", label: "IIS server", detail: "10.20.0.50:80", mono: true, wide: { x: 320, y: 168 }, narrow: { x: 170, y: 215 } },
  { id: "intranet", glyph: "server", label: "Site: Intranet", detail: "C:\\inetpub\\intranet", mono: true, wide: { x: 580, y: 85 }, narrow: { x: 85, y: 390 } },
  { id: "reports", glyph: "server", label: "Site: Reports", detail: "C:\\inetpub\\reports", mono: true, wide: { x: 580, y: 250 }, narrow: { x: 255, y: 390 } },
];

const links: MapLink[] = [
  { from: "pc1", to: "iis" },
  { from: "pc2", to: "iis" },
  { from: "iis", to: "intranet" },
  { from: "iis", to: "reports" },
];

const zones: MapZone[] = [
  { label: "Office network", tone: "lan", wide: { x: 14, y: 30, w: 672, h: 310 }, narrow: { x: 8, y: 8, w: 324, h: 474 } },
];

const flows: MapFlow[] = [
  { path: ["pc1", "iis", "intranet"], at: 0, speed: 170, roundTrip: true, color: COLORS.blue, label: "Host: intranet.harborline.local" },
  { path: ["pc2", "iis", "reports"], at: 6, speed: 170, roundTrip: true, color: COLORS.amber, label: "Host: reports.harborline.local" },
];

const tags: MapTag[] = [
  { node: "iis", text: "Same IP, same port", color: COLORS.blue, from: 0, to: 12, place: "above", narrowShift: { x: 0, y: 0 } },
  { node: "intranet", text: "Binding matches", color: COLORS.blue, from: 2.5, to: 6, place: "below", narrowShift: { x: 0, y: 0 } },
  { node: "reports", text: "Binding matches", color: COLORS.amber, from: 8.5, to: 12, place: "below", narrowShift: { x: 0, y: 0 } },
];

export function IisHostHeaderBindings() {
  return (
    <NetworkMap
      title="One IIS server, two sites"
      description="Two PCs send web requests to the same IIS server address and port. One request carries the host name intranet, the other carries reports. IIS reads the host name in each request and hands it to the site whose binding matches, so each user gets a different site from the same server."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={12.5}
      size={{ wide: [700, 360], narrow: [340, 490] }}
    />
  );
}
