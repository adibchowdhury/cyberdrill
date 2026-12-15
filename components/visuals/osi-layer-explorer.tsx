"use client";

import { AnimatedFigure, COLORS, Glow, INK, Label, Packet, Show } from "@/components/visuals/anim";

// Data goes down the sender's seven layers, across the cable, and up the receiver's.
const LAYERS: [number, string, string][] = [
  [7, "Application", "HTTP, DNS, SSH"],
  [6, "Presentation", "TLS, encoding"],
  [5, "Session", "conversations"],
  [4, "Transport", "TCP, UDP"],
  [3, "Network", "IP, routers"],
  [2, "Data link", "Ethernet, switches"],
  [1, "Physical", "cables, signals"],
];

const TOP = 46;
const STEP = 46;
const BAR = 40;
const DOWN = [0, 3.5];
const ACROSS = [3.5, 4.5];
const UP = [4.5, 8];
const LOOP = 9.6;

function Stack({ x, w, title, narrow, windows, color }: { x: number; w: number; title: string; narrow: boolean; windows: [number, number][]; color: string }) {
  return (
    <g>
      <Label x={x + w / 2} y={TOP - 16} text={title} size={12} color={INK.muted} />
      {LAYERS.map(([n, name, examples], i) => {
        const y = TOP + i * STEP;
        return (
          <g key={n}>
            <rect x={x} y={y} width={w} height={BAR} rx={8} fill={INK.box} stroke={INK.boxEdge} />
            <Glow x={x} y={y} w={w} h={BAR} from={windows[i][0]} to={windows[i][1]} color={color} />
            <circle cx={x + 18} cy={y + BAR / 2} r={10} fill={INK.page} stroke={INK.boxEdge} />
            <text x={x + 18} y={y + BAR / 2 + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill={INK.text}>
              {n}
            </text>
            <text x={x + 36} y={y + BAR / 2 + 4.5} fontSize={narrow ? 12 : 13} fontWeight={600} fill={INK.text}>
              {name}
            </text>
            {narrow ? null : (
              <text x={x + w - 12} y={y + BAR / 2 + 4} textAnchor="end" fontSize={11} fill={INK.muted}>
                {examples}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

export function OsiLayerExplorer() {
  return (
    <AnimatedFigure
      title="Down the layers, across, and up"
      description="Two stacks of the seven OSI layers, one for the sender and one for the receiver. Data travels down the sender's layers from Application to Physical, across the cable, and up the receiver's layers, lighting each layer as it passes."
      legend={[{ color: COLORS.blue, label: "Data on its way" }]}
      size={{ wide: [740, 390], narrow: [340, 390] }}
      loop={LOOP}
    >
      {(narrow) => {
        const w = narrow ? 140 : 250;
        const left = narrow ? 8 : 40;
        const right = narrow ? 192 : 450;
        const railL = left + w + (narrow ? 12 : 18);
        const railR = right - (narrow ? 12 : 18);
        const top = TOP + BAR / 2;
        const bottom = TOP + 6 * STEP + BAR / 2;
        const span = bottom - top;
        const downWindow = (i: number): [number, number] => {
          const c = TOP + i * STEP + BAR / 2;
          const t = (y: number) => DOWN[0] + ((y - top) / span) * (DOWN[1] - DOWN[0]);
          return [Math.max(0, t(c - STEP / 2)), t(c + STEP / 2)];
        };
        const upWindow = (i: number): [number, number] => {
          const c = TOP + i * STEP + BAR / 2;
          const t = (y: number) => UP[0] + ((bottom - y) / span) * (UP[1] - UP[0]);
          return [t(c + STEP / 2), Math.min(LOOP, t(c - STEP / 2))];
        };
        return (
          <>
            <Stack x={left} w={w} title={narrow ? "Sender" : "Laptop (sender)"} narrow={narrow} windows={LAYERS.map((_, i) => downWindow(i))} color={COLORS.blue} />
            <Stack x={right} w={w} title={narrow ? "Receiver" : "Server (receiver)"} narrow={narrow} windows={LAYERS.map((_, i) => upWindow(i))} color={COLORS.blue} />
            <line x1={railL} y1={top} x2={railL} y2={bottom} stroke={INK.line} strokeDasharray="2 4" />
            <line x1={railR} y1={top} x2={railR} y2={bottom} stroke={INK.line} strokeDasharray="2 4" />
            <line x1={railL} y1={bottom} x2={railR} y2={bottom} stroke={INK.faint} strokeWidth={3} strokeLinecap="round" />
            {narrow ? null : <Label x={(railL + railR) / 2} y={bottom + 22} text="cable" size={11} color={INK.muted} />}
            <Packet points={[{ x: railL, y: top }, { x: railL, y: bottom }]} from={DOWN[0]} to={DOWN[1]} color={COLORS.blue} />
            <Packet points={[{ x: railL, y: bottom }, { x: railR, y: bottom }]} from={ACROSS[0]} to={ACROSS[1]} color={COLORS.blue} />
            <Packet points={[{ x: railR, y: bottom }, { x: railR, y: top }]} from={UP[0]} to={UP[1]} color={COLORS.blue} hold={0.6} />
            <Show from={UP[1]} to={LOOP}>
              <circle cx={railR} cy={top} r={14} fill="none" stroke={COLORS.green} strokeWidth={2.5} />
            </Show>
          </>
        );
      }}
    </AnimatedFigure>
  );
}
