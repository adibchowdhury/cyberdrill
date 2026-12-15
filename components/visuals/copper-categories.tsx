"use client";

import { AnimatedFigure, COLORS, Device, INK, Label, Packet } from "@/components/visuals/anim";

// Each cable is drawn as long as its category can run at that speed: more packets means more bandwidth.
const CABLES = [
  { name: "Cat5e", speed: "1 Gbps", metres: 100, packets: 4, color: "#a1a1aa" },
  { name: "Cat6", speed: "10 Gbps", metres: 55, packets: 10, color: COLORS.blue },
  { name: "Cat6a", speed: "10 Gbps", metres: 100, packets: 10, color: COLORS.green },
  { name: "Cat8", speed: "40 Gbps", metres: 30, packets: 18, color: COLORS.violet },
];

const RUN = 3.2;
const LOOP = 4.8;

export function CopperCategories() {
  return (
    <AnimatedFigure
      title="Copper categories: speed and distance"
      description="Four twisted-pair cables from a switch, each drawn as long as it can run. Cat5e carries 1 Gbps up to 100 metres. Cat6 carries 10 Gbps up to about 55 metres. Cat6a carries 10 Gbps the full 100 metres. Cat8 carries 40 Gbps but only up to 30 metres. More packets on a cable means more bandwidth."
      size={{ wide: [720, 300], narrow: [340, 360] }}
      loop={LOOP}
    >
      {(narrow) => {
        const x0 = narrow ? 40 : 80;
        const full = narrow ? 250 : 450;
        const top = narrow ? 64 : 70;
        const step = narrow ? 76 : 66;
        const scale = (m: number) => (full * m) / 100;
        return (
          <>
            <line x1={x0} y1={top - 34} x2={x0 + full} y2={top - 34} stroke={INK.faint} strokeDasharray="3 4" />
            {[0, 30, 55, 100].map((m) => (
              <g key={m}>
                <line x1={x0 + scale(m)} y1={top - 39} x2={x0 + scale(m)} y2={top - 29} stroke={INK.faint} />
                <Label x={x0 + scale(m)} y={top - 46} text={`${m} m`} size={10.5} color={INK.muted} />
              </g>
            ))}
            {CABLES.map((cable, i) => {
              const y = top + i * step;
              const end = x0 + scale(cable.metres);
              return (
                <g key={cable.name}>
                  <line x1={x0} y1={y} x2={end} y2={y} stroke={cable.color} strokeOpacity={0.75} strokeWidth={4} strokeLinecap="round" />
                  {Array.from({ length: cable.packets }, (_, k) => (
                    <Packet
                      key={k}
                      points={[
                        { x: x0, y },
                        { x: end, y },
                      ]}
                      from={(k * LOOP) / cable.packets}
                      to={(k * LOOP) / cable.packets + RUN * (cable.metres / 100) + 0.2}
                      color={cable.color}
                    />
                  ))}
                  <Device x={x0} y={y} glyph="switch" />
                  <circle cx={end} cy={y} r={7} fill={INK.box} stroke={cable.color} strokeWidth={2.5} />
                  <Label
                    x={narrow ? x0 + 30 : end + 16}
                    y={narrow ? y + 30 : y + 4.5}
                    text={`${cable.name} · ${cable.speed} · ${cable.metres} m`}
                    size={12.5}
                    color={cable.color === "#a1a1aa" ? INK.text : cable.color}
                    anchor="start"
                  />
                </g>
              );
            })}
          </>
        );
      }}
    </AnimatedFigure>
  );
}
