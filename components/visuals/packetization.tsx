"use client";

import { useEffect, useState, type ReactNode } from "react";
import { StepControls, usePlayback, VisualFrame } from "@/components/visuals/frame";

const steps = [
  "One file, not yet split.",
  "The file is split into packets 1 through 6.",
  "Odd packets take path A. Even packets take path B.",
  "They arrive out of order: 1, 3, 2, 5, 4. Packet 6 is lost.",
  "Only packet 6 is resent.",
  "The destination puts packets 1 through 6 back in order.",
];

function Chip({ n, tone = "normal" }: { n: number | string; tone?: "normal" | "lost" | "resent" | "ok" }) {
  const toneClass =
    tone === "lost"
      ? "border-danger text-danger"
      : tone === "resent"
        ? "border-warning text-warning-text"
        : tone === "ok"
          ? "border-success text-success-text"
          : "border-accent text-accent";
  return (
    <span className={`inline-flex h-8 min-w-8 items-center justify-center rounded-md border px-1 text-[13px] font-semibold ${toneClass}`}>
      {n}
    </span>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr] items-center gap-2">
      <span className="text-[13px] text-muted">{label}</span>
      <div className="flex flex-wrap gap-1">{children}</div>
    </div>
  );
}

export function Packetization() {
  const { active, reduced, replayKey } = usePlayback();
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [seenReplay, setSeenReplay] = useState(replayKey);
  if (seenReplay !== replayKey) {
    setSeenReplay(replayKey);
    setStep(0);
    setPlaying(!reduced);
  }
  const playingNow = playing && !reduced;

  useEffect(() => {
    if (!playingNow || !active || step >= steps.length - 1) return;
    const id = window.setTimeout(() => setStep((value) => Math.min(steps.length - 1, value + 1)), 900);
    return () => window.clearTimeout(id);
  }, [playingNow, active, step]);

  function go(next: number) {
    setPlaying(false);
    setStep(next);
  }

  return (
    <VisualFrame
      animated
      title="Packets on the move"
      caption="Packets can take different paths, arrive out of order, and be resent one at a time."
      description="A file splits into six numbered packets. They travel on two paths, arrive out of order, one packet is lost and resent, then they are reassembled in order. Back, Next, and Play step through it."
    >
      <StepControls
        step={step}
        total={steps.length}
        onBack={() => go(Math.max(0, step - 1))}
        onNext={() => go(Math.min(steps.length - 1, step + 1))}
        playing={playingNow}
        playDisabled={reduced}
        onTogglePlay={() => setPlaying((value) => !value)}
      />
      <div className="mt-3 grid gap-2">
        <Row label="Source">{step === 0 ? <Chip n="File" /> : [1, 2, 3, 4, 5, 6].map((n) => <Chip key={n} n={n} />)}</Row>
        <Row label="Path A">
          {step >= 2 && step < 5 ? (
            <>
              <Chip n={1} />
              <Chip n={3} />
              <Chip n={5} />
              {step === 4 ? <Chip n={6} tone="resent" /> : null}
            </>
          ) : (
            <span className="text-[13px] text-muted">Idle</span>
          )}
        </Row>
        <Row label="Path B">
          {step === 2 ? (
            <>
              <Chip n={2} />
              <Chip n={4} />
              <Chip n={6} />
            </>
          ) : step === 3 ? (
            <>
              <Chip n={2} />
              <Chip n={4} />
              <Chip n={6} tone="lost" />
            </>
          ) : (
            <span className="text-[13px] text-muted">{step > 3 ? "Packet 6 left this path" : "Idle"}</span>
          )}
        </Row>
        <Row label="Destination">
          {step < 3 ? <span className="text-[13px] text-muted">Waiting</span> : null}
          {step === 3 || step === 4 ? [1, 3, 2, 5, 4].map((n) => <Chip key={n} n={n} />) : null}
          {step === 5 ? [1, 2, 3, 4, 5, 6].map((n) => <Chip key={n} n={n} tone="ok" />) : null}
        </Row>
      </div>
      <p aria-live="polite" className="mt-3 text-sm text-foreground">
        {steps[step]}
      </p>
    </VisualFrame>
  );
}
