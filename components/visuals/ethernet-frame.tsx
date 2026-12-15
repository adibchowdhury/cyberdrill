"use client";

import { AnimatedFigure, COLORS, Device, Glow, INK, Label, Packet, Pulse } from "@/components/visuals/anim";

// A frame crosses a switch while each of its fields lights up in turn.
const FIELDS = [
  { name: "Destination MAC", size: "6 bytes", value: "00:15:5d:0a:14:2c", w: 150, color: COLORS.blue },
  { name: "Source MAC", size: "6 bytes", value: "00:15:5d:3e:91:07", w: 150, color: COLORS.green },
  { name: "Type", size: "2 bytes", value: "0x0800 = IPv4", w: 100, color: COLORS.violet },
  { name: "Payload", size: "46–1,500 bytes", value: "the IP packet", w: 170, color: COLORS.pink },
  { name: "FCS", size: "4 bytes", value: "error check", w: 80, color: COLORS.amber },
];

const SLOT = 1.6;
const LOOP = SLOT * FIELDS.length + 1;

export function EthernetFrame() {
  return (
    <AnimatedFigure
      title="Inside an Ethernet frame"
      description="An Ethernet frame with its five fields: destination MAC, source MAC, type, payload and FCS. Each field lights up in turn while a frame travels from a laptop through a switch to a printer; the switch reads the destination MAC to choose the port."
      size={{ wide: [720, 270], narrow: [340, 400] }}
      loop={LOOP}
    >
      {(narrow) => {
        const total = FIELDS.reduce((sum, f) => sum + f.w, 0);
        const devY = narrow ? 336 : 196;
        const xs = narrow ? [55, 170, 285] : [110, 360, 610];
        return (
          <>
            {narrow
              ? FIELDS.map((field, i) => {
                  const y = 14 + i * 50;
                  return (
                    <g key={field.name}>
                      <rect x={10} y={y} width={320} height={42} rx={8} fill={field.color} fillOpacity={0.1} stroke={field.color} strokeOpacity={0.6} />
                      <Glow x={10} y={y} w={320} h={42} from={i * SLOT} to={(i + 1) * SLOT} color={field.color} />
                      <text x={22} y={y + 18} fontSize={12.5} fontWeight={700} fill={field.color}>
                        {field.name}
                      </text>
                      <text x={318} y={y + 18} textAnchor="end" fontSize={11} fill={INK.muted}>
                        {field.size}
                      </text>
                      <text x={22} y={y + 34} fontSize={11} fill={INK.text} style={{ fontFamily: "var(--font-mono)" }}>
                        {field.value}
                      </text>
                    </g>
                  );
                })
              : FIELDS.map((field, i) => {
                  const x = (720 - total) / 2 + FIELDS.slice(0, i).reduce((sum, f) => sum + f.w, 0);
                  return (
                    <g key={field.name}>
                      <rect x={x + 1} y={30} width={field.w - 2} height={46} rx={7} fill={field.color} fillOpacity={0.14} stroke={field.color} strokeOpacity={0.7} />
                      <Glow x={x + 1} y={30} w={field.w - 2} h={46} from={i * SLOT} to={(i + 1) * SLOT} color={field.color} rx={7} />
                      <text x={x + field.w / 2} y={58} textAnchor="middle" fontSize={12.5} fontWeight={700} fill={field.color}>
                        {field.name}
                      </text>
                      <Label x={x + field.w / 2} y={96} text={field.size} size={11} color={INK.muted} />
                      <Label x={x + field.w / 2} y={113} text={field.value} size={11} weight={500} mono />
                    </g>
                  );
                })}
            {narrow ? null : <Label x={(720 - total) / 2 + 52} y={140} text="first half = maker (OUI)" size={10.5} color={COLORS.amber} />}
            <line x1={xs[0]} y1={devY} x2={xs[2]} y2={devY} stroke={INK.faint} strokeOpacity={0.6} strokeWidth={2.5} />
            <Device x={xs[0]} y={devY} glyph="laptop" label="Laptop" detail={narrow ? undefined : "…:3e:91:07"} mono />
            <Device x={xs[1]} y={devY} glyph="switch" label="Switch" detail={narrow ? undefined : "reads the destination"} />
            <Device x={xs[2]} y={devY} glyph="printer" label="Printer" detail={narrow ? undefined : "…:0a:14:2c"} mono />
            <Packet points={[{ x: xs[0], y: devY }, { x: xs[1], y: devY }]} from={0.3} to={3.2} color={COLORS.blue} />
            <Pulse x={xs[1]} y={devY} at={3.2} color={COLORS.blue} />
            <Packet points={[{ x: xs[1], y: devY }, { x: xs[2], y: devY }]} from={3.6} to={6.5} color={COLORS.blue} />
            <Pulse x={xs[2]} y={devY} at={6.5} color={COLORS.blue} />
          </>
        );
      }}
    </AnimatedFigure>
  );
}
