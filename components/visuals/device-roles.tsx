"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapZone } from "@/components/visuals/network-map";

// Every common device in its place, with its job written underneath.
const nodes: MapNode[] = [
  { id: "laptop", glyph: "laptop", label: "Laptop", wide: { x: 70, y: 95 }, narrow: { x: 40, y: 560 } },
  { id: "ap", glyph: "ap", label: "Access point", detail: "Wi-Fi to wired", wide: { x: 200, y: 95 }, narrow: { x: 150, y: 560 } },
  { id: "pc", glyph: "host", label: "PC", wide: { x: 70, y: 215 }, narrow: { x: 40, y: 460 } },
  { id: "switch", glyph: "switch", label: "Switch", detail: "forwards by MAC", wide: { x: 200, y: 215 }, narrow: { x: 150, y: 460 } },
  { id: "wlc", glyph: "controller", label: "WLAN controller", detail: "manages APs", wide: { x: 200, y: 330 }, narrow: { x: 268, y: 560 } },
  { id: "router", glyph: "router", label: "Router", detail: "forwards by IP", wide: { x: 330, y: 215 }, narrow: { x: 268, y: 460 } },
  { id: "firewall", glyph: "firewall", label: "Firewall", detail: "filters traffic", wide: { x: 450, y: 215 }, narrow: { x: 268, y: 352 } },
  { id: "modem", glyph: "modem", label: "Modem / ONT", detail: "provider's line", wide: { x: 545, y: 110 }, narrow: { x: 268, y: 254 } },
  { id: "inet", glyph: "cloud", label: "Internet", wide: { x: 683, y: 100 }, narrow: { x: 72, y: 254 } },
  { id: "lb", glyph: "balancer", label: "Load balancer", detail: "spreads traffic", wide: { x: 680, y: 250 }, narrow: { x: 170, y: 126 } },
  { id: "s1", glyph: "server", label: "Web server", wide: { x: 625, y: 345 }, narrow: { x: 70, y: 46 } },
  { id: "s2", glyph: "server", label: "Web server", wide: { x: 735, y: 345 }, narrow: { x: 270, y: 46 } },
];

const links: MapLink[] = [
  { from: "laptop", to: "ap", kind: "wireless" },
  { from: "ap", to: "switch" },
  { from: "pc", to: "switch" },
  { from: "wlc", to: "switch" },
  { from: "switch", to: "router" },
  { from: "router", to: "firewall" },
  { from: "firewall", to: "modem" },
  { from: "modem", to: "inet" },
  { from: "inet", to: "lb" },
  { from: "lb", to: "s1" },
  { from: "lb", to: "s2" },
];

const zones: MapZone[] = [
  { label: "Office", tone: "lan", wide: { x: 14, y: 14, w: 382, h: 384 }, narrow: { x: 8, y: 408, w: 324, h: 214 } },
  { label: "Internet", tone: "internet", wide: { x: 600, y: 14, w: 166, h: 150 }, narrow: { x: 8, y: 206, w: 132, h: 96 } },
  { label: "Data center", tone: "lan2", wide: { x: 580, y: 186, w: 196, h: 212 }, narrow: { x: 8, y: 8, w: 324, h: 188 } },
];

const out = ["switch", "router", "firewall", "modem", "inet", "lb"];
const flows: MapFlow[] = [
  { path: ["laptop", "ap", ...out, "s1"], roundTrip: true, speed: 200, color: COLORS.blue, label: "A request, shared between two servers", at: 0 },
  { path: ["inet", "modem", "firewall"], color: COLORS.red, label: "Unwanted traffic, blocked by the firewall", at: 3, drop: true },
  { path: ["pc", ...out, "s2"], roundTrip: true, speed: 200, color: COLORS.blue, label: "A request, shared between two servers", at: 5 },
];

export function DeviceRoles() {
  return (
    <NetworkMap
      title="What each device does"
      description="An office network with an access point, switch, WLAN controller, router, firewall and modem, connected through the internet to a load balancer in front of two web servers. Requests are shared between the servers, and unwanted traffic is blocked at the firewall."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      size={{ wide: [780, 410], narrow: [340, 632] }}
    />
  );
}
