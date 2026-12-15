"use client";

import { AnimatedFigure, COLORS, INK, Label, Packet, type Point } from "@/components/visuals/anim";

// Multimode: a wide core, light bounces along many paths. Single-mode: a thin core, one straight path.
const LOOP = 4;

function zigzag(x0: number, x1: number, y: number, half: number, bounces: number, phase: number): Point[] {
  const points: Point[] = [];
  for (let i = 0; i <= bounces; i++) {
    const x = x0 + ((x1 - x0) * i) / bounces;
    const side = (i + phase) % 2 === 0 ? -1 : 1;
    points.push({ x, y: i === 0 || i === bounces ? y : y + side * half });
  }
  return points;
}

function Transceiver({ x, y, text }: { x: number; y: number; text: string }) {
  return (
    <g>
      <rect x={x - 26} y={y - 16} width={52} height={32} rx={6} fill={INK.box} stroke={INK.boxEdge} strokeWidth={1.5} />
      <text x={x} y={y + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill={INK.icon}>
        {text}
      </text>
    </g>
  );
}

export function FiberModes() {
  return (
    <AnimatedFigure
      title="Multimode and single-mode fiber"
      description="Two fiber links between transceivers. In multimode fiber the core is wide, so light pulses bounce along several paths and spread out, which limits it to a few hundred metres. In single-mode fiber the core is very thin, so light travels one straight path and reaches many kilometres."
      legend={[
        { color: COLORS.cyan, label: "Multimode: wide core, many paths, aqua jacket" },
        { color: COLORS.amber, label: "Single-mode: thin core, one path, yellow jacket" },
      ]}
      size={{ wide: [720, 270], narrow: [340, 300] }}
      loop={LOOP}
    >
      {(narrow) => {
        const x0 = narrow ? 44 : 90;
        const x1 = narrow ? 296 : 630;
        const mmY = narrow ? 80 : 76;
        const smY = narrow ? 210 : 190;
        const inner = [x0 + 26, x1 - 26] as const;
        return (
          <>
            <Label x={(x0 + x1) / 2} y={mmY - 36} text={narrow ? "Multimode · up to ~400 m" : "Multimode (OM4) · up to about 400 m at 10 Gbps"} size={12} color={COLORS.cyan} />
            <rect x={inner[0]} y={mmY - 18} width={inner[1] - inner[0]} height={36} rx={18} fill={COLORS.cyan} fillOpacity={0.08} stroke={COLORS.cyan} strokeOpacity={0.6} strokeWidth={2} />
            <rect x={inner[0]} y={mmY - 11} width={inner[1] - inner[0]} height={22} fill={COLORS.cyan} fillOpacity={0.1} />
            {[0, 1, 2].map((mode) => (
              <Packet
                key={`m${mode}`}
                points={mode === 2 ? [{ x: inner[0], y: mmY }, { x: inner[1], y: mmY }] : zigzag(inner[0], inner[1], mmY, 9, mode === 0 ? 8 : 5, mode)}
                from={0.2 + mode * 0.05}
                to={mode === 2 ? 2.4 : mode === 1 ? 2.8 : 3.3}
                color={COLORS.cyan}
              />
            ))}
            {[0, 1, 2].map((mode) => (
              <Packet
                key={`n${mode}`}
                points={zigzag(inner[0], inner[1], mmY, 9, mode === 0 ? 6 : 9, mode + 1)}
                from={1.6 + mode * 0.05}
                to={1.6 + (mode === 0 ? 2.2 : 2.6)}
                color={COLORS.cyan}
              />
            ))}
            <Transceiver x={x0} y={mmY} text="SFP+" />
            <Transceiver x={x1} y={mmY} text="SFP+" />

            <Label x={(x0 + x1) / 2} y={smY - 30} text={narrow ? "Single-mode · many km" : "Single-mode · 10 km and more"} size={12} color={COLORS.amber} />
            <rect x={inner[0]} y={smY - 12} width={inner[1] - inner[0]} height={24} rx={12} fill={COLORS.amber} fillOpacity={0.06} stroke={COLORS.amber} strokeOpacity={0.6} strokeWidth={2} />
            <line x1={inner[0]} y1={smY} x2={inner[1]} y2={smY} stroke={COLORS.amber} strokeOpacity={0.35} strokeWidth={2} />
            {[0, 1, 2, 3].map((k) => (
              <Packet
                key={`s${k}`}
                points={[
                  { x: inner[0], y: smY },
                  { x: inner[1], y: smY },
                ]}
                from={k * 1}
                to={k * 1 + 2}
                color={COLORS.amber}
              />
            ))}
            <Transceiver x={x0} y={smY} text="SFP+" />
            <Transceiver x={x1} y={smY} text="SFP+" />
            {narrow ? null : <Label x={(x0 + x1) / 2} y={smY + 44} text="Both ends need matching transceivers: same mode, wavelength and speed" size={11} color={INK.muted} />}
          </>
        );
      }}
    </AnimatedFigure>
  );
}
