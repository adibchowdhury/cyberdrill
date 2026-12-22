"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// One Invoke-Command reaches a list of servers in parallel. Three answer with objects; one is unreachable and its error is collected without stopping the rest.
const nodes: MapNode[] = [
  { id: "admin", glyph: "laptop", label: "Admin PC", detail: "Invoke-Command", wide: { x: 80, y: 190 }, narrow: { x: 170, y: 55 } },
  { id: "sw", glyph: "switch", label: "Switch", wide: { x: 235, y: 190 }, narrow: { x: 170, y: 160 } },
  { id: "s1", glyph: "server", label: "SRV01", wide: { x: 400, y: 50 }, narrow: { x: 40, y: 300 } },
  { id: "s2", glyph: "server", label: "SRV02", wide: { x: 400, y: 140 }, narrow: { x: 125, y: 300 } },
  { id: "s3", glyph: "server", label: "SRV03", wide: { x: 400, y: 240 }, narrow: { x: 215, y: 300 } },
  { id: "s4", glyph: "server", label: "SRV04", wide: { x: 400, y: 330 }, narrow: { x: 300, y: 300 } },
];

const links: MapLink[] = [
  { from: "admin", to: "sw" },
  { from: "sw", to: "s1" },
  { from: "sw", to: "s2" },
  { from: "sw", to: "s3" },
  { from: "sw", to: "s4" },
];

const zones: MapZone[] = [
  { label: "Server network", tone: "lan", wide: { x: 14, y: 8, w: 450, h: 376 }, narrow: { x: 8, y: 14, w: 324, h: 400 } },
];

const flows: MapFlow[] = [
  { path: ["admin", "sw", "s1"], color: COLORS.blue, label: "Script block sent to every server at once", at: 0.5, speed: 190 },
  { path: ["admin", "sw", "s2"], color: COLORS.blue, label: "Script block sent to every server at once", at: 0.5, speed: 190 },
  { path: ["admin", "sw", "s3"], color: COLORS.blue, label: "Script block sent to every server at once", at: 0.5, speed: 190 },
  { path: ["admin", "sw", "s4"], color: COLORS.red, label: "Unreachable server: error collected, loop goes on", at: 0.5, speed: 190, drop: true },
  { path: ["s1", "sw", "admin"], color: COLORS.green, label: "Objects return with PSComputerName", at: 6, speed: 190, quiet: true },
  { path: ["s2", "sw", "admin"], color: COLORS.green, label: "Objects return with PSComputerName", at: 6.4, speed: 190, quiet: true },
  { path: ["s3", "sw", "admin"], color: COLORS.green, label: "Objects return with PSComputerName", at: 6.8, speed: 190 },
];

const tags: MapTag[] = [
  { node: "s1", text: "Runs the block", color: COLORS.blue, place: "right", from: 2.5, to: 5.5, only: "wide" },
  { node: "s2", text: "Runs the block", color: COLORS.blue, place: "right", from: 2.5, to: 5.5, only: "wide" },
  { node: "s3", text: "Runs the block", color: COLORS.blue, place: "right", from: 2.5, to: 5.5, only: "wide" },
  { node: "s4", text: "No answer", color: COLORS.red, place: "right", from: 3, to: 12, only: "wide" },
  { node: "s1", text: "Runs", color: COLORS.blue, place: "above", from: 2.5, to: 5.5, only: "narrow" },
  { node: "s3", text: "Runs", color: COLORS.blue, place: "above", from: 2.5, to: 5.5, only: "narrow" },
  { node: "s4", text: "No answer", color: COLORS.red, place: "below", from: 3, to: 12, only: "narrow" },
  { node: "admin", text: "3 results, 1 error", color: COLORS.green, place: "below", from: 8.5, to: 12.5, only: "wide" },
];

export function InvokeCommandFanout() {
  return (
    <NetworkMap
      title="One command, many servers"
      description="An admin PC runs Invoke-Command against four servers. The same script block goes to all of them at the same moment. Three servers run it and send their results back tagged with their computer name. The fourth is unreachable, so its error is collected and the other three results are still delivered."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={13}
      size={{ wide: [724, 392], narrow: [340, 430] }}
    />
  );
}
