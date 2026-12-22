import type { ReactNode } from "react";
import { TILE_H, TILE_W, boxFaces, depth, points, project, shade } from "@/lib/scenes/iso";
import type { Placements, SceneBox, SceneItem, SceneSlot, SceneSpec } from "@/lib/scenes/types";

/**
 * Draws a scene as an angled "dollhouse" in SVG. Pure and presentational, so it can also be rendered to a
 * static string for a report. The learner's actions come back through `onBox` and `onSlot`; drag and drop is
 * handled by the parent, which finds the slot under the pointer through the `data-slot-id` attribute.
 */
export type IsoSceneProps = {
  spec: SceneSpec;
  items: SceneItem[];
  placements: Placements;
  /** Interactive and static modes: static draws no buttons, for the report. */
  interactive?: boolean;
  selectedBox?: string | null;
  inspected?: string[];
  /** Per box id, a marker such as a flag drawn above it. */
  marks?: Record<string, { color: string; text: string }>;
  /** Slot ids that take the item being held, so they can glow. */
  validSlots?: string[];
  /** The id of the item picked up for keyboard placement. */
  armedItem?: string | null;
  /** Extra things drawn under the objects (view cones, for example). */
  underlay?: ReactNode;
  /** Slot ids hidden from the picture when empty (the report). */
  hideEmptySlots?: boolean;
  onBox?: (id: string) => void;
  onSlot?: (id: string) => void;
  label?: string;
};

const PAD = 40;
const slotLabelWidth = (label: string) => label.replace(": property tag", "").length * 5.6 + 16;
const TOP = 125;

export function sceneSize(spec: SceneSpec) {
  const width = (spec.cols + spec.rows) * (TILE_W / 2) + PAD * 2;
  const height = (spec.cols + spec.rows) * (TILE_H / 2) + TOP + PAD;
  return { width, height, ox: spec.rows * (TILE_W / 2) + PAD, oy: TOP };
}

function Poly({ pts, fill, stroke = "rgb(15 23 42 / 25%)" }: { pts: ReturnType<typeof boxFaces>["top"]; fill: string; stroke?: string }) {
  return <polygon points={points(pts)} fill={fill} stroke={stroke} strokeWidth={0.8} strokeLinejoin="round" />;
}

function Solid({ box, dim = false }: { box: SceneBox; dim?: boolean }) {
  const faces = boxFaces(box.x, box.y, box.w, box.d, box.h, box.z ?? 0);
  const c = box.color;
  return (
    <g opacity={dim ? 0.6 : 1}>
      <Poly pts={faces.left} fill={shade(c, -0.18)} />
      <Poly pts={faces.right} fill={shade(c, -0.36)} />
      <Poly pts={faces.top} fill={shade(c, 0.12)} />
      <Decor box={box} />
    </g>
  );
}

/** Small details that make each kind of object read as what it is. */
function Decor({ box }: { box: SceneBox }) {
  const z0 = box.z ?? 0;
  const at = (fx: number, fy: number, z: number) => project(box.x + box.w * fx, box.y + box.d * fy, z0 + z);
  const line = (a: ReturnType<typeof project>, b: ReturnType<typeof project>, stroke: string, width = 1.2) => <line x1={a.sx} y1={a.sy} x2={b.sx} y2={b.sy} stroke={stroke} strokeWidth={width} strokeLinecap="round" />;
  switch (box.kind) {
    case "cabinet":
      return (
        <g>
          {[0.25, 0.5, 0.75].map((f) => (
            <g key={f}>
              {line(at(0.05, 1, box.h * f), at(0.95, 1, box.h * f), "rgb(15 23 42 / 55%)")}
              {line(at(0.4, 1, box.h * f - 0.12), at(0.6, 1, box.h * f - 0.12), "#e2e8f0", 2)}
            </g>
          ))}
        </g>
      );
    case "rack":
      return (
        <g>
          {[0.2, 0.34, 0.48, 0.62, 0.76, 0.9].map((f, index) => (
            <g key={f}>
              {line(at(0.08, 1, box.h * f), at(0.92, 1, box.h * f), "#475569", 2.4)}
              <circle cx={at(0.8, 1, box.h * f + 0.03).sx} cy={at(0.8, 1, box.h * f + 0.03).sy} r={1.6} fill={index % 3 === 0 ? "#f59e0b" : "#22c55e"} />
            </g>
          ))}
        </g>
      );
    case "pc": {
      const a = at(0.1, 1, 0.08);
      const b = at(0.9, 1, 0.08);
      const c = at(0.9, 1, box.h - 0.04);
      const d = at(0.1, 1, box.h - 0.04);
      return <polygon points={points([a, b, c, d])} fill="#7dd3fc" opacity={0.85} />;
    }
    case "door": {
      const knob = at(0.5, 0.78, 1.0);
      return <circle cx={knob.sx} cy={knob.sy} r={2.4} fill="#fbbf24" />;
    }
    case "router": {
      return (
        <g>
          {[0.2, 0.4, 0.6].map((f) => (
            <circle key={f} cx={at(f, 1, 0.3).sx} cy={at(f, 1, 0.3).sy} r={1.8} fill="#22c55e" />
          ))}
          {line(at(0.85, 0.5, box.h), at(0.85, 0.5, box.h + 0.45), "#0f172a", 2)}
        </g>
      );
    }
    case "person": {
      const head = at(0.5, 0.5, box.h + 0.18);
      return (
        <g>
          <circle cx={head.sx} cy={head.sy} r={8} fill="#fcd9b6" stroke="rgb(15 23 42 / 40%)" />
          <rect x={head.sx - 8} y={head.sy - 12} width={16} height={6} rx={3} fill="#f59e0b" />
        </g>
      );
    }
    case "plant": {
      const top = at(0.5, 0.5, box.h);
      return (
        <g>
          <ellipse cx={top.sx - 7} cy={top.sy - 8} rx={9} ry={14} fill="#22c55e" transform={`rotate(-25 ${top.sx - 7} ${top.sy - 8})`} />
          <ellipse cx={top.sx + 7} cy={top.sy - 9} rx={9} ry={14} fill="#16a34a" transform={`rotate(25 ${top.sx + 7} ${top.sy - 9})`} />
          <ellipse cx={top.sx} cy={top.sy - 14} rx={8} ry={14} fill="#4ade80" />
        </g>
      );
    }
    case "board": {
      const a = at(0.08, 1, 0.12);
      return <circle cx={a.sx} cy={a.sy} r={2} fill="#dc2626" />;
    }
    default:
      return null;
  }
}

function Marker({ box, mark }: { box: SceneBox; mark: { color: string; text: string } }) {
  const p = project(box.x + box.w / 2, box.y + box.d + 0.55, (box.z ?? 0) + 0.05);
  return (
    <g pointerEvents="none">
      <rect x={p.sx - 34} y={p.sy - 12} width={68} height={18} rx={9} fill={mark.color} />
      <text x={p.sx} y={p.sy + 1} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#fff">
        {mark.text}
      </text>
    </g>
  );
}

function SlotPlate({
  slot,
  occupants,
  glow,
  armed,
  interactive,
  onSlot,
}: {
  slot: SceneSlot;
  occupants: SceneItem[];
  glow: boolean;
  armed: boolean;
  interactive: boolean;
  onSlot?: (id: string) => void;
}) {
  const p = project(slot.x, slot.y, slot.z);
  const cap = slot.capacity ?? 1;
  const filled = occupants.length > 0;
  const open = filled || glow;
  const slots = filled ? Math.max(occupants.length, 1) : cap;
  const w = open ? 20 + slots * 22 : 24;
  const h = open ? 26 : 24;
  const name = `${slot.accepts.includes("tag") ? "Tag spot" : "Safeguard spot"}: ${slot.label.replace(": property tag", "")}${filled ? `, holds ${occupants.map((o) => o.label).join(" and ")}` : ", empty"}`;
  if (!interactive && !filled) return null;
  return (
    <g
      data-slot-id={interactive ? slot.id : undefined}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? name : undefined}
      aria-describedby={undefined}
      onClick={interactive ? () => onSlot?.(slot.id) : undefined}
      onKeyDown={
        interactive
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onSlot?.(slot.id);
              }
            }
          : undefined
      }
      className={interactive ? "iso-hit" : undefined}
      transform={`translate(${p.sx} ${p.sy})`}
    >
      <title>{name}</title>
      <line x1={0} y1={h / 2} x2={0} y2={h / 2 + 10} stroke="rgb(15 23 42 / 35%)" strokeDasharray="2 2" />
      <rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        rx={open ? 7 : 12}
        fill={filled ? "#f8fafc" : glow ? "rgb(37 99 235 / 18%)" : "rgb(248 250 252 / 70%)"}
        stroke={glow || armed ? "#2563eb" : "rgb(15 23 42 / 45%)"}
        strokeWidth={glow || armed ? 2.4 : 1.2}
        strokeDasharray={filled ? undefined : "4 3"}
      />
      {glow && !filled ? (
        <g pointerEvents="none">
          <rect x={-slotLabelWidth(slot.label) / 2} y={h / 2 + 4} width={slotLabelWidth(slot.label)} height={16} rx={8} fill="#0f172a" />
          <text x={0} y={h / 2 + 15.5} textAnchor="middle" fontSize={10} fontWeight={600} fill="#fff">
            {slot.label.replace(": property tag", "")}
          </text>
        </g>
      ) : null}
      {filled ? (
        occupants.map((item, index) => {
          const x = slots === 1 ? -17 : -w / 2 + 3 + index * 22;
          const bw = slots === 1 ? 34 : 20;
          return (
            <g key={item.id}>
              <rect x={x} y={-10} width={bw} height={20} rx={5} fill={item.color} />
              <text x={x + bw / 2} y={3.5} textAnchor="middle" fontSize={item.glyph.length > 2 ? 7.5 : 9.5} fontWeight={700} fill="#fff">
                {item.glyph}
              </text>
            </g>
          );
        })
      ) : (
        <text x={0} y={open ? 4 : 4.5} textAnchor="middle" fontSize={13} fill="rgb(15 23 42 / 65%)" fontWeight={700}>
          +
        </text>
      )}
    </g>
  );
}

export function IsoScene({ spec, items, placements, interactive = true, selectedBox, inspected = [], marks = {}, validSlots = [], armedItem, underlay, onBox, onSlot, label = "Office scene" }: IsoSceneProps) {
  const { width, height, ox, oy } = sceneSize(spec);
  const rows = spec.rows;
  const cols = spec.cols;
  const wallH = spec.wallHeight;
  const itemById = new Map(items.map((item) => [item.id, item]));
  const boxes = [...spec.boxes].sort((a, b) => depth(a.x, a.y, a.w, a.d) + (a.z ?? 0) * 2 - (depth(b.x, b.y, b.w, b.d) + (b.z ?? 0) * 2));
  const occupantsOf = (slotId: string) =>
    Object.entries(placements)
      .filter(([, at]) => at === slotId)
      .map(([id]) => itemById.get(id))
      .filter((item): item is SceneItem => !!item);
  const wallLeft = [project(0, 0, 0), project(0, rows, 0), project(0, rows, wallH), project(0, 0, wallH)];
  const wallBack = [project(0, 0, 0), project(cols, 0, 0), project(cols, 0, wallH), project(0, 0, wallH)];
  const floorEdge = [project(0, 0), project(cols, 0), project(cols, rows), project(0, rows)];

  return (
    <svg viewBox={`0 0 ${width} ${height}`} role="group" aria-label={label} className="h-auto w-full select-none" xmlns="http://www.w3.org/2000/svg">
      <g transform={`translate(${ox} ${oy})`}>
        <polygon points={points(wallBack)} fill="#cbd5e1" stroke="rgb(15 23 42 / 30%)" />
        <polygon points={points(wallLeft)} fill="#b6c2d2" stroke="rgb(15 23 42 / 30%)" />
        <polygon points={points(floorEdge)} fill="#f1f5f9" stroke="rgb(15 23 42 / 40%)" strokeWidth={1.4} />
        {spec.rooms.map((room) => {
          const corners = [project(room.x, room.y), project(room.x + room.w, room.y), project(room.x + room.w, room.y + room.d), project(room.x, room.y + room.d)];
          return (
            <g key={room.id}>
              <polygon points={points(corners)} fill={room.color} stroke="rgb(15 23 42 / 25%)" />
            </g>
          );
        })}
        {underlay}
        {boxes.map((box) => {
          const mark = marks[box.id];
          const selected = selectedBox === box.id;
          const body = (
            <>
              <Solid box={box} />
              {selected ? <polygon points={points(boxFaces(box.x, box.y, box.w, box.d, box.h, box.z ?? 0).top)} fill="none" stroke="#2563eb" strokeWidth={3} /> : null}
              {mark ? <Marker box={box} mark={mark} /> : null}
            </>
          );
          if (!box.interactive || !interactive) return <g key={box.id}>{body}</g>;
          const seen = inspected.includes(box.id);
          return (
            <g
              key={box.id}
              role="button"
              tabIndex={0}
              aria-label={`${box.label}${seen ? ", read" : ", not yet read"}`}
              aria-pressed={selected}
              className="iso-hit"
              onClick={() => onBox?.(box.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onBox?.(box.id);
                }
              }}
            >
              {body}
              {!seen ? <circle cx={project(box.x + box.w / 2, box.y + box.d / 2, (box.z ?? 0) + box.h + 0.35).sx} cy={project(box.x + box.w / 2, box.y + box.d / 2, (box.z ?? 0) + box.h + 0.35).sy} r={4.5} fill="#2563eb" stroke="#fff" strokeWidth={1.5} className="iso-ping" /> : null}
            </g>
          );
        })}
        {spec.slots.map((slot) => (
          <SlotPlate key={slot.id} slot={slot} occupants={occupantsOf(slot.id)} glow={validSlots.includes(slot.id)} armed={!!armedItem && validSlots.includes(slot.id)} interactive={interactive} onSlot={onSlot} />
        ))}
        {spec.rooms.map((room) => {
          const at = project(room.x + room.w / 2, room.y + room.d - 0.3);
          return (
            <text key={room.id} x={at.sx} y={at.sy + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill="rgb(30 41 59 / 80%)" stroke="rgb(255 255 255 / 85%)" strokeWidth={3} paintOrder="stroke" pointerEvents="none" style={{ letterSpacing: "0.05em", textTransform: "uppercase" }}>
              {room.label}
            </text>
          );
        })}
      </g>
    </svg>
  );
}
