"use client";

import { AnimatedFigure, COLORS, INK, Label, Show } from "@/components/visuals/anim";

// 2001:0db8:0000:0000:0000:ff00:0042:8329 → drop leading zeros → collapse the zero run to ::.
type Part = { text: string; fade?: number; zero?: boolean };

const FRAMES: { rule: string; parts: Part[]; color: string }[] = [
  {
    rule: "Full address: 8 groups of 4 hex digits",
    color: COLORS.blue,
    parts: [{ text: "2001" }, { text: "0db8", fade: 1 }, { text: "0000", fade: 3 }, { text: "0000", fade: 3 }, { text: "0000", fade: 3 }, { text: "ff00" }, { text: "0042", fade: 2 }, { text: "8329" }],
  },
  {
    rule: "Rule 1: drop the leading zeros in each group",
    color: COLORS.amber,
    parts: [{ text: "2001" }, { text: "db8" }, { text: "0", zero: true }, { text: "0", zero: true }, { text: "0", zero: true }, { text: "ff00" }, { text: "42" }, { text: "8329" }],
  },
  {
    rule: "Rule 2: replace one run of zero groups with ::",
    color: COLORS.green,
    parts: [{ text: "2001" }, { text: "db8" }, { text: "" }, { text: "ff00" }, { text: "42" }, { text: "8329" }],
  },
];

const PHASE = 3;
const LOOP = PHASE * FRAMES.length;
const CHAR = 11;

export function Ipv6Shortener() {
  return (
    <AnimatedFigure
      title="Shortening an IPv6 address"
      description="The address 2001:0db8:0000:0000:0000:ff00:0042:8329 is shortened in two steps. First the leading zeros in each group are dropped, giving 2001:db8:0:0:0:ff00:42:8329. Then the run of all-zero groups is replaced with a double colon, giving 2001:db8::ff00:42:8329. The double colon can be used only once."
      size={{ wide: [720, 220], narrow: [340, 300] }}
      loop={LOOP}
    >
      {(narrow) => {
        const width = narrow ? 340 : 720;
        const perRow = narrow ? 4 : 8;
        return (
          <>
            {FRAMES.map((frame, f) => {
              const from = f * PHASE;
              const rows: Part[][] = [];
              frame.parts.forEach((part, i) => {
                const r = Math.floor(i / perRow);
                (rows[r] ??= []).push(part);
              });
              return (
                <Show key={frame.rule} from={from} to={from + PHASE}>
                  <Label x={width / 2} y={30} text={frame.rule} size={narrow ? 12 : 13.5} color={frame.color} />
                  {rows.map((row, r) => {
                    const widths = row.map((part) => (part.text ? Math.max(part.text.length, 1) * CHAR + 20 : 26));
                    const sepW = 12;
                    const total = widths.reduce((a, b) => a + b, 0) + sepW * (row.length - 1);
                    let cursor = width / 2 - total / 2;
                    const y = (narrow ? 76 : 86) + r * 64;
                    const xs = widths.map((w) => {
                      const x = cursor;
                      cursor += w + sepW;
                      return x;
                    });
                    return (
                      <g key={r}>
                        {row.map((part, i) => {
                          const x = xs[i];
                          const w = widths[i];
                          const isEmpty = !part.text;
                          const lead = part.fade ?? 0;
                          return (
                            <g key={i}>
                              {isEmpty ? null : (
                                <rect x={x} y={y - 20} width={w} height={36} rx={8} fill={part.zero ? COLORS.amber : INK.box} fillOpacity={part.zero ? 0.2 : 1} stroke={part.zero ? COLORS.amber : INK.boxEdge} />
                              )}
                              {isEmpty ? (
                                <text x={x + w / 2} y={y + 4} textAnchor="middle" fontSize={19} fontWeight={800} fill={COLORS.green}>
                                  ::
                                </text>
                              ) : (
                                <text x={x + 10} y={y + 4} fontSize={17} fontWeight={700} style={{ fontFamily: "var(--font-mono)" }} fill={INK.text}>
                                  {part.text.split("").map((ch, c) => (
                                    <tspan key={c} fill={c < lead ? COLORS.red : INK.text} fillOpacity={c < lead ? 0.75 : 1}>
                                      {ch}
                                    </tspan>
                                  ))}
                                </text>
                              )}
                              {(i < row.length - 1 || (narrow && r === 0 && row.length === perRow)) && !isEmpty && row[i + 1]?.text !== "" ? (
                                <text x={x + w + sepW / 2} y={y + 4} textAnchor="middle" fontSize={17} fontWeight={800} fill={INK.muted}>
                                  :
                                </text>
                              ) : null}
                            </g>
                          );
                        })}
                      </g>
                    );
                  })}
                  <Label
                    x={width / 2}
                    y={narrow ? 230 : 150}
                    text={f === 0 ? "red = zeros that can go" : f === 1 ? "2001:db8:0:0:0:ff00:42:8329" : "2001:db8::ff00:42:8329  ·  :: only once"}
                    size={f === 0 ? 11.5 : 14}
                    color={f === 0 ? INK.muted : frame.color}
                    mono={f !== 0}
                  />
                </Show>
              );
            })}
          </>
        );
      }}
    </AnimatedFigure>
  );
}
