"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A caller who sounds like a director asks the help desk for a password reset. The help desk does not trust the
// caller ID: it looks up the number on record, calls the real employee back, hears "that was not me", and
// declines the reset.
const nodes: MapNode[] = [
  { id: "caller", glyph: "cloud", label: "Unknown caller", detail: "spoofed caller ID", wide: { x: 110, y: 90 }, narrow: { x: 100, y: 58 } },
  { id: "helpdesk", glyph: "laptop", label: "Help desk", detail: "verify first", wide: { x: 450, y: 110 }, narrow: { x: 100, y: 196 } },
  { id: "directory", glyph: "server", label: "Staff directory", detail: "number on record", wide: { x: 620, y: 110 }, narrow: { x: 262, y: 196 } },
  { id: "accounts", glyph: "server", label: "Account system", detail: "password resets", wide: { x: 540, y: 262 }, narrow: { x: 262, y: 266 } },
  { id: "employee", glyph: "phone", label: "Real employee", detail: "number on record", wide: { x: 150, y: 262 }, narrow: { x: 100, y: 392 } },
];

const links: MapLink[] = [
  { from: "caller", to: "helpdesk", kind: "wan" },
  { from: "helpdesk", to: "directory" },
  { from: "helpdesk", to: "accounts" },
  { from: "helpdesk", to: "employee", kind: "wireless" },
];

const zones: MapZone[] = [
  { label: "Outside", tone: "internet", wide: { x: 14, y: 14, w: 230, h: 146 }, narrow: { x: 8, y: 8, w: 324, h: 100 } },
  { label: "Employee", tone: "lan2", wide: { x: 14, y: 190, w: 290, h: 156 }, narrow: { x: 8, y: 318, w: 324, h: 214 } },
  { label: "Company", tone: "lan", wide: { x: 350, y: 14, w: 336, h: 332 }, narrow: { x: 8, y: 122, w: 324, h: 182 } },
];

const request = { color: COLORS.blue, label: "Reset request by phone" };
const lookup = { color: COLORS.amber, label: "Look up number on record" };
const callback = { color: COLORS.green, label: "Call-back to the real employee" };
const declined = { color: COLORS.red, label: "Not me: reset declined" };

const flows: MapFlow[] = [
  { path: ["caller", "helpdesk"], at: 0, speed: 220, ...request },
  { path: ["helpdesk", "directory"], at: 2.4, speed: 220, roundTrip: true, ...lookup },
  { path: ["helpdesk", "employee"], at: 5.6, speed: 220, ...callback },
  { path: ["employee", "helpdesk"], at: 8, speed: 220, ...declined },
  { path: ["helpdesk", "accounts"], at: 10.4, speed: 220, drop: true, ...declined },
];

const tags: MapTag[] = [
  { node: "caller", text: "Urgent, from the director", color: COLORS.orange, place: "right", from: 0.6, to: 12.8, narrowShift: { x: 0, y: 0 } },
  { node: "employee", text: "I did not call", color: COLORS.red, place: "above", from: 8.6, to: 12.8, narrowShift: { x: 0, y: 0 } },
];

export function CallbackVerification() {
  return (
    <NetworkMap
      title="Verification: call back on the number on record"
      description="A caller with a spoofed caller ID asks the help desk to reset a director's password. The help desk looks up the number on record in the staff directory, calls the real employee back, and the employee says they did not call. The reset is declined before it reaches the account system."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={13.6}
      size={{ wide: [700, 360], narrow: [340, 540] }}
    />
  );
}
