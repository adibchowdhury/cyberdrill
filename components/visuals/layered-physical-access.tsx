"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Physical defence in depth. A staff member badges through the lobby door and the server room door to a locked rack.
// A visitor who tailgates through the lobby door is stopped at the server room door, and the attempt is logged.
const nodes: MapNode[] = [
  { id: "staff", glyph: "laptop", label: "Staff member", detail: "badge and PIN", wide: { x: 100, y: 100 }, narrow: { x: 80, y: 58 } },
  { id: "visitor", glyph: "phone", label: "Tailgater", detail: "no badge", wide: { x: 100, y: 260 }, narrow: { x: 260, y: 58 } },
  { id: "lobby", glyph: "controller", label: "Lobby door", detail: "badge reader", wide: { x: 291, y: 180 }, narrow: { x: 100, y: 164 } },
  { id: "camera", glyph: "camera", label: "CCTV", wide: { x: 291, y: 300 }, narrow: { x: 262, y: 164 } },
  { id: "serverdoor", glyph: "controller", label: "Server room door", detail: "badge + PIN", wide: { x: 450, y: 180 }, narrow: { x: 100, y: 290 } },
  { id: "rack", glyph: "server", label: "Locked rack", detail: "key held by IT", wide: { x: 620, y: 180 }, narrow: { x: 100, y: 440 } },
  { id: "log", glyph: "server", label: "Access log", detail: "reviewed weekly", wide: { x: 450, y: 300 }, narrow: { x: 262, y: 360 } },
];

const links: MapLink[] = [
  { from: "staff", to: "lobby" },
  { from: "visitor", to: "lobby" },
  { from: "lobby", to: "camera" },
  { from: "lobby", to: "serverdoor" },
  { from: "serverdoor", to: "rack" },
  { from: "serverdoor", to: "log" },
];

const zones: MapZone[] = [
  { label: "Outside", tone: "internet", wide: { x: 14, y: 14, w: 200, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 100 } },
  { label: "Building", tone: "lan2", wide: { x: 228, y: 14, w: 126, h: 332 }, narrow: { x: 8, y: 122, w: 324, h: 100 } },
  { label: "Server room", tone: "lan", wide: { x: 380, y: 14, w: 306, h: 332 }, narrow: { x: 8, y: 236, w: 324, h: 296 } },
];

const flows: MapFlow[] = [
  { path: ["staff", "lobby", "serverdoor", "rack"], at: 0, speed: 200, color: COLORS.green, label: "Badge, then PIN: doors open" },
  { path: ["visitor", "lobby", "serverdoor"], at: 5, speed: 200, drop: true, color: COLORS.red, label: "No badge: door stays shut" },
  { path: ["serverdoor", "log"], at: 9, speed: 200, color: COLORS.amber, label: "Every attempt is logged" },
  { path: ["lobby", "camera"], at: 9.4, speed: 200, color: COLORS.blue, label: "Camera records the entrance" },
];

const tags: MapTag[] = [
  { node: "lobby", text: "Held the door", color: COLORS.orange, place: "above", from: 5.4, to: 12.4 },
  { node: "serverdoor", text: "Challenged", color: COLORS.red, place: "above", from: 8.4, to: 12.4 },
];

export function LayeredPhysicalAccess() {
  return (
    <NetworkMap
      title="Layers of physical access: a tailgater stopped at the server room"
      description="A staff member badges through the lobby door and enters a PIN at the server room door to reach a locked rack. A person who followed through the lobby without a badge is stopped at the server room door, and the failed attempt is logged while CCTV records the entrance."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={13}
      size={{ wide: [700, 360], narrow: [340, 540] }}
    />
  );
}
