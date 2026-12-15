"use client";

import { AnimatedFigure, COLORS, Cross, Device, INK, Label, Packet, Pulse, Tag, Show } from "@/components/visuals/anim";

// Matching duplex: traffic flows both ways at once. A mismatch: frames collide and are lost.
const TRAVEL = 4;
const LOOP = 9.5;

export function DuplexMismatch() {
  return (
    <AnimatedFigure
      title="Duplex: matched and mismatched"
      description="Two links between a PC and a switch. With full duplex at both ends, frames flow in both directions at the same time. With half duplex at one end and full at the other, frames sent at the same time collide and are lost, which shows up as late collisions and CRC errors."
      legend={[
        { color: COLORS.blue, label: "PC to switch" },
        { color: COLORS.green, label: "Switch to PC" },
      ]}
      size={{ wide: [720, 330], narrow: [340, 360] }}
      loop={LOOP}
    >
      {(narrow) => {
        const a = narrow ? 40 : 90;
        const b = narrow ? 300 : 630;
        const rows = narrow ? [70, 230] : [70, 220];
        const mid = (a + b) / 2;
        const both = (y: number, start: number) => (
          <>
            <Packet points={[{ x: a, y: y - 5 }, { x: b, y: y - 5 }]} from={start} to={start + TRAVEL} color={COLORS.blue} />
            <Packet points={[{ x: b, y: y + 5 }, { x: a, y: y + 5 }]} from={start} to={start + TRAVEL} color={COLORS.green} />
            <Pulse x={b} y={y} at={start + TRAVEL} color={COLORS.blue} />
            <Pulse x={a} y={y} at={start + TRAVEL} color={COLORS.green} />
          </>
        );
        const crash = (y: number, start: number) => (
          <>
            <Packet points={[{ x: a, y }, { x: mid, y }]} from={start} to={start + TRAVEL / 2} color={COLORS.blue} />
            <Packet points={[{ x: b, y }, { x: mid, y }]} from={start} to={start + TRAVEL / 2} color={COLORS.green} />
            <Cross x={mid} y={y} at={start + TRAVEL / 2} />
          </>
        );
        return (
          <>
            {rows.map((y, i) => (
              <g key={y}>
                <line x1={a} y1={y} x2={b} y2={y} stroke={i === 1 ? "#b45309" : INK.faint} strokeOpacity={0.7} strokeWidth={2.5} />
                <Device x={a} y={y} glyph="host" label="PC" />
                <Device x={b} y={y} glyph="switch" label="Switch" />
                <Label x={mid} y={y - 18} text={i === 0 ? "full duplex ⇄ full duplex" : "half duplex ⇄ full duplex"} size={11.5} color={i === 0 ? INK.muted : COLORS.amber} />
              </g>
            ))}
            {both(rows[0], 0)}
            {both(rows[0], 2.2)}
            {both(rows[0], 4.4)}
            {crash(rows[1], 0)}
            <Packet points={[{ x: a, y: rows[1] }, { x: b, y: rows[1] }]} from={2.6} to={2.6 + TRAVEL} color={COLORS.blue} />
            <Pulse x={b} y={rows[1]} at={2.6 + TRAVEL} color={COLORS.blue} />
            {crash(rows[1], 4.6)}
            <Show from={2} to={LOOP}>
              <Tag x={mid} y={rows[1] + (narrow ? 66 : 68)} text={narrow ? "Collisions and CRC errors" : "Late collisions and CRC errors: painfully slow"} color={COLORS.red} size={12} />
            </Show>
          </>
        );
      }}
    </AnimatedFigure>
  );
}
