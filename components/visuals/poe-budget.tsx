"use client";

import { AnimatedFigure, COLORS, Cross, Device, INK, Label, Packet, Pulse, Show, Tag } from "@/components/visuals/anim";

// A 60 W PoE switch powers devices one by one until its budget runs out.
const BUDGET = 60;
const DEVICES = [
  { glyph: "ap" as const, label: "Access point", watts: 30, standard: "PoE+ 30 W", color: COLORS.blue },
  { glyph: "phone" as const, label: "IP phone", watts: 15.4, standard: "PoE 15.4 W", color: COLORS.green },
  { glyph: "camera" as const, label: "Camera", watts: 15.4, standard: "PoE 15.4 W", color: COLORS.violet },
];
const START = [0.4, 2.6, 4.8];
const TRAVEL = 1.4;
const LOOP = 9;

export function PoeBudget() {
  return (
    <AnimatedFigure
      title="Power over Ethernet and the PoE budget"
      description="A switch with a 60 watt PoE budget powers devices over their network cables. The access point takes 30 watts and the IP phone 15.4 watts, filling the budget to 45.4 watts. The camera needs another 15.4 watts, which would exceed 60, so it does not power up even though the port is free."
      legend={[{ color: COLORS.amber, label: "Power from the switch (PSE) to each device (PD)" }]}
      size={{ wide: [720, 330], narrow: [340, 470] }}
      loop={LOOP}
    >
      {(narrow) => {
        const sw = narrow ? { x: 170, y: 60 } : { x: 130, y: 150 };
        const spots = narrow
          ? [
              { x: 60, y: 250 },
              { x: 170, y: 250 },
              { x: 280, y: 250 },
            ]
          : [
              { x: 470, y: 60 },
              { x: 470, y: 160 },
              { x: 470, y: 260 },
            ];
        let used = 0;
        const fills = DEVICES.map((device) => {
          const before = used;
          used += device.watts;
          return { before, after: used };
        });
        const barX = narrow ? 40 : 60;
        const barW = narrow ? 260 : 150;
        const barY = narrow ? 380 : 250;
        const px = (w: number) => (barW * Math.min(w, BUDGET)) / BUDGET;
        return (
          <>
            {DEVICES.map((device, i) => {
              const spot = spots[i];
              const ok = fills[i].after <= BUDGET;
              const mid = { x: (sw.x + spot.x) / 2, y: (sw.y + spot.y) / 2 };
              return (
                <g key={device.label}>
                  <line x1={sw.x} y1={sw.y} x2={spot.x} y2={spot.y} stroke={INK.faint} strokeOpacity={0.6} strokeWidth={2.5} />
                  <Packet points={[sw, ok ? spot : mid]} from={START[i]} to={START[i] + (ok ? TRAVEL : TRAVEL / 2)} color={COLORS.amber} />
                  {ok ? (
                    <>
                      <Pulse x={spot.x} y={spot.y} at={START[i] + TRAVEL} color={COLORS.amber} />
                      <Show from={START[i] + TRAVEL} to={LOOP}>
                        <circle cx={spot.x} cy={spot.y} r={30} fill={COLORS.amber} fillOpacity={0.12} />
                      </Show>
                    </>
                  ) : (
                    <Show from={START[i] + TRAVEL / 2} to={LOOP}>
                      <g>
                        <Cross x={mid.x} y={mid.y} at={START[i] + TRAVEL / 2} span={LOOP - START[i] - TRAVEL / 2} />
                      </g>
                    </Show>
                  )}
                  <Device x={spot.x} y={spot.y} glyph={device.glyph} label={device.label} detail={device.standard} color={ok ? INK.icon : INK.faint} />
                  {!ok ? (
                    <Show from={START[i] + TRAVEL / 2} to={LOOP}>
                      <Tag x={narrow ? spot.x - 20 : spot.x + 90} y={narrow ? spot.y + 72 : spot.y} text="Over budget: no power" color={COLORS.red} />
                    </Show>
                  ) : null}
                </g>
              );
            })}
            <Device x={sw.x} y={sw.y} glyph="switch" label="PoE switch" detail="budget 60 W" />
            <Label x={barX} y={barY - 10} text="PoE budget used" size={11} color={INK.muted} anchor="start" />
            <rect x={barX} y={barY} width={barW} height={14} rx={7} fill={INK.box} stroke={INK.boxEdge} />
            {DEVICES.map((device, i) =>
              fills[i].after <= BUDGET ? (
                <Show key={device.label} from={START[i] + TRAVEL} to={LOOP}>
                  <rect x={barX + px(fills[i].before)} y={barY} width={px(fills[i].after) - px(fills[i].before)} height={14} fill={COLORS.amber} fillOpacity={0.85} />
                </Show>
              ) : null,
            )}
            <Show from={0} to={START[0] + TRAVEL}>
              <Label x={barX + barW} y={barY + 32} text="0 of 60 W" size={11.5} anchor="end" />
            </Show>
            <Show from={START[0] + TRAVEL} to={START[1] + TRAVEL}>
              <Label x={barX + barW} y={barY + 32} text="30 of 60 W" size={11.5} anchor="end" />
            </Show>
            <Show from={START[1] + TRAVEL} to={LOOP}>
              <Label x={barX + barW} y={barY + 32} text="45.4 of 60 W" size={11.5} anchor="end" />
            </Show>
          </>
        );
      }}
    </AnimatedFigure>
  );
}
