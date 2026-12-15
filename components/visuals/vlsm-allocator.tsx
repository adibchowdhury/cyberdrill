"use client";

import { AddressGrid, GridRange, gridSize, type GridSpec } from "@/components/visuals/address-grid";
import { AnimatedFigure, COLORS, INK, Label, Show } from "@/components/visuals/anim";

// Largest first: each subnet takes the next block that starts on a multiple of its own size.
const PLAN = [
  { name: "Users", need: "100 hosts", prefix: 25, start: 0, color: COLORS.blue },
  { name: "Servers", need: "50 hosts", prefix: 26, start: 128, color: COLORS.green },
  { name: "Printers", need: "20 hosts", prefix: 27, start: 192, color: COLORS.violet },
  { name: "Management", need: "10 hosts", prefix: 28, start: 224, color: COLORS.amber },
  { name: "Router link", need: "2 hosts", prefix: 30, start: 240, color: COLORS.pink },
];
const PHASE = 1.5;
const LOOP = PHASE * PLAN.length + 2.4;

export function VlsmAllocator() {
  return (
    <AnimatedFigure
      title="VLSM: biggest subnets first"
      description="Five subnets are carved out of 10.0.10.0/24, largest first. Users get 10.0.10.0/25, Servers 10.0.10.128/26, Printers 10.0.10.192/27, Management 10.0.10.224/28 and the router link 10.0.10.240/30. Each block starts on a multiple of its own size, none overlap, and the rest stays free for later."
      size={{ wide: [700, 310], narrow: [340, 560] }}
      loop={LOOP}
    >
      {(narrow) => {
        const spec: GridSpec = narrow ? { x: 66, y: 14, cell: 12, gap: 1.5 } : { x: 24, y: 24, cell: 15, gap: 2 };
        const g = gridSize(spec);
        const listX = narrow ? 14 : spec.x + g + 36;
        const listY = narrow ? spec.y + g + 34 : 40;
        const rowH = narrow ? 44 : 50;
        return (
          <>
            <AddressGrid {...spec} />
            {PLAN.map((subnet, i) => {
              const size = 2 ** (32 - subnet.prefix);
              const from = 0.3 + i * PHASE;
              const y = listY + i * rowH;
              return (
                <g key={subnet.name}>
                  <GridRange spec={spec} start={subnet.start} size={size} color={subnet.color} from={from} to={LOOP} label={size >= 32 ? subnet.name : undefined} />
                  <Show from={from} to={LOOP}>
                    <rect x={listX} y={y - 15} width={10} height={10} rx={2} fill={subnet.color} />
                    <Label x={listX + 18} y={y - 6} text={`${subnet.name} · ${subnet.need}`} size={12.5} anchor="start" />
                    <Label x={listX + 18} y={y + 10} text={`10.0.10.${subnet.start}/${subnet.prefix}  (${size} addresses)`} size={11.5} weight={500} color={subnet.color} anchor="start" mono />
                  </Show>
                </g>
              );
            })}
            <Show from={0.3 + PLAN.length * PHASE} to={LOOP}>
              <Label x={narrow ? 170 : listX + 120} y={narrow ? listY + PLAN.length * rowH + 4 : listY + PLAN.length * rowH + 2} text="10.0.10.244 – .255 still free" size={11.5} color={INK.muted} mono />
            </Show>
          </>
        );
      }}
    </AnimatedFigure>
  );
}
