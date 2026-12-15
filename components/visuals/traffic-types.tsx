"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag } from "@/components/visuals/network-map";

// Unicast to one, broadcast to all, multicast to the members of a group.
const nodes: MapNode[] = [
  { id: "src", glyph: "server", label: "Sender", wide: { x: 90, y: 170 }, narrow: { x: 170, y: 52 } },
  { id: "switch", glyph: "switch", label: "Switch", wide: { x: 290, y: 170 }, narrow: { x: 170, y: 170 } },
  { id: "h1", glyph: "host", label: "PC 1", detail: "in the group", wide: { x: 500, y: 50 }, narrow: { x: 46, y: 310 } },
  { id: "h2", glyph: "laptop", label: "PC 2", wide: { x: 600, y: 130 }, narrow: { x: 128, y: 310 } },
  { id: "h3", glyph: "host", label: "PC 3", detail: "in the group", wide: { x: 600, y: 230 }, narrow: { x: 212, y: 310 } },
  { id: "h4", glyph: "printer", label: "Printer", wide: { x: 500, y: 300 }, narrow: { x: 294, y: 310 } },
];

const links: MapLink[] = [{ from: "src", to: "switch" }, ...["h1", "h2", "h3", "h4"].map((id) => ({ from: "switch", to: id }))];

const unicast = { color: COLORS.blue, label: "Unicast: one receiver" };
const broadcast = { color: COLORS.amber, label: "Broadcast: every device" };
const multicast = { color: COLORS.pink, label: "Multicast: only the group" };

const flows: MapFlow[] = [
  { path: ["src", "switch", "h2"], at: 0, ...unicast },
  { path: ["src", "switch"], at: 3.4, quiet: true, ...broadcast },
  ...["h1", "h2", "h3", "h4"].map((id) => ({ path: ["switch", id], at: 4.94, ...broadcast })),
  { path: ["src", "switch"], at: 7.4, quiet: true, ...multicast },
  ...["h1", "h3"].map((id) => ({ path: ["switch", id], at: 8.94, ...multicast })),
];

const tags: MapTag[] = [
  { node: "src", text: "to 10.0.10.21", mono: true, color: COLORS.blue, place: "above", from: 0, to: 3.2 },
  { node: "src", text: "to 255.255.255.255", mono: true, color: COLORS.amber, place: "above", from: 3.4, to: 7.2 },
  { node: "src", text: "to group 239.1.1.1", mono: true, color: COLORS.pink, place: "above", from: 7.4, to: 11.4 },
];

export function TrafficTypes() {
  return (
    <NetworkMap
      title="Unicast, broadcast and multicast"
      description="A sender on a switch. A unicast packet goes to one PC. A broadcast to 255.255.255.255 goes to every device on the subnet. A multicast to the group 239.1.1.1 goes only to the two PCs that joined the group."
      nodes={nodes}
      links={links}
      flows={flows}
      tags={tags}
      loop={12}
      size={{ wide: [700, 360], narrow: [340, 380] }}
    />
  );
}
