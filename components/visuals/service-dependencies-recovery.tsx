"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows module 10: the Service Control Manager starts required services first, then the service; after a crash, recovery options restart it.
const nodes: MapNode[] = [
  { id: "scm", glyph: "controller", label: "Service Control Manager", detail: "services.exe", wide: { x: 110, y: 180 }, narrow: { x: 170, y: 70 } },
  { id: "rpcss", glyph: "host", label: "RPCSS", detail: "required service", wide: { x: 370, y: 85 }, narrow: { x: 80, y: 215 } },
  { id: "http", glyph: "host", label: "HTTP", detail: "required service", wide: { x: 370, y: 275 }, narrow: { x: 260, y: 215 } },
  { id: "spooler", glyph: "printer", label: "Print Spooler", detail: "Spooler", wide: { x: 630, y: 180 }, narrow: { x: 170, y: 410 } },
];

const links: MapLink[] = [
  { from: "scm", to: "rpcss" },
  { from: "scm", to: "http" },
  { from: "rpcss", to: "spooler" },
  { from: "http", to: "spooler" },
  { from: "scm", to: "spooler" },
];

const zones: MapZone[] = [
  { label: "Boot", tone: "lan", wide: { x: 14, y: 14, w: 210, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 120 } },
  { label: "Dependencies", tone: "wan", wide: { x: 280, y: 14, w: 180, h: 332 }, narrow: { x: 8, y: 150, w: 324, h: 130 } },
  { label: "The service", tone: "internet", wide: { x: 516, y: 14, w: 210, h: 332 }, narrow: { x: 8, y: 305, w: 324, h: 190 } },
];

const flows: MapFlow[] = [
  { path: ["scm", "rpcss"], color: COLORS.blue, label: "Start required services first", at: 0, speed: 150, quiet: true },
  { path: ["scm", "http"], color: COLORS.blue, label: "Start required services first", at: 0.6, speed: 150, quiet: true },
  { path: ["scm", "spooler"], color: COLORS.green, label: "Then start the service", at: 3.5, speed: 150 },
  { path: ["spooler", "scm"], color: COLORS.red, label: "Service crashes", at: 7, speed: 150 },
  { path: ["scm", "spooler"], color: COLORS.amber, label: "Recovery: restart the service", at: 10, speed: 150 },
];

const tags: MapTag[] = [
  { node: "spooler", text: "Running", place: "above", color: COLORS.green, from: 5.5, to: 7 },
  { node: "spooler", text: "Stopped", place: "above", color: COLORS.red, from: 8.5, to: 11.5 },
  { node: "spooler", text: "Running again", place: "above", color: COLORS.green, from: 12, to: 16 },
];

export function ServiceDependenciesRecovery() {
  return (
    <NetworkMap
      title="Starting a service, and recovering it"
      description="At boot the Service Control Manager first starts the services that the Print Spooler depends on, RPCSS and HTTP, then starts the Print Spooler itself. When the Spooler later crashes, the Service Control Manager applies its recovery option and restarts it."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={16}
      size={{ wide: [740, 360], narrow: [340, 520] }}
    />
  );
}
