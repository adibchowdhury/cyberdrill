"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows module 61, lesson 1: an ordinary user requests service tickets, copies them off the network and guesses
// the password offline. A weak service-account password falls; a gMSA's long random password does not.
const nodes: MapNode[] = [
  { id: "pc", glyph: "laptop", label: "Ordinary user", detail: "any domain account", wide: { x: 105, y: 215 }, narrow: { x: 85, y: 70 } },
  { id: "dc", glyph: "server", label: "Domain controller", detail: "issues service tickets", wide: { x: 370, y: 130 }, narrow: { x: 85, y: 215 } },
  { id: "rig", glyph: "host", label: "Cracking rig", detail: "offline guessing", wide: { x: 625, y: 290 }, narrow: { x: 245, y: 390 } },
];

const links: MapLink[] = [
  { from: "pc", to: "dc" },
  { from: "pc", to: "rig", kind: "wan", label: "ticket leaves the network" },
];

const zones: MapZone[] = [
  { label: "Corporate domain", tone: "lan", wide: { x: 14, y: 14, w: 500, h: 392 }, narrow: { x: 8, y: 8, w: 324, h: 330 } },
  { label: "Attacker's machine", tone: "internet", wide: { x: 530, y: 190, w: 196, h: 216 }, narrow: { x: 160, y: 345, w: 172, h: 145 } },
];

const flows: MapFlow[] = [
  { path: ["pc", "dc"], at: 0.5, speed: 150, text: "1", color: COLORS.amber, label: "Ticket request for a service" },
  { path: ["dc", "pc"], at: 3, speed: 150, text: "2", color: COLORS.green, label: "Service ticket (needs no password)" },
  { path: ["pc", "rig"], at: 5.5, speed: 150, text: "T", color: COLORS.violet, label: "Ticket copied out for guessing" },
  { path: ["pc", "dc"], at: 12.5, speed: 150, text: "1", color: COLORS.amber, label: "Ticket request for a service" },
  { path: ["dc", "pc"], at: 15, speed: 150, text: "2", color: COLORS.green, label: "Service ticket (needs no password)" },
  { path: ["pc", "rig"], at: 17.5, speed: 150, text: "T", color: COLORS.violet, label: "Ticket copied out for guessing" },
];

const tags: MapTag[] = [
  { node: "dc", text: "svc-sql: weak password", color: COLORS.amber, place: "above", from: 0, to: 12 },
  { node: "dc", text: "gMSA: long random password", color: COLORS.green, place: "above", from: 12.2, to: 24 },
  { node: "rig", text: "guessing offline", color: COLORS.violet, place: "above", from: 7.5, to: 10 },
  { node: "rig", text: "Cracked", mono: true, color: COLORS.red, place: "below", from: 10.2, to: 12 },
  { node: "rig", text: "guessing offline", color: COLORS.violet, place: "above", from: 19.5, to: 22 },
  { node: "rig", text: "Not crackable", color: COLORS.green, place: "below", from: 22, to: 24 },
];

export function KerberoastGmsa() {
  return (
    <NetworkMap
      title="Kerberoasting and the gMSA defence"
      description="An ordinary domain user asks the domain controller for a service ticket. The ticket is copied out of the network to an attacker's machine that guesses the password offline. For a service account with a weak password the guess succeeds. For a group managed service account with a long random password the same attempt fails."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={24}
      size={{ wide: [740, 420], narrow: [340, 500] }}
    />
  );
}
