"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A hash of each conversation picks one member link. When a member fails, its conversations are re-hashed onto the rest.
const nodes: MapNode[] = [
  { id: "a", glyph: "laptop", label: "Laptop A", wide: { x: 60, y: 55 }, narrow: { x: 55, y: 50 } },
  { id: "b", glyph: "laptop", label: "Laptop B", wide: { x: 60, y: 160 }, narrow: { x: 170, y: 50 } },
  { id: "c", glyph: "laptop", label: "Laptop C", wide: { x: 60, y: 265 }, narrow: { x: 285, y: 50 } },
  { id: "sw1", glyph: "switch", label: "Switch A", wide: { x: 220, y: 160 }, narrow: { x: 170, y: 150 } },
  { id: "m1", glyph: "switch", label: "", hidden: true, wide: { x: 390, y: 70 }, narrow: { x: 70, y: 255 } },
  { id: "m2", glyph: "switch", label: "", hidden: true, wide: { x: 390, y: 160 }, narrow: { x: 170, y: 255 } },
  { id: "m3", glyph: "switch", label: "", hidden: true, wide: { x: 390, y: 250 }, narrow: { x: 270, y: 255 } },
  { id: "sw2", glyph: "switch", label: "Switch B", wide: { x: 560, y: 160 }, narrow: { x: 170, y: 355 } },
  { id: "files", glyph: "server", label: "File server", wide: { x: 690, y: 85 }, narrow: { x: 100, y: 450 } },
  { id: "web", glyph: "server", label: "Web server", wide: { x: 690, y: 235 }, narrow: { x: 240, y: 450 } },
];

const links: MapLink[] = [
  { from: "a", to: "sw1" },
  { from: "b", to: "sw1" },
  { from: "c", to: "sw1" },
  { from: "sw1", to: "m1" },
  { from: "m1", to: "sw2" },
  { from: "sw1", to: "m2" },
  { from: "m2", to: "sw2" },
  { from: "sw1", to: "m3" },
  { from: "m3", to: "sw2" },
  { from: "sw2", to: "files" },
  { from: "sw2", to: "web" },
];

const zones: MapZone[] = [
  { label: "Port-channel: three member links", tone: "wan", wide: { x: 300, y: 18, w: 180, h: 290 }, narrow: { x: 8, y: 215, w: 324, h: 80 } },
];

const SPEED = 230;
const pos = new Map(nodes.map((n) => [n.id, n.wide]));
const secs = (path: string[]) => {
  let length = 0;
  for (let i = 1; i < path.length; i += 1) {
    const p = pos.get(path[i - 1])!;
    const q = pos.get(path[i])!;
    length += Math.hypot(p.x - q.x, p.y - q.y);
  }
  return length / SPEED;
};

const talk = {
  a: { color: COLORS.blue, label: "Laptop A to file server" },
  b: { color: COLORS.amber, label: "Laptop B to web server" },
  c: { color: COLORS.green, label: "Laptop C to file server" },
};

const flows: MapFlow[] = [];
const send = (who: "a" | "b" | "c", dst: "files" | "web", member: string, at: number, drop = false) => {
  const path = drop ? [who, "sw1", member] : [who, "sw1", member, "sw2", dst];
  flows.push({ path, at, speed: SPEED, quiet: true, drop, ...talk[who] });
  return at + secs(path);
};

// Before the failure: each conversation keeps its own member link.
send("a", "files", "m1", 0);
send("b", "web", "m2", 0.4);
send("c", "files", "m3", 0.8);
// Member link 2 fails and its packet is lost.
const failAt = send("b", "web", "m2", 4.6, true);
// After the hash is recalculated, Laptop B moves to member 1; the others stay put.
send("a", "files", "m1", 6.6);
send("b", "web", "m1", 7.0);
const end = send("c", "files", "m3", 7.4);

const tags: MapTag[] = [
  { node: "m2", text: "Link fails", place: "right", color: COLORS.red, from: failAt, narrowShift: { x: 0, y: 0 } },
];

export function BundleHashing() {
  return (
    <NetworkMap
      title="Hashing spreads conversations across a bundle"
      description="Three laptops talk to two servers through a bundle of three links. Each conversation always takes the same member link, chosen by a hash. When the middle link fails, its conversation is lost for a moment, then it moves to a surviving link while the other conversations keep theirs."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={end + 1.6}
      size={{ wide: [760, 330], narrow: [340, 510] }}
    />
  );
}
