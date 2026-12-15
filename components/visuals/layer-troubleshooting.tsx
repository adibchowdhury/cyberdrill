"use client";

import { AnimatedFigure, COLORS, Device, Glow, INK, Label, Show, Tag } from "@/components/visuals/anim";

// Bottom-up: test each layer in turn until one fails.
const CHECKS: { layer: string; test: string; result: "pass" | "fail" | "skip" }[] = [
  { layer: "L7", test: "Does the app itself work?", result: "skip" },
  { layer: "L4", test: "Test-NetConnection -Port 443", result: "fail" },
  { layer: "L3", test: "Ping the gateway, then a remote IP", result: "pass" },
  { layer: "L2", test: "Gateway's MAC in the ARP table", result: "pass" },
  { layer: "L1", test: "Link light on, cable OK", result: "pass" },
];

const SCAN = 1.4;
const LOOP = 10.5;
// Bottom row (L1) is checked first.
const startOf = (i: number) => 0.4 + (CHECKS.length - 1 - i) * (SCAN + 0.1);

function Tick({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={11} fill={COLORS.green} />
      <path d="M-4.5 0.5 L-1.2 4 L5 -3.5" stroke="#06210f" strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

function CrossMark({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={11} fill={COLORS.red} />
      <path d="M-4.5 -4.5 L4.5 4.5 M4.5 -4.5 L-4.5 4.5" stroke="#ffffff" strokeWidth={2.4} strokeLinecap="round" />
    </g>
  );
}

export function LayerTroubleshooting() {
  return (
    <AnimatedFigure
      title="Bottom-up troubleshooting"
      description="A laptop cannot open a website. Checks run from layer 1 upwards: the link, the gateway's MAC address and ping all pass, then the port 443 test fails, so the problem is at layer 4 and the application layer does not need checking."
      size={{ wide: [720, 350], narrow: [340, 400] }}
      loop={LOOP}
    >
      {(narrow) => {
        const rowX = narrow ? 10 : 200;
        const rowW = narrow ? 320 : 500;
        const top = narrow ? 104 : 30;
        const step = narrow ? 52 : 56;
        const failRow = CHECKS.findIndex((c) => c.result === "fail");
        const found = startOf(failRow) + SCAN;
        return (
          <>
            {narrow ? (
              <Device x={60} y={48} glyph="laptop" label="Laptop" />
            ) : (
              <Device x={90} y={150} glyph="laptop" label="Laptop" detail="can't open the website" />
            )}
            {narrow ? <Label x={110} y={52} text="can't open the website" size={11.5} color={INK.muted} anchor="start" /> : null}
            {CHECKS.map((check, i) => {
              const y = top + i * step;
              const from = startOf(i);
              const done = from + SCAN;
              return (
                <g key={check.layer}>
                  <rect x={rowX} y={y} width={rowW} height={step - 10} rx={9} fill={INK.box} stroke={INK.boxEdge} />
                  {check.result === "skip" ? null : (
                    <Glow x={rowX} y={y} w={rowW} h={step - 10} from={from} to={done} color={COLORS.blue} rx={9} />
                  )}
                  <text x={rowX + 14} y={y + (step - 10) / 2 + 4.5} fontSize={12} fontWeight={800} fill={INK.icon}>
                    {check.layer}
                  </text>
                  <text
                    x={rowX + 46}
                    y={y + (step - 10) / 2 + 4.5}
                    fontSize={narrow ? 11.5 : 13}
                    fill={check.result === "skip" ? INK.faint : INK.text}
                    style={check.test.startsWith("Test-") ? { fontFamily: "var(--font-mono)" } : undefined}
                  >
                    {check.test}
                  </text>
                  <circle cx={rowX + rowW - 24} cy={y + (step - 10) / 2} r={11} fill="none" stroke={INK.boxEdge} strokeWidth={2} />
                  {check.result === "pass" ? (
                    <Show from={done} to={LOOP}>
                      <Tick x={rowX + rowW - 24} y={y + (step - 10) / 2} />
                    </Show>
                  ) : null}
                  {check.result === "fail" ? (
                    <Show from={done} to={LOOP}>
                      <CrossMark x={rowX + rowW - 24} y={y + (step - 10) / 2} />
                      <rect x={rowX} y={y} width={rowW} height={step - 10} rx={9} fill="none" stroke={COLORS.red} strokeWidth={2} />
                    </Show>
                  ) : null}
                </g>
              );
            })}
            <Show from={found} to={LOOP}>
              <Tag
                x={narrow ? 170 : rowX + rowW / 2}
                y={narrow ? top + CHECKS.length * step + 12 : top + CHECKS.length * step + 14}
                text="Found it: layer 4, port 443 is blocked"
                color={COLORS.red}
                size={12}
              />
            </Show>
          </>
        );
      }}
    </AnimatedFigure>
  );
}
