"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Getting help: apropos searches a summary index, man opens the full page in a pager.
const nodes: MapNode[] = [
  { id: "terminal", glyph: "laptop", label: "Terminal", detail: "you type", wide: { x: 70, y: 180 }, narrow: { x: 170, y: 60 } },
  { id: "index", glyph: "server", label: "Summary index", detail: "one line per page", wide: { x: 330, y: 90 }, narrow: { x: 85, y: 210 } },
  { id: "pages", glyph: "server", label: "Manual pages", detail: "/usr/share/man", wide: { x: 330, y: 270 }, narrow: { x: 255, y: 210 } },
  { id: "pager", glyph: "host", label: "Pager", detail: "less", wide: { x: 610, y: 270 }, narrow: { x: 255, y: 380 } },
];

const links: MapLink[] = [
  { from: "terminal", to: "index" },
  { from: "terminal", to: "pages" },
  { from: "pages", to: "pager" },
];

const zones: MapZone[] = [
  { label: "Your session", tone: "lan", wide: { x: 14, y: 14, w: 120, h: 332 }, narrow: { x: 8, y: 8, w: 324, h: 130 } },
  { label: "Documentation on the server", tone: "lan2", wide: { x: 200, y: 14, w: 526, h: 332 }, narrow: { x: 8, y: 152, w: 324, h: 360 } },
];

const flows: MapFlow[] = [
  { path: ["terminal", "index"], roundTrip: true, color: COLORS.amber, label: "apropos: find a command by topic", at: 0, speed: 150 },
  { path: ["terminal", "pages", "pager"], color: COLORS.green, label: "man: read the full page", at: 5, speed: 150 },
];

const tags: MapTag[] = [
  { node: "index", text: "matching names", place: "above", color: COLORS.amber, from: 2.5, to: 5 },
  { node: "pager", text: "q to quit", place: "above", color: COLORS.green, from: 8, to: 12 },
];

export function ManPageLookup() {
  return (
    <NetworkMap
      title="Finding and reading a manual page"
      description="A search with apropos goes from the terminal to a summary index and returns matching command names. Opening a page with man fetches the full text from the manual pages and shows it in a pager."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      size={{ wide: [740, 360], narrow: [340, 520] }}
    />
  );
}
