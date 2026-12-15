"use client";

import { AnimatedFigure, COLORS, Glow, INK, Label, Show } from "@/components/visuals/anim";

// The four TCP/IP layers light up one at a time, with the OSI layers each one covers.
const OSI = ["7 Application", "6 Presentation", "5 Session", "4 Transport", "3 Network", "2 Data link", "1 Physical"];

const GROUPS = [
  { name: "Application", osi: [0, 2], examples: "HTTP, DNS, SMTP, SSH, DHCP", color: COLORS.violet },
  { name: "Transport", osi: [3, 3], examples: "TCP, UDP", color: COLORS.green },
  { name: "Internet", osi: [4, 4], examples: "IP, ICMP", color: COLORS.blue },
  { name: "Link", osi: [5, 6], examples: "Ethernet, Wi-Fi, cables", color: COLORS.amber },
];

const TOP = 46;
const STEP = 44;
const BAR = 38;
const PHASE = 2.4;
const LOOP = PHASE * GROUPS.length;

export function OsiTcpipMapping() {
  return (
    <AnimatedFigure
      title="OSI layers inside the TCP/IP model"
      description="The seven OSI layers on the left and the four TCP/IP layers on the right, joined by coloured bands. Each TCP/IP layer lights up in turn with the OSI layers it covers: Application covers 5 to 7, Transport 4, Internet 3, and Link 1 and 2."
      size={{ wide: [740, 370], narrow: [340, 370] }}
      loop={LOOP}
    >
      {(narrow) => {
        const lw = narrow ? 130 : 240;
        const lx = narrow ? 8 : 40;
        const rx = narrow ? 192 : 460;
        const rw = narrow ? 140 : 240;
        const gap = 4;
        return (
          <>
            <Label x={lx + lw / 2} y={TOP - 16} text="OSI model" size={12} color={INK.muted} />
            <Label x={rx + rw / 2} y={TOP - 16} text="TCP/IP model" size={12} color={INK.muted} />
            {GROUPS.map((group, g) => {
              const y1 = TOP + group.osi[0] * STEP;
              const y2 = TOP + group.osi[1] * STEP + BAR;
              const from = g * PHASE;
              const to = from + PHASE;
              return (
                <g key={group.name}>
                  <path
                    d={`M${lx + lw} ${y1} L${rx} ${y1 + gap} L${rx} ${y2 - gap} L${lx + lw} ${y2} Z`}
                    fill={group.color}
                    fillOpacity={0.1}
                  />
                  <Show from={from} to={to}>
                    <path d={`M${lx + lw} ${y1} L${rx} ${y1 + gap} L${rx} ${y2 - gap} L${lx + lw} ${y2} Z`} fill={group.color} fillOpacity={0.3} />
                  </Show>
                  <rect x={rx} y={y1} width={rw} height={y2 - y1} rx={10} fill={INK.box} stroke={group.color} strokeOpacity={0.6} />
                  <Glow x={rx} y={y1} w={rw} h={y2 - y1} from={from} to={to} color={group.color} rx={10} />
                  <text x={rx + rw / 2} y={(y1 + y2) / 2 + (narrow ? 4 : -2)} textAnchor="middle" fontSize={14} fontWeight={700} fill={group.color}>
                    {group.name}
                  </text>
                  {narrow ? null : (
                    <text x={rx + rw / 2} y={(y1 + y2) / 2 + 15} textAnchor="middle" fontSize={11} fill={INK.muted}>
                      {group.examples}
                    </text>
                  )}
                  {OSI.slice(group.osi[0], group.osi[1] + 1).map((name, k) => {
                    const y = TOP + (group.osi[0] + k) * STEP;
                    return (
                      <g key={name}>
                        <rect x={lx} y={y} width={lw} height={BAR} rx={8} fill={INK.box} stroke={INK.boxEdge} />
                        <Glow x={lx} y={y} w={lw} h={BAR} from={from} to={to} color={group.color} />
                        <text x={lx + 14} y={y + BAR / 2 + 4.5} fontSize={narrow ? 12 : 13} fontWeight={600} fill={INK.text}>
                          {name}
                        </text>
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </>
        );
      }}
    </AnimatedFigure>
  );
}
