"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows module 15: a driver package goes into the driver store, then onto the device; a bad update is rolled back from the store.
const nodes: MapNode[] = [
  { id: "maker", glyph: "cloud", label: "Hardware maker", detail: "netadapter.inf + .cat", wide: { x: 90, y: 85 }, narrow: { x: 60, y: 60 } },
  { id: "wu", glyph: "cloud", label: "Windows Update", detail: "optional driver", wide: { x: 90, y: 275 }, narrow: { x: 280, y: 60 } },
  { id: "dm", glyph: "laptop", label: "PnPUtil / Device Manager", detail: "admin tools", wide: { x: 360, y: 85 }, narrow: { x: 90, y: 230 } },
  { id: "store", glyph: "server", label: "Driver store", detail: "oem12.inf (old), oem42.inf (new)", wide: { x: 360, y: 275 }, narrow: { x: 90, y: 420 } },
  { id: "nic", glyph: "host", label: "Network adapter", detail: "the device", wide: { x: 640, y: 180 }, narrow: { x: 270, y: 325 } },
];

const links: MapLink[] = [
  { from: "maker", to: "dm", kind: "wan" },
  { from: "wu", to: "store", kind: "wan" },
  { from: "dm", to: "store" },
  { from: "store", to: "nic" },
  { from: "dm", to: "nic" },
];

const zones: MapZone[] = [
  { label: "Internet", tone: "internet", wide: { x: 14, y: 20, w: 170, h: 320 }, narrow: { x: 8, y: 8, w: 324, h: 130 } },
  { label: "This server", tone: "lan", wide: { x: 240, y: 20, w: 490, h: 320 }, narrow: { x: 8, y: 165, w: 324, h: 365 } },
];

const flows: MapFlow[] = [
  { path: ["maker", "dm", "store"], color: COLORS.blue, label: "pnputil /add-driver (new package)", at: 0.5, speed: 150 },
  { path: ["wu", "store"], color: COLORS.violet, label: "Windows Update driver", at: 2, speed: 150 },
  { path: ["store", "nic"], color: COLORS.green, label: "Install the new version", at: 5, speed: 150 },
  { path: ["nic", "dm"], color: COLORS.red, label: "Problem: Code 43", at: 8, speed: 150 },
  { path: ["dm", "store", "nic"], color: COLORS.amber, label: "Roll back to the old version", at: 11, speed: 150 },
];

const tags: MapTag[] = [
  { node: "nic", text: "v1 works", place: "above", color: COLORS.blue, from: 0, to: 6.5 },
  { node: "nic", text: "v2: Code 43", place: "above", color: COLORS.red, from: 7, to: 12.5 },
  { node: "nic", text: "v1 works again", place: "above", color: COLORS.green, from: 13, to: 17 },
];

export function DriverStoreRollback() {
  return (
    <NetworkMap
      title="Driver store and roll back"
      description="A new driver package is added to the driver store with PnPUtil and installed on the network adapter. When the new version makes the device fail with Code 43, Windows installs the older version kept in the driver store, and the adapter works again."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={17}
      size={{ wide: [740, 360], narrow: [340, 550] }}
    />
  );
}
