"use client";

import { AddressGrid, GridRange, gridSize, type GridSpec } from "@/components/visuals/address-grid";
import { AnimatedFigure, COLORS, INK, Label, Show } from "@/components/visuals/anim";

// Each extra prefix bit halves the network: /24 → /25 → … → /28.
const STEPS = [
  { prefix: 24, mask: "255.255.255.0", color: COLORS.blue },
  { prefix: 25, mask: "255.255.255.128", color: COLORS.cyan },
  { prefix: 26, mask: "255.255.255.192", color: COLORS.green },
  { prefix: 27, mask: "255.255.255.224", color: COLORS.amber },
  { prefix: 28, mask: "255.255.255.240", color: COLORS.pink },
];
const PHASE = 1.8;
const LOOP = PHASE * STEPS.length;

export function PrefixSize() {
  return (
    <AnimatedFigure
      title="A longer prefix, a smaller network"
      description="A grid of the 256 addresses in 10.0.10.0/24. The highlighted block shrinks by half with each extra prefix bit: a /24 has 256 addresses, a /25 128, a /26 64, a /27 32 and a /28 16."
      size={{ wide: [640, 300], narrow: [340, 420] }}
      loop={LOOP}
    >
      {(narrow) => {
        const spec: GridSpec = narrow ? { x: 50, y: 12, cell: 13, gap: 2 } : { x: 40, y: 20, cell: 14, gap: 2 };
        const g = gridSize(spec);
        const tx = narrow ? 170 : spec.x + g + 140;
        const ty = narrow ? spec.y + g + 42 : 110;
        return (
          <>
            <AddressGrid {...spec} />
            {STEPS.map((step, i) => {
              const size = 2 ** (32 - step.prefix);
              return (
                <g key={step.prefix}>
                  <GridRange spec={spec} start={0} size={size} color={step.color} from={i * PHASE} to={(i + 1) * PHASE} />
                  <Show from={i * PHASE} to={(i + 1) * PHASE}>
                    <text x={tx} y={ty} textAnchor="middle" fontSize={narrow ? 28 : 40} fontWeight={800} fill={step.color} style={{ fontFamily: "var(--font-mono)" }}>
                      /{step.prefix}
                    </text>
                    <Label x={tx} y={ty + (narrow ? 26 : 34)} text={`${size} addresses`} size={narrow ? 14 : 16} />
                    <Label x={tx} y={ty + (narrow ? 46 : 58)} text={step.mask} size={12} color={INK.muted} mono />
                  </Show>
                </g>
              );
            })}
            {narrow ? null : <Label x={tx} y={ty + 100} text="+1 prefix bit = half the size" size={12} color={INK.muted} />}
            <Label x={spec.x + g / 2} y={spec.y + g + 18} text="each square is one address in 10.0.10.0/24" size={10.5} color={INK.faint} />
          </>
        );
      }}
    </AnimatedFigure>
  );
}
