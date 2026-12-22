"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows module 32, lesson 5: a user signs in, the PC fetches Group Policy from the domain controller, then connects to the shared printer on the print server and prints.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "Sales PC", detail: "User signs in", wide: { x: 80, y: 165 }, narrow: { x: 70, y: 70 } },
  { id: "switch", glyph: "switch", label: "Switch", wide: { x: 225, y: 165 }, narrow: { x: 170, y: 160 } },
  { id: "dc", glyph: "server", label: "HQ-DC01", detail: "GPO: Deployed Printers", mono: true, wide: { x: 400, y: 85 }, narrow: { x: 85, y: 270 } },
  { id: "print", glyph: "server", label: "Print server", detail: "HQ-APP01", mono: true, wide: { x: 400, y: 245 }, narrow: { x: 255, y: 270 } },
  { id: "printer", glyph: "printer", label: "OFFICE-PRN01", detail: "10.0.10.31", mono: true, wide: { x: 600, y: 245 }, narrow: { x: 270, y: 400 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "switch" },
  { from: "switch", to: "dc" },
  { from: "switch", to: "print" },
  { from: "print", to: "printer" },
];

const zones: MapZone[] = [
  { label: "HQ office network", tone: "lan", wide: { x: 14, y: 30, w: 672, h: 310 }, narrow: { x: 8, y: 8, w: 324, h: 474 } },
];

const flows: MapFlow[] = [
  { path: ["laptop", "switch", "dc"], at: 0, speed: 190, roundTrip: true, color: COLORS.amber, label: "Sign-in: fetch Group Policy" },
  { path: ["laptop", "switch", "print"], at: 4.5, speed: 190, roundTrip: true, color: COLORS.blue, label: "Connect to the printer and get its driver" },
  { path: ["laptop", "switch", "print", "printer"], at: 9.5, speed: 190, color: COLORS.green, label: "Print job" },
];

const tags: MapTag[] = [
  { node: "dc", text: "Printer for this OU", color: COLORS.amber, from: 1.5, to: 4.5, place: "above", narrowShift: { x: 0, y: 0 } },
  { node: "laptop", text: "Printer appears", color: COLORS.blue, from: 7.5, to: 15, place: "below", narrowShift: { x: 0, y: 0 } },
  { node: "print", text: "Driver handed out", color: COLORS.blue, from: 5.5, to: 8, place: "below", narrowShift: { x: 0, y: 0 } },
];

export function PrinterGpoDeploy() {
  return (
    <NetworkMap
      title="A printer deployed by Group Policy"
      description="A user signs in on a PC. The PC asks the domain controller for Group Policy and learns that a printer is deployed to its OU. It then connects to the shared printer on the print server, downloads the driver, and the printer appears without anyone installing it. A print job goes to the print server, which passes it to the printer."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={14.5}
      size={{ wide: [700, 360], narrow: [340, 490] }}
    />
  );
}
