"use client";

import { AnimatedFigure, COLORS, Glow, INK, Label, Move, Dot, Show } from "@/components/visuals/anim";

// /26: block size 64. A host drops onto the number line and lands inside its block.
const BLOCK = 64;
const HOSTS = [
  { last: 77, color: COLORS.blue },
  { last: 200, color: COLORS.green },
];
const PHASE = 4.4;
const LOOP = PHASE * HOSTS.length;

export function BlockSizeFinder() {
  return (
    <AnimatedFigure
      title="Block size: find the network and broadcast"
      description="For a /26 the mask's last octet is 192, so the block size is 256 minus 192, which is 64. Subnets start at 0, 64, 128 and 192. The host 10.0.10.77 falls in the block from 64 to 127: network 10.0.10.64, broadcast 10.0.10.127, usable 65 to 126. The host 10.0.10.200 falls in the block from 192 to 255."
      size={{ wide: [720, 260], narrow: [340, 300] }}
      loop={LOOP}
    >
      {(narrow) => {
        const x0 = narrow ? 20 : 60;
        const x1 = narrow ? 320 : 660;
        const lineY = narrow ? 150 : 130;
        const at = (n: number) => x0 + ((x1 - x0) * n) / 256;
        return (
          <>
            <Label x={(x0 + x1) / 2} y={24} text="/26 → mask .192 → block size 256 − 192 = 64" size={narrow ? 12 : 13.5} mono />
            {[0, 1, 2, 3].map((b) => (
              <rect key={b} x={at(b * BLOCK) + 1} y={lineY - 16} width={at(BLOCK) - at(0) - 2} height={32} rx={6} fill={INK.box} stroke={INK.boxEdge} />
            ))}
            {[0, 64, 128, 192, 256].map((n) => (
              <g key={n}>
                <line x1={at(n)} y1={lineY - 22} x2={at(n)} y2={lineY + 22} stroke={INK.muted} strokeWidth={1.5} />
                <Label x={at(n)} y={lineY + 38} text={String(n)} size={12} mono />
              </g>
            ))}
            {HOSTS.map((host, i) => {
              const from = i * PHASE;
              const start = Math.floor(host.last / BLOCK) * BLOCK;
              const end = start + BLOCK - 1;
              const land = from + 1.2;
              const ix = at(host.last);
              return (
                <g key={host.last}>
                  <Glow x={at(start) + 1} y={lineY - 16} w={at(BLOCK) - at(0) - 2} h={32} from={land} to={from + PHASE} color={host.color} rx={6} />
                  <Move points={[{ x: ix, y: 52 }, { x: ix, y: lineY }]} from={from + 0.2} to={land} hold={PHASE - 1.4}>
                    <Dot color={host.color} />
                  </Move>
                  <Show from={from} to={from + PHASE}>
                    <Label x={ix} y={narrow ? 66 : 50} text={`host 10.0.10.${host.last}`} size={12} color={host.color} mono anchor={narrow && host.last > 128 ? "end" : narrow ? "start" : "middle"} />
                  </Show>
                  <Show from={land + 0.4} to={from + PHASE}>
                    <Label x={(x0 + x1) / 2} y={lineY + 70} text={`network 10.0.10.${start} · broadcast 10.0.10.${end}`} size={narrow ? 11.5 : 13} color={host.color} mono />
                    <Label x={(x0 + x1) / 2} y={lineY + 90} text={`usable .${start + 1} to .${end - 1}`} size={12} color={INK.muted} mono />
                  </Show>
                </g>
              );
            })}
          </>
        );
      }}
    </AnimatedFigure>
  );
}
