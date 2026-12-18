"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// One Azure tenant signs people in; separate subscriptions hold the resources and receive the bills.
const nodes: MapNode[] = [
  { id: "admin", glyph: "laptop", label: "Admin", detail: "signs in", wide: { x: 80, y: 180 }, narrow: { x: 170, y: 62 } },
  { id: "entra", glyph: "controller", label: "Microsoft Entra ID", detail: "the tenant", wide: { x: 270, y: 180 }, narrow: { x: 170, y: 170 } },
  { id: "prod", glyph: "cloud", label: "Production", detail: "subscription", wide: { x: 560, y: 90 }, narrow: { x: 85, y: 300 } },
  { id: "dev", glyph: "cloud", label: "Development", detail: "subscription", wide: { x: 560, y: 270 }, narrow: { x: 255, y: 300 } },
  { id: "vm", glyph: "server", label: "Web VM", detail: "resource", wide: { x: 680, y: 90 }, narrow: { x: 85, y: 450 } },
  { id: "test", glyph: "server", label: "Test VM", detail: "resource", wide: { x: 680, y: 270 }, narrow: { x: 255, y: 450 } },
];

const links: MapLink[] = [
  { from: "admin", to: "entra" },
  { from: "entra", to: "prod" },
  { from: "entra", to: "dev" },
  { from: "prod", to: "vm" },
  { from: "dev", to: "test" },
];

const zones: MapZone[] = [
  { label: "Sign-in", tone: "lan", wide: { x: 14, y: 14, w: 330, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 230 } },
  { label: "Subscriptions", tone: "wan", wide: { x: 364, y: 14, w: 362, h: 332 }, narrow: { x: 8, y: 250, w: 324, h: 300 } },
];

const flows: MapFlow[] = [
  { path: ["admin", "entra"], roundTrip: true, color: COLORS.blue, label: "Tenant signs you in", at: 0 },
  { path: ["entra", "prod"], color: COLORS.green, label: "Tenant trusted by both subscriptions", at: 2.5 },
  { path: ["entra", "dev"], color: COLORS.green, label: "Tenant trusted by both subscriptions", at: 2.5 },
  { path: ["vm", "prod"], color: COLORS.amber, label: "Each subscription gets its own bill", at: 6, quiet: true },
  { path: ["test", "dev"], color: COLORS.amber, label: "Each subscription gets its own bill", at: 6.8, quiet: true },
];

const tags: MapTag[] = [
  { node: "entra", text: "users, groups, apps", place: "below", color: COLORS.blue, from: 0.5, to: 12 },
  { node: "prod", text: "own bill", place: "above", color: COLORS.amber, from: 7, to: 12 },
  { node: "dev", text: "own bill", place: "below", color: COLORS.amber, from: 7.8, to: 12 },
];

export function TenantSubscriptions() {
  return (
    <NetworkMap
      title="One tenant, several subscriptions"
      description="An administrator signs in to the Microsoft Entra ID tenant. Both the Production and Development subscriptions trust that one tenant for sign-in. Each subscription holds its own resources, a web virtual machine and a test virtual machine, and receives its own bill."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 360], narrow: [340, 560] }}
    />
  );
}
