"use client";

import { useId, useState } from "react";
import { usePlayback, VisualFrame } from "@/components/visuals/frame";

function formatTransfer(mbps: number) {
  const seconds = 800 / mbps;
  if (seconds >= 10) return `${seconds.toFixed(1)} seconds`;
  if (seconds >= 1) return `${seconds.toFixed(2)} seconds`;
  return `${Math.round(seconds * 1000)} ms`;
}

export function BandwidthLatency() {
  const { active, reduced, replayKey } = usePlayback();
  const [bandwidth, setBandwidth] = useState(100);
  const [distance, setDistance] = useState(1000);
  const bandwidthId = useId();
  const distanceId = useId();
  const paused = !active || reduced;
  const pipeWidth = 28 + (distance / 8000) * 72;
  const pipeHeight = 10 + (bandwidth / 1000) * 38;
  const firstByte = distance / 200;

  return (
    <VisualFrame
      animated
      title="Bandwidth and distance"
      caption="Time to first byte follows distance. Transfer time for a 100 MB file is 800 megabits divided by the bandwidth in Mbps."
      description="Two sliders change bandwidth and distance. Packets flow through a pipe that gets wider with bandwidth and longer with distance. Time to first byte grows with distance. Transfer time for a 100 MB file is 800 divided by the bandwidth in megabits per second."
    >
      <div className="grid gap-4 min-[720px]:grid-cols-2">
        <label htmlFor={bandwidthId} className="text-[13px] font-medium text-foreground">
          <span className="flex items-center justify-between gap-3">
            <span>Bandwidth</span>
            <span className="font-mono text-accent">{bandwidth} Mbps</span>
          </span>
          <input
            id={bandwidthId}
            className="mt-2 w-full accent-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            type="range"
            min={10}
            max={1000}
            step={10}
            value={bandwidth}
            onChange={(event) => setBandwidth(Number(event.target.value))}
          />
        </label>
        <label htmlFor={distanceId} className="text-[13px] font-medium text-foreground">
          <span className="flex items-center justify-between gap-3">
            <span>Distance</span>
            <span className="font-mono text-accent">{distance} km</span>
          </span>
          <input
            id={distanceId}
            className="mt-2 w-full accent-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            type="range"
            min={50}
            max={8000}
            step={50}
            value={distance}
            onChange={(event) => setDistance(Number(event.target.value))}
          />
        </label>
      </div>
      <div key={replayKey} className="relative mt-4 h-16 rounded-lg bg-background">
        <div
          className="absolute top-1/2 left-0 -translate-y-1/2 overflow-hidden rounded-full bg-line"
          style={{ width: `${pipeWidth}%`, height: pipeHeight }}
        >
          {[0, 0.6, 1.2].map((delay) => (
            <span key={delay} className="visual-packet" data-paused={paused ? "true" : "false"} style={{ animationDelay: `${delay}s` }} />
          ))}
        </div>
      </div>
      <dl className="mt-3 grid gap-2 text-[13px] min-[520px]:grid-cols-2">
        <div className="rounded-lg border border-line bg-background px-3 py-2">
          <dt className="text-muted">Time to first byte</dt>
          <dd className="mt-1 font-mono text-base text-foreground">{firstByte < 10 ? firstByte.toFixed(1) : Math.round(firstByte)} ms</dd>
        </div>
        <div className="rounded-lg border border-line bg-background px-3 py-2">
          <dt className="text-muted">Transfer time for a 100 MB file</dt>
          <dd className="mt-1 font-mono text-base text-foreground">{formatTransfer(bandwidth)}</dd>
        </div>
      </dl>
      <p className="mt-3 text-[13px] text-foreground">100 Mbps ≈ 12.5 MB/s</p>
    </VisualFrame>
  );
}
