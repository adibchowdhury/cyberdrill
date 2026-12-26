"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Linux module 15, lesson 5: systemd starts units in dependency order; stopping a Requires= dependency on purpose takes its dependents down with it.
const nodes: MapNode[] = [
  { id: "systemd", glyph: "controller", label: "systemd", detail: "PID 1", wide: { x: 110, y: 180 }, narrow: { x: 170, y: 65 } },
  { id: "net", glyph: "router", label: "network-online", detail: ".target", wide: { x: 340, y: 265 }, narrow: { x: 260, y: 215 } },
  { id: "db", glyph: "server", label: "postgresql", detail: ".service", wide: { x: 340, y: 95 }, narrow: { x: 80, y: 215 } },
  { id: "app", glyph: "server", label: "app", detail: ".service", wide: { x: 610, y: 95 }, narrow: { x: 80, y: 375 } },
  { id: "web", glyph: "server", label: "nginx", detail: ".service", wide: { x: 610, y: 265 }, narrow: { x: 260, y: 375 } },
];

const links: MapLink[] = [
  { from: "systemd", to: "db" },
  { from: "systemd", to: "net" },
  { from: "db", to: "app" },
  { from: "net", to: "app" },
  { from: "app", to: "web" },
];

const zones: MapZone[] = [
  { label: "Boot", tone: "closet", wide: { x: 14, y: 14, w: 210, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 120 } },
  { label: "Dependencies", tone: "wan", wide: { x: 250, y: 14, w: 180, h: 332 }, narrow: { x: 8, y: 150, w: 324, h: 130 } },
  { label: "Dependents", tone: "lan", wide: { x: 500, y: 14, w: 226, h: 332 }, narrow: { x: 8, y: 305, w: 324, h: 150 } },
];

const flows: MapFlow[] = [
  { path: ["systemd", "net"], color: COLORS.blue, label: "Start in boot order", at: 0, speed: 150, quiet: true },
  { path: ["systemd", "db"], color: COLORS.blue, label: "Start in boot order", at: 0.4, speed: 150, quiet: true },
  { path: ["db", "app"], color: COLORS.green, label: "Dependency up: next unit starts", at: 3, speed: 150 },
  { path: ["net", "app"], color: COLORS.green, label: "Dependency up: next unit starts", at: 3, speed: 150, quiet: true },
  { path: ["app", "web"], color: COLORS.green, label: "Dependency up: next unit starts", at: 5, speed: 150 },
  { path: ["db", "app"], color: COLORS.red, label: "Stop follows Requires=", at: 9.5, speed: 150, drop: true },
  { path: ["app", "web"], color: COLORS.red, label: "Stop follows Requires=", at: 11.6, speed: 150, drop: true },
];

const tags: MapTag[] = [
  { node: "db", text: "active", place: "above", color: COLORS.green, from: 1.8, to: 9, narrowShift: { x: 60, y: 0 } },
  { node: "db", text: "stopped", place: "above", color: COLORS.red, from: 9.2, to: 15, narrowShift: { x: 60, y: 0 } },
  { node: "app", text: "active", place: "above", color: COLORS.green, from: 4.2, to: 11.3, narrowShift: { x: 60, y: 0 } },
  { node: "app", text: "stopped too", place: "above", color: COLORS.red, from: 11.4, to: 15, narrowShift: { x: 45, y: 0 } },
  { node: "web", text: "active", place: "above", color: COLORS.green, from: 6.2, to: 13.2 },
  { node: "web", text: "stopped too", place: "above", color: COLORS.red, from: 13.3, to: 15, narrowShift: { x: 12, y: 0 } },
];

export function SystemdFailureCascade() {
  return (
    <NetworkMap
      title="Boot order and a stopped requirement"
      description="systemd starts the network target and the database service first, then the app that requires them, then the web server that requires the app. Later an administrator stops or restarts the database, and the stop passes red through the app and the web server because each one lists the unit before it with Requires=. A database that crashes by itself would not be carried down by Requires= alone."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={15}
      size={{ wide: [740, 360], narrow: [340, 470] }}
    />
  );
}
