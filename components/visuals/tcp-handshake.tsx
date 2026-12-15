"use client";

import { AnimatedFigure, COLORS, Device, INK, Label, Packet, Pulse, Show, Tag } from "@/components/visuals/anim";

// SYN → SYN-ACK → ACK, then data. Below it, a closed port answers the SYN with RST.
const TRAVEL = 1.5;
const LOOP = 10;

const OPEN = [
  { name: "SYN", at: 0.3, forward: true, color: COLORS.blue },
  { name: "SYN-ACK", at: 2, forward: false, color: COLORS.green },
  { name: "ACK", at: 3.7, forward: true, color: COLORS.blue },
];

export function TcpHandshake() {
  return (
    <AnimatedFigure
      title="The TCP three-way handshake"
      description="The client sends SYN, the server answers SYN-ACK and the client confirms with ACK; the connection is open and data flows both ways. In the second row the client sends SYN to a port where nothing is listening, and the server answers at once with RST: connection refused."
      legend={[
        { color: COLORS.blue, label: "Client to server" },
        { color: COLORS.green, label: "Server to client" },
        { color: COLORS.red, label: "Reset" },
      ]}
      size={{ wide: [720, 330], narrow: [340, 380] }}
      loop={LOOP}
    >
      {(narrow) => {
        const a = narrow ? 40 : 110;
        const b = narrow ? 300 : 610;
        const mid = (a + b) / 2;
        const rows = narrow ? [100, 270] : [90, 240];
        const go = (y: number, forward: boolean) =>
          forward
            ? [
                { x: a, y },
                { x: b, y },
              ]
            : [
                { x: b, y },
                { x: a, y },
              ];
        return (
          <>
            {rows.map((y, i) => (
              <g key={y}>
                <line x1={a} y1={y} x2={b} y2={y} stroke={INK.faint} strokeOpacity={0.6} strokeWidth={2.5} />
                <Device x={a} y={y} glyph="laptop" label="Client" />
                <Device x={b} y={y} glyph="server" label="Server" detail={i === 0 ? "port 443 open" : "port 8443 closed"} />
              </g>
            ))}
            {OPEN.map((step) => (
              <g key={step.name}>
                <Packet points={go(rows[0], step.forward)} from={step.at} to={step.at + TRAVEL} color={step.color} />
                <Pulse x={step.forward ? b : a} y={rows[0]} at={step.at + TRAVEL} color={step.color} />
                <Show from={step.at} to={step.at + TRAVEL}>
                  <Tag x={mid} y={rows[0] - 30} text={step.name} color={step.color} size={13} />
                </Show>
              </g>
            ))}
            <Show from={5.2} to={LOOP}>
              <Tag x={mid} y={rows[0] - 30} text="Connected: data flows" color={COLORS.violet} size={13} />
            </Show>
            {[5.4, 6.4, 7.4].map((at) => (
              <g key={at}>
                <Packet points={go(rows[0] - 5, true)} from={at} to={at + TRAVEL} color={COLORS.violet} />
                <Packet points={go(rows[0] + 5, false)} from={at + 0.4} to={at + 0.4 + TRAVEL} color={COLORS.violet} />
              </g>
            ))}

            <Packet points={go(rows[1], true)} from={0.3} to={0.3 + TRAVEL} color={COLORS.blue} />
            <Show from={0.3} to={0.3 + TRAVEL}>
              <Tag x={mid} y={rows[1] - 30} text="SYN" color={COLORS.blue} size={13} />
            </Show>
            <Packet points={go(rows[1], false)} from={2} to={2 + TRAVEL} color={COLORS.red} />
            <Pulse x={a} y={rows[1]} at={2 + TRAVEL} color={COLORS.red} />
            <Show from={2} to={LOOP}>
              <Tag x={mid} y={rows[1] - 30} text="RST: connection refused" color={COLORS.red} size={13} />
            </Show>
            {narrow ? null : <Label x={mid} y={rows[1] + 62} text="No reply at all instead? Something, often a firewall, is dropping the SYN." size={11.5} color={INK.muted} />}
          </>
        );
      }}
    </AnimatedFigure>
  );
}
