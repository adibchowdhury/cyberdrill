"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// The same stolen-account attack against two accounts: the standard account is limited, the admin account is not.
const nodes: MapNode[] = [
  { id: "std", glyph: "laptop", label: "Standard user", detail: "compromised", wide: { x: 90, y: 90 }, narrow: { x: 62, y: 60 } },
  { id: "adm", glyph: "laptop", label: "Admin account", detail: "compromised", wide: { x: 90, y: 270 }, narrow: { x: 62, y: 300 } },
  { id: "switch", glyph: "switch", label: "Switch", wide: { x: 290, y: 180 }, narrow: { x: 170, y: 180 } },
  { id: "files", glyph: "server", label: "Team files", detail: "read and write", wide: { x: 520, y: 70 }, narrow: { x: 278, y: 60 } },
  { id: "config", glyph: "server", label: "System settings", detail: "admins only", wide: { x: 520, y: 290 }, narrow: { x: 278, y: 300 } },
];

const links: MapLink[] = [
  { from: "std", to: "switch" },
  { from: "adm", to: "switch" },
  { from: "switch", to: "files" },
  { from: "switch", to: "config" },
];

const zones: MapZone[] = [
  { label: "Two accounts, same attacker", tone: "lan", wide: { x: 14, y: 14, w: 674, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 524 } },
];

const allowed = { color: COLORS.green, label: "Allowed by the account's rights" };
const denied = { color: COLORS.red, label: "Denied: no privilege" };
const abused = { color: COLORS.orange, label: "Admin rights abused" };

const flows: MapFlow[] = [
  { path: ["std", "switch", "files"], at: 0, speed: 150, ...allowed },
  { path: ["std", "switch", "config"], at: 3.5, drop: true, speed: 150, ...denied },
  { path: ["adm", "switch", "config"], at: 8, speed: 150, ...abused },
];

const tags: MapTag[] = [
  { node: "config", text: "Access denied", color: COLORS.red, place: "above", from: 5.5, to: 8, narrowShift: { x: 0, y: 0 } },
  { node: "config", text: "Settings changed", color: COLORS.orange, place: "above", from: 10.5, to: 14, narrowShift: { x: 0, y: 0 } },
  { node: "std", text: "Damage limited", color: COLORS.green, place: "below", from: 6, to: 14, narrowShift: { x: 0, y: 0 } },
];

export function LeastPrivilege() {
  return (
    <NetworkMap
      title="Least privilege: the same attacker, two different accounts"
      description="An attacker controls two accounts. With the standard user account they can reach the team files they are allowed to use, but the request to change system settings is denied. With the administrator account the same request succeeds and the settings are changed, so the damage is much larger."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={14.5}
      size={{ wide: [700, 360], narrow: [340, 540] }}
    />
  );
}
