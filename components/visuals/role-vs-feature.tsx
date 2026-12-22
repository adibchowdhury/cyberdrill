"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A role is what a server offers the network; a feature is something the server does for itself. Installing the Web Server role lets staff load pages; Windows Server Backup copies the server's own data away.
const nodes: MapNode[] = [
  { id: "admin", glyph: "laptop", label: "Admin PC", detail: "Server Manager", wide: { x: 85, y: 60 }, narrow: { x: 60, y: 55 } },
  { id: "staff", glyph: "laptop", label: "Staff PC", detail: "Web browser", wide: { x: 85, y: 320 }, narrow: { x: 60, y: 255 } },
  { id: "sw", glyph: "switch", label: "Switch", wide: { x: 250, y: 190 }, narrow: { x: 170, y: 150 } },
  { id: "app", glyph: "server", label: "HQ-APP01", detail: "Windows Server", wide: { x: 420, y: 190 }, narrow: { x: 280, y: 150 } },
  { id: "bk", glyph: "server", label: "Backup target", detail: "HQ-BK01", wide: { x: 620, y: 320 }, narrow: { x: 280, y: 290 } },
];

const links: MapLink[] = [
  { from: "admin", to: "sw" },
  { from: "staff", to: "sw" },
  { from: "sw", to: "app" },
  { from: "app", to: "bk" },
];

const zones: MapZone[] = [
  { label: "Office network", tone: "lan", wide: { x: 14, y: 8, w: 700, h: 376 }, narrow: { x: 8, y: 8, w: 324, h: 336 } },
];

const flows: MapFlow[] = [
  { path: ["admin", "sw", "app"], color: COLORS.amber, label: "Admin installs the Web Server role", at: 0.5, speed: 170, roundTrip: true },
  { path: ["staff", "sw", "app"], color: COLORS.blue, label: "Role: staff load pages from the server", at: 4.5, speed: 170, roundTrip: true },
  { path: ["app", "bk"], color: COLORS.violet, label: "Feature: Backup copies the server's own data", at: 8.5, speed: 170 },
];

const tags: MapTag[] = [
  { node: "app", text: "Role: Web Server (IIS)", color: COLORS.blue, place: "above", from: 2, to: 13, only: "wide" },
  { node: "app", text: "Role: IIS", color: COLORS.blue, place: "above", from: 2, to: 13, only: "narrow" },
  { node: "app", text: "Feature: Backup", color: COLORS.violet, place: "below", from: 9, to: 13, only: "wide" },
  { node: "app", text: "Feature", color: COLORS.violet, place: "below", from: 9, to: 13, only: "narrow" },
];

export function RoleVsFeature() {
  return (
    <NetworkMap
      title="A role serves the network, a feature helps the server"
      description="An administrator installs the Web Server (IIS) role on HQ-APP01 from Server Manager. Staff then load web pages from the server, which is the role serving the network. Later the Windows Server Backup feature copies the server's own data to a backup target."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={14}
      size={{ wide: [724, 392], narrow: [340, 360] }}
    />
  );
}
