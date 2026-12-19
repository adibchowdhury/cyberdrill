"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A VM with a managed identity gets a token from the local instance metadata endpoint (which asks Microsoft Entra ID),
// then presents the token to Key Vault. No password, key or connection string appears anywhere.
const nodes: MapNode[] = [
  { id: "vm", glyph: "server", label: "VM", detail: "managed identity on", wide: { x: 110, y: 100 }, narrow: { x: 170, y: 70 } },
  { id: "imds", glyph: "controller", label: "Instance metadata", detail: "local to the VM", wide: { x: 110, y: 250 }, narrow: { x: 170, y: 195 } },
  { id: "entra", glyph: "cloud", label: "Microsoft Entra ID", wide: { x: 400, y: 250 }, narrow: { x: 170, y: 335 } },
  { id: "kv", glyph: "firewall", label: "Key Vault", detail: "role: Secrets User", wide: { x: 640, y: 100 }, narrow: { x: 170, y: 470 } },
];

const links: MapLink[] = [
  { from: "vm", to: "imds" },
  { from: "imds", to: "entra", kind: "fiber" },
  { from: "vm", to: "kv", kind: "fiber" },
];

const zones: MapZone[] = [
  { label: "Azure virtual machine", tone: "lan", wide: { x: 12, y: 8, w: 200, h: 340 }, narrow: { x: 8, y: 6, w: 324, h: 250 } },
  { label: "Identity platform", tone: "internet", wide: { x: 300, y: 170, w: 200, h: 178 }, narrow: { x: 8, y: 270, w: 324, h: 130 } },
  { label: "Azure service", tone: "wan", wide: { x: 538, y: 8, w: 200, h: 180 }, narrow: { x: 8, y: 414, w: 324, h: 120 } },
];

const flows: MapFlow[] = [
  { path: ["vm", "imds"], at: 0, color: COLORS.blue, label: "1 Ask for a token", speed: 110 },
  { path: ["imds", "entra"], roundTrip: true, at: 1.6, color: COLORS.violet, label: "2 Entra checks the identity", speed: 110 },
  { path: ["imds", "vm"], at: 5.2, color: COLORS.green, label: "3 Short-lived token returns", speed: 110, text: "T" },
  { path: ["vm", "kv"], roundTrip: true, at: 7, color: COLORS.amber, label: "4 Call with the token", speed: 110, text: "T" },
];

const tags: MapTag[] = [
  { node: "kv", text: "Token valid: secret returned", place: "below", color: COLORS.green, from: 9.5, to: 13, narrowShift: { x: 0, y: -4 } },
  { node: "vm", text: "No secret stored", place: "above", color: COLORS.green, from: 0, to: 13 },
];

export function ManagedIdentityToken() {
  return (
    <NetworkMap
      title="How a managed identity gets a token"
      description="A virtual machine with a managed identity asks the local instance metadata endpoint for a token. Microsoft Entra ID verifies the identity and a short-lived token comes back. The VM presents the token to Key Vault, which checks the role assignment and returns the secret. No password, key or connection string is stored anywhere."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={13.5}
      size={{ wide: [750, 360], narrow: [340, 545] }}
    />
  );
}
