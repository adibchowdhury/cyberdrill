"use client";

import { AddressGrid, GridRange, gridSize, type GridSpec } from "@/components/visuals/address-grid";
import { AnimatedFigure, COLORS, Device, INK, Label, Packet, Pulse, Show } from "@/components/visuals/anim";

// 10.0.10.0/24 split into four /26 subnets, each one a separate LAN behind the router.
const SUBNETS = [
  { name: "Sales", net: "10.0.10.0/26", color: COLORS.blue },
  { name: "Staff", net: "10.0.10.64/26", color: COLORS.green },
  { name: "Servers", net: "10.0.10.128/26", color: COLORS.violet },
  { name: "Guests", net: "10.0.10.192/26", color: COLORS.amber },
];
const SPLIT = 0.7;
const SEND = 4.4;
const LOOP = 8.6;

export function SubnetSplitter() {
  return (
    <AnimatedFigure
      title="One /24 becomes four /26 subnets"
      description="Borrowing 2 host bits splits 10.0.10.0/24 into four /26 subnets of 64 addresses, 62 usable each. The grid of 256 addresses fills in four coloured quarters, and each subnet becomes its own LAN behind the router: Sales, Staff, Servers and Guests. The router then sends traffic into each one."
      legend={[{ color: INK.muted, label: "2 borrowed bits = 4 subnets · 6 host bits = 62 usable hosts each" }]}
      size={{ wide: [720, 320], narrow: [340, 560] }}
      loop={LOOP}
    >
      {(narrow) => {
        const spec: GridSpec = narrow ? { x: 70, y: 26, cell: 11, gap: 1.5 } : { x: 20, y: 30, cell: 14, gap: 2 };
        const g = gridSize(spec);
        const router = narrow ? { x: 170, y: 262 } : { x: 380, y: 160 };
        const lans = narrow
          ? SUBNETS.map((_, i) => ({ x: 56 + (i % 2) * 230, y: 370 + Math.floor(i / 2) * 110 }))
          : SUBNETS.map((_, i) => ({ x: 540 + (i % 2) * 130, y: 80 + Math.floor(i / 2) * 150 }));
        return (
          <>
            <AddressGrid {...spec} />
            <Show from={0} to={SPLIT}>
              <Label x={spec.x + g / 2} y={spec.y + g / 2 + 4} text="10.0.10.0/24" size={14} mono />
            </Show>
            {SUBNETS.map((subnet, i) => (
              <GridRange key={subnet.name} spec={spec} start={i * 64} size={64} color={subnet.color} from={SPLIT + i * 0.6} to={LOOP} label={`.${i * 64}/26`} />
            ))}
            <Label x={spec.x + g / 2} y={spec.y - 10} text="256 addresses" size={10.5} color={INK.faint} />
            {SUBNETS.map((subnet, i) => {
              const lan = lans[i];
              return (
                <g key={subnet.name}>
                  <line x1={router.x} y1={router.y} x2={lan.x} y2={lan.y} stroke={subnet.color} strokeOpacity={0.55} strokeWidth={2.5} />
                  <Packet points={[router, lan]} from={SEND + i * 0.5} to={SEND + i * 0.5 + 1.2} color={subnet.color} />
                  <Pulse x={lan.x} y={lan.y} at={SEND + i * 0.5 + 1.2} color={subnet.color} />
                  <Device x={lan.x} y={lan.y} glyph="switch" />
                  <Label x={lan.x} y={lan.y + 36} text={subnet.name} />
                  <Label x={lan.x} y={lan.y + 50} text={subnet.net} size={10} weight={500} color={subnet.color} mono />
                </g>
              );
            })}
            <Device x={router.x} y={router.y} glyph="router" label="Router" />
          </>
        );
      }}
    </AnimatedFigure>
  );
}
