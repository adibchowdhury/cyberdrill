"use client";

import { useEffect, useState } from "react";
import { Detail, usePlayback, VisualFrame } from "@/components/visuals/frame";

type Setting = "auto" | "full" | "half";
const settings: Setting[] = ["auto", "full", "half"];

function resolve(own: Setting, other: Setting): "full" | "half" {
  if (own === "full") return "full";
  if (own === "half") return "half";
  if (other === "half") return "half";
  if (other === "full") return "half";
  return "full";
}

function label(setting: Setting) {
  if (setting === "auto") return "Auto";
  if (setting === "full") return "Full";
  return "Half";
}

export function DuplexMismatch() {
  const { active, reduced, replayKey } = usePlayback();
  const [left, setLeft] = useState<Setting>("auto");
  const [right, setRight] = useState<Setting>("auto");
  const [crc, setCrc] = useState(0);
  const [late, setLate] = useState(0);
  const signature = `${left}:${right}:${replayKey}`;
  const [seenSignature, setSeenSignature] = useState(signature);
  if (seenSignature !== signature) {
    setSeenSignature(signature);
    setCrc(0);
    setLate(0);
  }
  const leftMode = resolve(left, right);
  const rightMode = resolve(right, left);
  const mismatch = leftMode !== rightMode;
  const shownCrc = reduced && mismatch ? 1280 : crc;
  const shownLate = reduced && mismatch ? 86 : late;

  useEffect(() => {
    if (!mismatch || reduced || !active) return;
    const id = window.setInterval(() => {
      setCrc((value) => value + 19);
      setLate((value) => value + 4);
    }, 450);
    return () => window.clearInterval(id);
  }, [mismatch, reduced, active, signature]);

  const healthyText =
    left === "auto" && right === "auto"
      ? "Both sides autonegotiate and run full duplex. The link is healthy."
      : leftMode === "full"
        ? "Both sides are full duplex. The link is healthy."
        : "Both sides are half duplex. They agree, but half duplex is legacy.";

  return (
    <VisualFrame
      animated
      title="When duplex does not match"
      caption="Both ends on auto, or both set the same way, stays healthy. Full on one end and auto on the other becomes a mismatch."
      description="Choose Auto, Full, or Half for each end of a link. Matching settings are healthy. One side fixed at full and the other on auto falls back to half duplex, and CRC and late-collision counters rise while throughput drops."
    >
      <div className="grid gap-3 min-[640px]:grid-cols-2">
        {(
          [
            ["Left end", left, setLeft],
            ["Right end", right, setRight],
          ] as const
        ).map(([name, value, setValue]) => (
          <fieldset key={name} className="rounded-lg border border-line p-2">
            <legend className="px-1 text-[13px] font-medium text-foreground">{name}</legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {settings.map((setting) => (
                <button
                  key={setting}
                  type="button"
                  aria-pressed={value === setting}
                  onClick={() => setValue(setting)}
                  className={`cursor-pointer rounded-md border px-3 py-2 text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface min-h-11 ${
                    value === setting ? "border-accent bg-selected text-foreground" : "border-line bg-background text-foreground"
                  }`}
                >
                  {label(setting)}
                </button>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <div className="mt-3" aria-live="polite">
        <Detail tone={mismatch ? "danger" : "success"}>
          <p>
            Negotiated: left {leftMode}, right {rightMode}.
          </p>
          <p className="mt-1">{mismatch ? "Duplex mismatch. Traffic still passes, with late collisions on the half-duplex side, CRC errors on the other, and slow transfers." : healthyText}</p>
        </Detail>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
        <div className="rounded-lg border border-line bg-background px-3 py-2">
          <dt className="text-muted">Late collisions</dt>
          <dd className={`mt-1 font-mono text-base ${mismatch ? "text-warning-text" : "text-foreground"}`}>{shownLate}</dd>
        </div>
        <div className="rounded-lg border border-line bg-background px-3 py-2">
          <dt className="text-muted">CRC errors</dt>
          <dd className={`mt-1 font-mono text-base ${mismatch ? "text-danger" : "text-foreground"}`}>{shownCrc}</dd>
        </div>
      </dl>
    </VisualFrame>
  );
}
