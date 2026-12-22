"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// One admin PC reaches three servers three ways: Remote Desktop to one screen, PowerShell remoting to many, and a remote MMC console.
const nodes: MapNode[] = [
  { id: "admin", glyph: "laptop", label: "Admin PC", detail: "RSAT installed", wide: { x: 80, y: 180 }, narrow: { x: 170, y: 55 } },
  { id: "sw", glyph: "switch", label: "Switch", wide: { x: 235, y: 180 }, narrow: { x: 170, y: 160 } },
  { id: "dc", glyph: "server", label: "DC01", detail: "Domain controller", wide: { x: 400, y: 70 }, narrow: { x: 70, y: 290 } },
  { id: "fs", glyph: "server", label: "FS01", detail: "File server", wide: { x: 400, y: 180 }, narrow: { x: 170, y: 290 } },
  { id: "web", glyph: "server", label: "WEB01", detail: "Web server", wide: { x: 400, y: 290 }, narrow: { x: 270, y: 290 } },
];

const links: MapLink[] = [
  { from: "admin", to: "sw" },
  { from: "sw", to: "dc" },
  { from: "sw", to: "fs" },
  { from: "sw", to: "web" },
];

const zones: MapZone[] = [
  { label: "Server network", tone: "lan", wide: { x: 14, y: 14, w: 450, h: 350 }, narrow: { x: 8, y: 14, w: 324, h: 400 } },
];

const flows: MapFlow[] = [
  { path: ["admin", "sw", "dc"], color: COLORS.blue, label: "Remote Desktop: TCP 3389, one screen", at: 0.5, roundTrip: true, speed: 190 },
  { path: ["admin", "sw", "fs"], color: COLORS.green, label: "PowerShell remoting: TCP 5985/5986, many servers", at: 5, count: 2, gap: 0.3, speed: 190 },
  { path: ["admin", "sw", "web"], color: COLORS.green, label: "PowerShell remoting: TCP 5985/5986, many servers", at: 5, count: 2, gap: 0.3, speed: 190 },
  { path: ["admin", "sw", "dc"], color: COLORS.amber, label: "Remote MMC console: RPC, no desktop", at: 9.5, roundTrip: true, speed: 190 },
];

const tags: MapTag[] = [
  { node: "dc", text: "Desktop session", color: COLORS.blue, place: "right", from: 1.5, to: 4.5, only: "wide" },
  { node: "dc", text: "Desktop", color: COLORS.blue, place: "below", from: 1.5, to: 4.5, only: "narrow" },
  { node: "fs", text: "Invoke-Command", color: COLORS.green, place: "right", from: 5.5, to: 9, mono: true, only: "wide" },
  { node: "web", text: "Invoke-Command", color: COLORS.green, place: "right", from: 5.5, to: 9, mono: true, only: "wide" },
  { node: "fs", text: "Commands", color: COLORS.green, place: "below", from: 5.5, to: 9, only: "narrow" },
  { node: "web", text: "Commands", color: COLORS.green, place: "below", from: 5.5, to: 9, only: "narrow" },
  { node: "dc", text: "Users and Computers", color: COLORS.amber, place: "right", from: 10.5, to: 13.5, only: "wide" },
  { node: "dc", text: "MMC", color: COLORS.amber, place: "below", from: 10.5, to: 13.5, only: "narrow" },
];

export function RemoteAdminPaths() {
  return (
    <NetworkMap
      title="Three ways to administer servers remotely"
      description="An admin PC with remote server administration tools reaches three servers. Remote Desktop opens a full desktop on one domain controller, PowerShell remoting sends commands to the file server and the web server at the same time, and a remote management console opens on the admin PC to manage the domain controller without a desktop session."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={14.5}
      size={{ wide: [724, 380], narrow: [340, 430] }}
    />
  );
}
