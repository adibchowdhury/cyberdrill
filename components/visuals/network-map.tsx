"use client";

import { AnimatedFigure, COLORS, Cross, Device, INK, Label, Packet, pathLength, Pulse, Show, Tag, type LegendItem, type Point } from "@/components/visuals/anim";
import { type GlyphName } from "@/components/visuals/glyphs";

/*
 * NetworkMap: an animated picture of a network.
 *
 * Devices sit where they would on a whiteboard sketch, inside shaded zones,
 * joined by cables. Traffic glows as it moves along the cables, each kind in
 * its own colour, on a loop that repeats forever. Arrivals flash, dropped
 * packets end in a red cross, and small tags and tables can appear at set
 * times (an ARP cache filling in, "TTL 2", "time exceeded").
 *
 * Every node, zone and tag position has a `wide` layout for desktop and a
 * `narrow` layout for phones, in the matching viewBox.
 */

export type MapNode = {
  id: string;
  glyph: GlyphName;
  label: string;
  /** A short second line under the label, such as an IP address or the device's job. */
  detail?: string;
  /** Show the detail in a monospace font (addresses). */
  mono?: boolean;
  /** An invisible point on a cable, for a packet lost partway along it. */
  hidden?: boolean;
  wide: Point;
  narrow: Point;
};

export type MapLink = {
  from: string;
  to: string;
  kind?: "wireless" | "wan" | "fiber";
  /** A short label at the middle of the cable, such as "1 Gbps". */
  label?: string;
  /** Cable colour, for example the jacket colour of a cable category. */
  color?: string;
};

export type ZoneTone = "lan" | "lan2" | "internet" | "wan" | "closet";

export type MapZone = {
  label: string;
  tone: ZoneTone;
  wide: { x: number; y: number; w: number; h: number };
  narrow: { x: number; y: number; w: number; h: number };
};

export type MapFlow = {
  /** Device ids in order, from the sender to the receiver. */
  path: string[];
  color: string;
  /** Shown in the legend. Flows with the same label share one legend line. */
  label?: string;
  /** Seconds into the loop when the packet sets off. */
  at?: number;
  /** Come back the same way, as a reply. */
  roundTrip?: boolean;
  /** Viewbox units per second. Default 130. */
  speed?: number;
  /** The packet is dropped or refused at the last device. */
  drop?: boolean;
  /** A digit or short word inside the packet. */
  text?: string;
  /** Send several packets one after another. */
  count?: number;
  /** Seconds between packets when `count` is more than 1. */
  gap?: number;
  /** No flash when it arrives. */
  quiet?: boolean;
};

type Place = "above" | "below" | "left" | "right";

export type MapTag = {
  node: string;
  text: string;
  place?: Place;
  color?: string;
  mono?: boolean;
  /** Visible from this many seconds into the loop. */
  from?: number;
  to?: number;
  /** Nudge on desktop / phones. */
  shift?: Point;
  narrowShift?: Point;
  /** Draw only in one layout. */
  only?: "wide" | "narrow";
};

export type MapTable = {
  node: string;
  title: string;
  rows: { text: string; from?: number }[];
  place?: Place;
  width?: number;
  shift?: Point;
  narrowShift?: Point;
  /** Draw only in one layout. */
  only?: "wide" | "narrow";
};

const ZONES: Record<ZoneTone, { fill: string; stroke: string; text: string }> = {
  lan: { fill: "rgba(96,165,250,0.07)", stroke: "rgba(96,165,250,0.38)", text: "#93c5fd" },
  lan2: { fill: "rgba(74,222,128,0.06)", stroke: "rgba(74,222,128,0.38)", text: "#86efac" },
  internet: { fill: "rgba(192,132,252,0.07)", stroke: "rgba(192,132,252,0.38)", text: "#d8b4fe" },
  wan: { fill: "rgba(251,191,36,0.05)", stroke: "rgba(251,191,36,0.38)", text: "#fcd34d" },
  closet: { fill: "rgba(161,161,170,0.07)", stroke: "rgba(161,161,170,0.38)", text: "#d4d4d8" },
};

const SPEED = 130;
const REST = 1.2;

function placeAt(p: Point, place: Place, hasDetail: boolean) {
  if (place === "above") return { x: p.x, y: p.y - 31, anchor: "middle" as const };
  if (place === "left") return { x: p.x - 32, y: p.y + 4, anchor: "end" as const };
  if (place === "right") return { x: p.x + 32, y: p.y + 4, anchor: "start" as const };
  return { x: p.x, y: p.y + (hasDetail ? 66 : 54), anchor: "middle" as const };
}

/** Works out when each flow's packets leave and arrive, given the layout. */
function timeFlows(flows: MapFlow[], at: (id: string) => Point) {
  return flows.map((flow, index) => {
    const points = flow.path.map(at);
    const route = flow.roundTrip ? [...points, ...points.slice(0, -1).reverse()] : points;
    const travel = pathLength(route) / (flow.speed ?? SPEED);
    const start = flow.at ?? index * 1.1;
    const count = flow.count ?? 1;
    const gap = flow.gap ?? 0.35;
    return { flow, points, route, travel, start, count, gap, end: start + travel + (count - 1) * gap };
  });
}

export function NetworkMap({
  title,
  description,
  nodes,
  links,
  zones = [],
  flows,
  tags = [],
  tables = [],
  size,
  loop,
  legend,
}: {
  title: string;
  /** Read by screen readers: what the animation shows, in one or two sentences. */
  description: string;
  nodes: MapNode[];
  links: MapLink[];
  zones?: MapZone[];
  flows: MapFlow[];
  tags?: MapTag[];
  tables?: MapTable[];
  size: { wide: [number, number]; narrow: [number, number] };
  /** Seconds before the whole animation repeats. Default: when the last packet arrives, plus a pause. */
  loop?: number;
  /** Override the legend built from the flow labels. */
  legend?: LegendItem[];
}) {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  // Time every packet on the desktop layout, so the phone layout keeps the same schedule.
  const wideTimes = timeFlows(flows, (id) => byId.get(id)?.wide ?? { x: 0, y: 0 });
  const total = loop ?? Math.max(...wideTimes.map((t) => t.end)) + REST;
  const items = legend ?? flows.filter((flow) => flow.label).map((flow) => ({ color: flow.color, label: flow.label as string }));

  return (
    <AnimatedFigure title={title} description={description} legend={items} size={size} loop={total}>
      {(narrow) => {
        const at = (id: string) => {
          const node = byId.get(id);
          if (!node) return { x: 0, y: 0 };
          return narrow ? node.narrow : node.wide;
        };
        const times = timeFlows(flows, at).map((t, i) => ({ ...t, travel: wideTimes[i].travel }));
        return (
          <>
            {zones.map((zone) => {
              const r = narrow ? zone.narrow : zone.wide;
              const tone = ZONES[zone.tone];
              return (
                <g key={zone.label}>
                  <rect x={r.x} y={r.y} width={r.w} height={r.h} rx={16} fill={tone.fill} stroke={tone.stroke} strokeDasharray="5 5" />
                  <text x={r.x + 12} y={r.y + 20} fontSize={10.5} fontWeight={700} letterSpacing={1} fill={tone.text}>
                    {zone.label.toUpperCase()}
                  </text>
                </g>
              );
            })}

            {links.map((link) => {
              const a = at(link.from);
              const b = at(link.to);
              const style =
                link.kind === "wireless"
                  ? { stroke: INK.faint, width: 1.5, dash: "3 5", opacity: 0.8 }
                  : link.kind === "wan"
                    ? { stroke: "#d97706", width: 2.5, dash: "8 6", opacity: 0.8 }
                    : link.kind === "fiber"
                      ? { stroke: "#fb923c", width: 2.5, dash: undefined, opacity: 0.85 }
                      : { stroke: INK.faint, width: 2.5, dash: undefined, opacity: 0.6 };
              return (
                <line
                  key={`${link.from}-${link.to}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={link.color ?? style.stroke}
                  strokeOpacity={link.color ? 0.9 : style.opacity}
                  strokeWidth={style.width}
                  strokeDasharray={style.dash}
                  strokeLinecap="round"
                />
              );
            })}

            {links
              .filter((link) => link.label)
              .map((link) => {
                const a = at(link.from);
                const b = at(link.to);
                return (
                  <Label
                    key={`label-${link.from}-${link.to}`}
                    x={(a.x + b.x) / 2}
                    y={(a.y + b.y) / 2 - 7}
                    text={link.label as string}
                    size={10.5}
                    color={INK.muted}
                  />
                );
              })}

            {nodes
              .filter((node) => !node.hidden)
              .map((node) => {
                const { x, y } = narrow ? node.narrow : node.wide;
                return <Device key={node.id} x={x} y={y} glyph={node.glyph} label={node.label} detail={node.detail} mono={node.mono} />;
              })}

            {tables.filter((table) => !table.only || table.only === (narrow ? "narrow" : "wide")).map((table) => {
              const p = at(table.node);
              const width = table.width ?? 150;
              const height = 24 + table.rows.length * 17;
              const place = table.place ?? "right";
              const shift = (narrow ? table.narrowShift : table.shift) ?? { x: 0, y: 0 };
              const x = (place === "right" ? p.x + 34 : place === "left" ? p.x - 34 - width : p.x - width / 2) + shift.x;
              const y = (place === "above" ? p.y - 30 - height : place === "below" ? p.y + 58 : p.y - height / 2) + shift.y;
              return (
                <g key={`table-${table.node}-${table.title}`}>
                  <rect x={x} y={y} width={width} height={height} rx={8} fill={INK.page} stroke={INK.boxEdge} />
                  <text x={x + 10} y={y + 16} fontSize={10} fontWeight={700} letterSpacing={0.8} fill={INK.muted}>
                    {table.title.toUpperCase()}
                  </text>
                  {table.rows.map((row, i) => (
                    <Show key={row.text} from={row.from ?? 0} to={total}>
                      <text x={x + 10} y={y + 34 + i * 17} fontSize={11} fill={INK.text} style={{ fontFamily: "var(--font-mono)" }}>
                        {row.text}
                      </text>
                    </Show>
                  ))}
                </g>
              );
            })}

            {times.map((t, index) => {
              const color = t.flow.color;
              const last = t.points[t.points.length - 1];
              const first = t.points[0];
              const arrive = t.start + t.travel + (t.count - 1) * t.gap;
              return (
                <g key={`flow-${index}`}>
                  {Array.from({ length: t.count }, (_, n) => {
                    const start = t.start + n * t.gap;
                    return <Packet key={n} points={t.route} from={start} to={start + t.travel} color={color} text={t.flow.text} />;
                  })}
                  {t.flow.drop ? (
                    <Cross x={last.x + 22} y={last.y - 20} at={arrive} />
                  ) : t.flow.quiet ? null : t.flow.roundTrip ? (
                    <>
                      <Pulse x={last.x} y={last.y} at={t.start + t.travel / 2} color={color} />
                      <Pulse x={first.x} y={first.y} at={arrive} color={color} />
                    </>
                  ) : (
                    <Pulse x={last.x} y={last.y} at={arrive} color={color} />
                  )}
                </g>
              );
            })}

            {tags.map((tag, i) => {
              if (tag.only && tag.only !== (narrow ? "narrow" : "wide")) return null;
              const node = byId.get(tag.node);
              const spot = placeAt(at(tag.node), tag.place ?? "above", Boolean(node?.detail));
              const shift = (narrow ? tag.narrowShift : tag.shift) ?? { x: 0, y: 0 };
              return (
                <Show key={`tag-${i}`} from={tag.from ?? 0} to={tag.to ?? total}>
                  <Tag x={spot.x + shift.x} y={spot.y + shift.y} text={tag.text} color={tag.color ?? INK.muted} anchor={spot.anchor} mono={tag.mono} />
                </Show>
              );
            })}
          </>
        );
      }}
    </AnimatedFigure>
  );
}

export { COLORS };
