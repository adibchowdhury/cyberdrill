"use client";

import { AnimatedFigure, COLORS, Glow, INK, Label, Packet, Show } from "@/components/visuals/anim";

// The sender wraps the data in a header at each layer; the receiver unwraps it in reverse.
type Part = { name: string; w: number; color: string };

const DATA: Part = { name: "Data", w: 80, color: COLORS.violet };
const TCP: Part = { name: "TCP", w: 40, color: COLORS.green };
const IP: Part = { name: "IP", w: 40, color: COLORS.blue };
const ETH: Part = { name: "Eth", w: 48, color: COLORS.amber };
const FCS: Part = { name: "FCS", w: 32, color: COLORS.amber };

const ROWS: { layer: string; pdu: string; parts: Part[] | "bits"; added?: Part[] }[] = [
  { layer: "Application", pdu: "data", parts: [DATA], added: [DATA] },
  { layer: "Transport", pdu: "segment", parts: [TCP, DATA], added: [TCP] },
  { layer: "Network", pdu: "packet", parts: [IP, TCP, DATA], added: [IP] },
  { layer: "Data link", pdu: "frame", parts: [ETH, IP, TCP, DATA, FCS], added: [ETH, FCS] },
  { layer: "Physical", pdu: "bits", parts: "bits" },
];

const FRAME_W = [ETH, IP, TCP, DATA, FCS].reduce((sum, part) => sum + part.w, 0);
const STEP = 1.1;
const WIRE: [number, number] = [5.4, 6.6];
const LOOP = 13.6;

function Pdu({ x, y, parts, align, from, glowFrom }: { x: number; y: number; parts: Part[] | "bits"; align: "end" | "start"; from: number; glowFrom: number }) {
  const h = 26;
  if (parts === "bits") {
    const left = align === "end" ? x - FRAME_W : x;
    return (
      <Show from={from} to={LOOP}>
        <rect x={left} y={y - h / 2} width={FRAME_W} height={h} rx={6} fill={INK.box} stroke={INK.boxEdge} />
        <text x={left + FRAME_W / 2} y={y + 4} textAnchor="middle" fontSize={11.5} fill={INK.muted} style={{ fontFamily: "var(--font-mono)" }}>
          0110 1011 0010 1110 0101
        </text>
      </Show>
    );
  }
  const total = parts.reduce((sum, part) => sum + part.w, 0);
  const start = align === "end" ? x - total : x;
  const lefts = parts.map((_, i) => start + parts.slice(0, i).reduce((sum, part) => sum + part.w, 0));
  return (
    <Show from={from} to={LOOP}>
      {parts.map((part, i) => {
        const left = lefts[i];
        return (
          <g key={`${part.name}-${i}`}>
            <rect x={left + 1} y={y - h / 2} width={part.w - 2} height={h} rx={5} fill={part.color} fillOpacity={0.22} stroke={part.color} strokeOpacity={0.8} />
            <text x={left + part.w / 2} y={y + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill={part.color}>
              {part.name}
            </text>
            {i === 0 && part !== DATA ? <Glow x={left + 1} y={y - h / 2} w={part.w - 2} h={h} from={glowFrom} to={glowFrom + 1} color={part.color} rx={5} /> : null}
          </g>
        );
      })}
    </Show>
  );
}

export function EncapsulationStepper() {
  return (
    <AnimatedFigure
      title="Wrapping and unwrapping"
      description="On the sender, data goes down the layers and gains a TCP header, then an IP header, then an Ethernet header and FCS trailer, and is sent as bits. On the receiver the bits come up the layers and each header is removed in reverse order until only the data is left."
      legend={[
        { color: COLORS.green, label: "Segment (TCP)" },
        { color: COLORS.blue, label: "Packet (IP)" },
        { color: COLORS.amber, label: "Frame (Ethernet)" },
      ]}
      size={{ wide: [740, 360], narrow: [340, 500] }}
      loop={LOOP}
    >
      {(narrow) => {
        if (!narrow) {
          const rowY = (r: number) => 64 + r * 60;
          const sendX = 300;
          const recvX = 440;
          return (
            <>
              <Label x={sendX - FRAME_W / 2} y={24} text="Sender adds a header at each layer" size={12} color={INK.muted} />
              <Label x={recvX + FRAME_W / 2} y={24} text="Receiver removes them" size={12} color={INK.muted} />
              {ROWS.map((row, r) => (
                <g key={row.layer}>
                  <Label x={370} y={rowY(r) - 2} text={row.layer} size={12} />
                  <Label x={370} y={rowY(r) + 13} text={row.pdu} size={11} weight={500} color={INK.muted} />
                  <Pdu x={sendX} y={rowY(r)} parts={row.parts} align="end" from={r * STEP} glowFrom={r * STEP} />
                  <Pdu x={recvX} y={rowY(r)} parts={row.parts} align="start" from={WIRE[1] + (4 - r) * STEP} glowFrom={-5} />
                </g>
              ))}
              <Packet
                points={[
                  { x: sendX, y: rowY(4) + 24 },
                  { x: recvX, y: rowY(4) + 24 },
                ]}
                from={WIRE[0]}
                to={WIRE[1]}
                color={COLORS.blue}
              />
              <line x1={sendX} y1={rowY(4) + 24} x2={recvX} y2={rowY(4) + 24} stroke={INK.faint} strokeWidth={2.5} />
            </>
          );
        }
        const right = 330;
        const sendY = (r: number) => 50 + r * 40;
        const recvY = (r: number) => 290 + (4 - r) * 40;
        return (
          <>
            <Label x={10} y={22} text="Sender" size={12} color={INK.muted} anchor="start" />
            <Label x={10} y={262} text="Receiver" size={12} color={INK.muted} anchor="start" />
            {ROWS.map((row, r) => (
              <g key={row.layer}>
                <Label x={10} y={sendY(r) + 4} text={row.pdu} size={11.5} anchor="start" />
                <Pdu x={right} y={sendY(r)} parts={row.parts} align="end" from={r * STEP} glowFrom={r * STEP} />
                <Label x={10} y={recvY(r) + 4} text={row.pdu} size={11.5} anchor="start" />
                <Pdu x={right} y={recvY(r)} parts={row.parts} align="end" from={WIRE[1] + (4 - r) * STEP} glowFrom={-5} />
              </g>
            ))}
            <line x1={right - FRAME_W / 2} y1={sendY(4) + 14} x2={right - FRAME_W / 2} y2={recvY(4) - 14} stroke={INK.faint} strokeWidth={2.5} />
            <Packet
              points={[
                { x: right - FRAME_W / 2, y: sendY(4) + 14 },
                { x: right - FRAME_W / 2, y: recvY(4) - 14 },
              ]}
              from={WIRE[0]}
              to={WIRE[1]}
              color={COLORS.blue}
            />
          </>
        );
      }}
    </AnimatedFigure>
  );
}
