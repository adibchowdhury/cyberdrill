"use client";

import { useEffect, useState } from "react";
import { usePlayback, VisualFrame } from "@/components/visuals/frame";

const hosts = [
  { id: "H1", group: "a" },
  { id: "H2", group: "a" },
  { id: "H3", group: "a" },
  { id: "H4", group: "b" },
  { id: "H5", group: "b" },
  { id: "H6", group: "b" },
];

export function BroadcastDomains() {
  const { active, reduced, replayKey } = usePlayback();
  const [split, setSplit] = useState(false);
  const [sender, setSender] = useState(0);
  const [revealed, setRevealed] = useState(0);
  const resetKey = `${sender}:${split}:${replayKey}`;
  const [seenKey, setSeenKey] = useState(resetKey);
  if (seenKey !== resetKey) {
    setSeenKey(resetKey);
    setRevealed(0);
  }
  const source = hosts[sender];
  const recipients = hosts.filter((host, index) => index !== sender && (!split || host.group === source.group));
  const shown = reduced ? recipients.length : revealed;

  useEffect(() => {
    if (reduced || !active || revealed >= recipients.length) return;
    const id = window.setTimeout(() => setRevealed((value) => value + 1), 350);
    return () => window.clearTimeout(id);
  }, [reduced, active, revealed, recipients.length]);

  function hostButton(index: number) {
    const host = hosts[index];
    const otherDomain = split && host.group !== source.group;
    const reached = !otherDomain && index !== sender && recipients.slice(0, shown).some((item) => item.id === host.id);
    const domain = split && host.group === "b" ? "border-success bg-complete" : "border-accent bg-selected";
    return (
      <button
        key={host.id}
        type="button"
        aria-pressed={index === sender}
        onClick={() => setSender(index)}
        className={`cursor-pointer rounded-lg border px-2 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface min-h-11 ${domain} ${
          index === sender ? "ring-2 ring-accent" : ""
        }`}
      >
        <span className="block text-sm font-semibold text-foreground">{host.id}</span>
        <span className="mt-1 block text-[13px] text-muted">
          {index === sender ? "Sends broadcast" : otherDomain ? "Other domain" : reached ? "Receives it" : "Waiting"}
        </span>
      </button>
    );
  }

  return (
    <VisualFrame
      animated
      title="How far a broadcast goes"
      caption="A switch floods a broadcast through the whole domain. A router stops it."
      description="Six hosts on a switch. One sends a broadcast and it reaches the other five. Split with a router puts three hosts on each side, and the broadcast stops at the router. Each broadcast domain has its own color."
    >
      <button
        type="button"
        aria-pressed={split}
        onClick={() => setSplit((value) => !value)}
        className={`cursor-pointer rounded-md border px-3 py-2 text-[13px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface min-h-11 ${
          split ? "border-accent bg-selected text-foreground" : "border-line bg-background text-foreground"
        }`}
      >
        Split with a router
      </button>
      {split ? (
        <div className="mt-3 grid items-center gap-3 min-[720px]:grid-cols-[1fr_auto_1fr]">
          <div>
            <p className="mb-2 text-[13px] text-accent">Broadcast domain A</p>
            <div className="grid grid-cols-3 gap-2">{[0, 1, 2].map((index) => hostButton(index))}</div>
          </div>
          <div className="rounded-lg border border-warning px-3 py-3 text-center text-[13px] text-warning-text">Router. The broadcast stops here.</div>
          <div>
            <p className="mb-2 text-[13px] text-success-text">Broadcast domain B</p>
            <div className="grid grid-cols-3 gap-2">{[3, 4, 5].map((index) => hostButton(index))}</div>
          </div>
        </div>
      ) : (
        <div className="mt-3">
          <p className="mb-2 text-[13px] text-accent">One broadcast domain</p>
          <div className="grid grid-cols-2 gap-2 min-[520px]:grid-cols-3 min-[720px]:grid-cols-6">{hosts.map((_, index) => hostButton(index))}</div>
          <p className="mt-2 text-center text-[13px] text-muted">One switch. The broadcast is flooded to every other host.</p>
        </div>
      )}
    </VisualFrame>
  );
}
