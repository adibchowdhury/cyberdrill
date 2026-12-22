"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Delegation grants one group one narrow right on one OU. A help desk member can reset a password in the Staff OU; the same request against an account in the Admins OU is refused because the ACL there does not list the group.
const nodes: MapNode[] = [
  { id: "tech", glyph: "laptop", label: "Help desk tech", detail: "GG-HelpDesk", wide: { x: 85, y: 205 }, narrow: { x: 80, y: 60 } },
  { id: "dc", glyph: "server", label: "HL-DC01", detail: "Checks the OU's ACL", wide: { x: 330, y: 205 }, narrow: { x: 80, y: 240 } },
  { id: "staff", glyph: "host", label: "Staff user", detail: "asilva", wide: { x: 590, y: 95 }, narrow: { x: 250, y: 160 } },
  { id: "admin", glyph: "host", label: "Domain admin", detail: "adm-pmoore", wide: { x: 590, y: 315 }, narrow: { x: 250, y: 380 } },
];

const links: MapLink[] = [
  { from: "tech", to: "dc" },
  { from: "dc", to: "staff" },
  { from: "dc", to: "admin" },
];

const zones: MapZone[] = [
  { label: "OU=Staff", tone: "lan", wide: { x: 470, y: 30, w: 240, h: 130 }, narrow: { x: 170, y: 100, w: 166, h: 130 } },
  { label: "OU=Admins", tone: "lan2", wide: { x: 470, y: 250, w: 240, h: 130 }, narrow: { x: 170, y: 320, w: 166, h: 130 } },
];

const flows: MapFlow[] = [
  { path: ["tech", "dc", "staff"], color: COLORS.blue, label: "Reset password in Staff (delegated)", at: 0.5, speed: 170, roundTrip: true, text: "pw" },
  { path: ["tech", "dc", "admin"], color: COLORS.red, label: "Reset password in Admins (not delegated)", at: 8, speed: 170, drop: true, text: "pw" },
];

const tags: MapTag[] = [
  { node: "dc", text: "ACL lists GG-HelpDesk", color: COLORS.green, place: "above", from: 3.5, to: 6.5 },
  { node: "staff", text: "Password reset", color: COLORS.green, place: "below", from: 5, to: 7.5 },
  { node: "dc", text: "ACL has no entry", color: COLORS.red, place: "above", from: 10.5, to: 14 },
  { node: "admin", text: "Access denied", color: COLORS.red, place: "above", from: 12, to: 14.5 },
];

export function AdDelegatedReset() {
  return (
    <NetworkMap
      title="Delegation: a narrow right on one OU"
      description="A help desk technician in the GG-HelpDesk group asks a domain controller to reset a password. For a user in the Staff OU, whose access control list was delegated to the group, the reset succeeds. The same request for an administrator in the Admins OU is refused, because that OU's list has no entry for the group."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={16}
      size={{ wide: [724, 410], narrow: [340, 475] }}
    />
  );
}
