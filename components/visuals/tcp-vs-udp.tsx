"use client";

import { AnimatedFigure, COLORS, Cross, Device, INK, Label, Packet, Pulse, Show, Tag } from "@/components/visuals/anim";

// The same three segments, the same loss: TCP notices and resends, UDP carries on without it.
const TRAVEL = 1.6;
const LOOP = 10;

export function TcpVsUdp() {
  return (
    <AnimatedFigure
      title="TCP resends, UDP moves on"
      description="Two senders each send packets 1, 2 and 3, and packet 2 is lost on the way. With TCP, the receiver acknowledges what arrived, the sender notices 2 is missing and sends it again, so all three arrive in order. With UDP there are no acknowledgments: 1 and 3 arrive and 2 is simply gone, which is fine for a live call."
      legend={[
        { color: COLORS.blue, label: "Data" },
        { color: COLORS.green, label: "TCP acknowledgment" },
      ]}
      size={{ wide: [720, 330], narrow: [340, 380] }}
      loop={LOOP}
    >
      {(narrow) => {
        const a = narrow ? 40 : 110;
        const b = narrow ? 300 : 610;
        const mid = (a + b) / 2;
        const rows = narrow ? [90, 270] : [80, 240];
        const send = (y: number, n: number, at: number, lost = false) => (
          <g key={`${y}-${n}-${at}`}>
            <Packet points={[{ x: a, y }, { x: lost ? mid : b, y }]} from={at} to={at + (lost ? TRAVEL / 2 : TRAVEL)} color={COLORS.blue} text={String(n)} />
            {lost ? <Cross x={mid} y={y} at={at + TRAVEL / 2} span={1.2} /> : <Pulse x={b} y={y} at={at + TRAVEL} color={COLORS.blue} />}
          </g>
        );
        return (
          <>
            {rows.map((y, i) => (
              <g key={y}>
                <line x1={a} y1={y} x2={b} y2={y} stroke={INK.faint} strokeOpacity={0.6} strokeWidth={2.5} />
                <Device x={a} y={y} glyph="host" label="Sender" />
                <Device x={b} y={y} glyph="server" label="Receiver" />
                <Label x={narrow ? a - 20 : 24} y={narrow ? y - 40 : y + 5} text={i === 0 ? "TCP" : "UDP"} size={15} weight={800} color={i === 0 ? COLORS.green : COLORS.amber} anchor="start" />
              </g>
            ))}
            {send(rows[0], 1, 0.2)}
            {send(rows[0], 2, 0.8, true)}
            {send(rows[0], 3, 1.4)}
            <Packet points={[{ x: b, y: rows[0] + 8 }, { x: a, y: rows[0] + 8 }]} from={3.4} to={5} color={COLORS.green} text="A" />
            <Show from={3.4} to={6.8}>
              <Tag x={mid} y={rows[0] - 30} text="ACK: got 1 and 3, still need 2" color={COLORS.green} />
            </Show>
            {send(rows[0], 2, 5.3)}
            <Show from={5.3 + TRAVEL} to={LOOP}>
              <Tag x={narrow ? mid : b} y={rows[0] + (narrow ? 50 : 52)} text="1 2 3: all delivered" color={COLORS.green} />
            </Show>

            {send(rows[1], 1, 0.2)}
            {send(rows[1], 2, 0.8, true)}
            {send(rows[1], 3, 1.4)}
            <Show from={1.4 + TRAVEL} to={LOOP}>
              <Tag x={narrow ? mid : b} y={rows[1] + (narrow ? 50 : 52)} text="1 _ 3: no resend, no delay" color={COLORS.amber} />
            </Show>
          </>
        );
      }}
    </AnimatedFigure>
  );
}
