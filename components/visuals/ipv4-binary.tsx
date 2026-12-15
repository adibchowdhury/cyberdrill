"use client";

import { AnimatedFigure, COLORS, Glow, INK, Label, Show } from "@/components/visuals/anim";

// 10.0.10.20: each octet's bits switch on one octet at a time and add up to its decimal value.
const OCTETS = [10, 0, 10, 20];
const VALUES = [128, 64, 32, 16, 8, 4, 2, 1];
const PHASE = 2.2;
const LOOP = PHASE * OCTETS.length + 1.6;
const COLOR = [COLORS.blue, COLORS.green, COLORS.violet, COLORS.amber];

const bits = (n: number) => VALUES.map((v) => (n & v ? 1 : 0));

export function Ipv4Binary() {
  return (
    <AnimatedFigure
      title="An IPv4 address is 32 bits"
      description="The address 10.0.10.20 shown as four octets of eight bits. One octet at a time, its bits switch on and their place values add up to the decimal number: 8 plus 2 is 10, no bits is 0, 8 plus 2 is 10, and 16 plus 4 is 20."
      size={{ wide: [740, 250], narrow: [340, 430] }}
      loop={LOOP}
    >
      {(narrow) => {
        const cell = narrow ? 34 : 18;
        const gap = narrow ? 3 : 2;
        const octetW = 8 * cell + 7 * gap;
        const between = narrow ? 0 : 24;
        const totalW = narrow ? octetW : 4 * octetW + 3 * between;
        const left = (narrow ? 340 : 740) / 2 - totalW / 2;
        const rowY = (i: number) => (narrow ? 78 + i * 86 : 110);
        const octetX = (i: number) => (narrow ? left : left + i * (octetW + between));
        return (
          <>
            {narrow ? null : (
              <>
                {OCTETS.map((n, i) => (
                  <g key={`d${i}`}>
                    <text x={octetX(i) + octetW / 2} y={50} textAnchor="middle" fontSize={30} fontWeight={800} fill={COLOR[i]} style={{ fontFamily: "var(--font-mono)" }}>
                      {n}
                    </text>
                    {i < 3 ? (
                      <text x={octetX(i) + octetW + between / 2} y={50} textAnchor="middle" fontSize={30} fontWeight={800} fill={INK.muted}>
                        .
                      </text>
                    ) : null}
                  </g>
                ))}
                {VALUES.map((v, k) => (
                  <Label key={`v${k}`} x={octetX(0) + k * (cell + gap) + cell / 2} y={88} text={String(v)} size={9} color={INK.faint} />
                ))}
              </>
            )}
            {OCTETS.map((n, i) => {
              const on = bits(n);
              const from = 0.4 + i * PHASE;
              const sum = VALUES.filter((v) => n & v);
              return (
                <g key={i}>
                  {narrow ? (
                    <>
                      <text x={left} y={rowY(i) - 12} fontSize={20} fontWeight={800} fill={COLOR[i]} style={{ fontFamily: "var(--font-mono)" }}>
                        {n}
                      </text>
                      {VALUES.map((v, k) => (
                        <Label key={k} x={left + k * (cell + gap) + cell / 2} y={rowY(i) + cell + 14} text={String(v)} size={9} color={INK.faint} />
                      ))}
                    </>
                  ) : null}
                  {on.map((bit, k) => {
                    const x = octetX(i) + k * (cell + gap);
                    const y = rowY(i);
                    return (
                      <g key={k}>
                        <rect x={x} y={y} width={cell} height={cell + (narrow ? 0 : 8)} rx={4} fill={INK.box} stroke={INK.boxEdge} />
                        {bit ? <Glow x={x} y={y} w={cell} h={cell + (narrow ? 0 : 8)} from={from + k * 0.08} to={LOOP} color={COLOR[i]} rx={4} /> : null}
                        <text x={x + cell / 2} y={y + (cell + (narrow ? 0 : 8)) / 2 + 4.5} textAnchor="middle" fontSize={narrow ? 13 : 12} fontWeight={700} fill={bit ? INK.text : INK.faint} style={{ fontFamily: "var(--font-mono)" }}>
                          {bit}
                        </text>
                      </g>
                    );
                  })}
                  <Show from={from + 0.8} to={LOOP}>
                    <Label
                      x={narrow ? left + octetW : octetX(i) + octetW / 2}
                      y={narrow ? rowY(i) - 12 : rowY(i) + 54}
                      text={sum.length ? `${sum.join(" + ")} = ${n}` : "no bits on = 0"}
                      size={12}
                      color={COLOR[i]}
                      anchor={narrow ? "end" : "middle"}
                      mono
                    />
                  </Show>
                </g>
              );
            })}
            {narrow ? null : <Label x={370} y={222} text="4 octets × 8 bits = 32 bits. Each octet is 0 to 255." size={11.5} color={INK.muted} />}
          </>
        );
      }}
    </AnimatedFigure>
  );
}
