"use client";

import { AnimatedFigure, COLORS, Cross, Device, INK, Label, Packet, Pulse, Show, Tag } from "@/components/visuals/anim";

// Segments 1 to 4 leave the sender, segment 2 is lost, three duplicate ACKs come back, and 2 is resent.
const TRAVEL = 1.4;
const LOOP = 13;

export function TcpRetransmitTimeline() {
  return (
    <AnimatedFigure
      title="Loss, duplicate ACKs and a retransmit"
      description="A sender sends TCP segments 1 to 5 to a receiver and segment 2 is lost. The receiver keeps acknowledging segment 1 again for each later segment. After three duplicate acknowledgments the sender resends segment 2 without waiting for a timer, and the receiver then acknowledges everything."
      legend={[
        { color: COLORS.blue, label: "Data segment" },
        { color: COLORS.green, label: "Acknowledgment" },
        { color: COLORS.amber, label: "Duplicate ACK" },
        { color: COLORS.red, label: "Lost segment" },
      ]}
      size={{ wide: [720, 330], narrow: [340, 400] }}
      loop={LOOP}
    >
      {(narrow) => {
        const a = narrow ? 50 : 110;
        const b = narrow ? 290 : 610;
        const mid = (a + b) / 2;
        const y = narrow ? 120 : 130;
        const back = y + 40;
        const seg = (n: number, at: number, lost = false) => (
          <g key={`s${n}-${at}`}>
            <Packet points={[{ x: a, y }, { x: lost ? mid : b, y }]} from={at} to={at + (lost ? TRAVEL / 2 : TRAVEL)} color={lost ? COLORS.red : COLORS.blue} text={String(n)} />
            {lost ? <Cross x={mid} y={y} at={at + TRAVEL / 2} span={4} /> : <Pulse x={b} y={y} at={at + TRAVEL} color={COLORS.blue} />}
          </g>
        );
        const ack = (n: number, at: number, dup: boolean) => (
          <Packet key={`a${n}-${at}`} points={[{ x: b, y: back }, { x: a, y: back }]} from={at} to={at + TRAVEL} color={dup ? COLORS.amber : COLORS.green} text={String(n)} />
        );
        return (
          <>
            <line x1={a} y1={y} x2={b} y2={y} stroke={INK.faint} strokeOpacity={0.6} strokeWidth={2.5} />
            <line x1={a} y1={back} x2={b} y2={back} stroke={INK.faint} strokeOpacity={0.35} strokeWidth={2} />
            <Device x={a} y={y + 20} glyph="host" label="Sender" />
            <Device x={b} y={y + 20} glyph="server" label="Receiver" />
            {seg(1, 0.2)}
            {seg(2, 0.7, true)}
            {seg(3, 1.2)}
            {seg(4, 1.7)}
            {seg(5, 2.2)}
            {ack(1, 1.6, false)}
            {ack(1, 2.6, true)}
            {ack(1, 3.1, true)}
            {ack(1, 3.6, true)}
            <Show from={3.6 + TRAVEL} to={LOOP}>
              <Tag x={a + (narrow ? 70 : 40)} y={back + 75} text="3 duplicate ACKs: resend 2" color={COLORS.amber} />
            </Show>
            {seg(2, 5.6)}
            {ack(5, 5.6 + TRAVEL + 0.2, false)}
            <Show from={7.4} to={LOOP}>
              <Tag x={b - (narrow ? 10 : 40)} y={y - 50} text="1 to 5 delivered" color={COLORS.green} />
            </Show>
            <Label x={mid} y={narrow ? 340 : 285} text="No timer wait: fast retransmit" size={12} weight={700} color={INK.faint} />
          </>
        );
      }}
    </AnimatedFigure>
  );
}
