"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows module 15: a driver package goes into the driver store, then onto the device; a bad update is rolled back from the store.
const nodes: MapNode[] = [
  { id: "maker", glyph: "laptop", label: "Maker download", detail: "netadapter.inf + .cat", wide: { x: 100, y: 180 }, narrow: { x: 170, y: 70 } },
  { id: "store", glyph: "server", label: "Driver store", detail: "oem12.inf (old), oem42.inf (new)", wide: { x: 370, y: 180 }, narrow: { x: 170, y: 245 } },
  { id: "nic", glyph: "switch", label: "Network adapter", detail: "Device Manager", wide: { x: 630, y: 180 }, narrow: { x: 170, y: 420 } },
];

const links: MapLink[] = [
  { from: "maker", to: "store" },
  { from: "store", to: "nic" },
];

const zones: MapZone[] = [
  { label: "Hardware maker", tone: "internet", wide: { x: 14, y: 40, w: 190, h: 280 }, narrow: { x: 8, y: 8, w: 324, h: 130 } },
  { label: "This server", tone: "lan", wide: { x: 250, y: 40, w: 480, h: 280 }, narrow: { x: 8, y: 165, w: 324, h: 350 } },
];

const flows: MapFlow[] = [
  { path: ["maker", "store"], color: COLORS.blue, label: "pnputil /add-driver: new package", at: 0.5, speed: 150 },
  { path: ["store", "nic"], color: COLORS.green, label: "Install new version", at: 3.5, speed: 150 },
  { path: ["nic", "store"], color: COLORS.red, label: "Problem: device fails", at: 7, speed: 150 },
  { path: ["store", "nic"], color: COLORS.amber, label: "Roll back to the old version", at: 10.5, speed: 150 },
];

const tags: MapTag[] = [
  { node: "nic", text: "v1 works", place: "above", color: COLORS.blue, from: 0, to: 5.5 },
  { node: "nic", text: "v2: Code 43", place: "above", color: COLORS.red, from: 6, to: 11 },
  { node: "nic", text: "v1 works again", place: "above", color: COLORS.green, from: 12, to: 16 },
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
      loop={16}
      size={{ wide: [740, 360], narrow: [340, 540] }}
    />
  );
}
