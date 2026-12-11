"use client";

import { useEffect, useState } from "react";
import { usePlayback, VisualFrame } from "@/components/visuals/frame";

const last = 3;

const scenarios = {
  local: {
    label: "Same subnet",
    target: "10.0.10.20",
    steps: [
      "10.0.10.57 wants to reach 10.0.10.20 on its own subnet.",
      "ARP request, broadcast to every host: Who has 10.0.10.20? Tell 10.0.10.57.",
      "Only 10.0.10.20 replies, and the reply is unicast.",
      "The ARP cache gains 10.0.10.20 → 00:15:5d:10:00:20.",
    ],
    cache: ["10.0.10.20", "00:15:5d:10:00:20"],
    reply: "10.0.10.20",
  },
  remote: {
    label: "Destination on another network",
    target: "10.0.10.1",
    steps: [
      "10.0.10.57 wants a host on another network, so it needs the default gateway.",
      "ARP request, broadcast: Who has 10.0.10.1? Tell 10.0.10.57.",
      "Only the gateway replies, and the reply is unicast.",
      "The ARP cache gains the gateway, 10.0.10.1 → 00:15:5d:bb:00:01. The remote host is not in the cache.",
    ],
    cache: ["10.0.10.1", "00:15:5d:bb:00:01"],
    reply: "Gateway 10.0.10.1",
  },
} as const;

const nodes = ["10.0.10.57", "10.0.10.20", "10.0.10.44", "Gateway 10.0.10.1"];

export function ArpExchange() {
  const { active, reduced, replayKey } = usePlayback();
  const [scenario, setScenario] = useState<keyof typeof scenarios>("local");
  const [step, setStep] = useState(0);
  const [seenReplay, setSeenReplay] = useState(replayKey);
  if (seenReplay !== replayKey) {
    setSeenReplay(replayKey);
    setStep(0);
  }
  const story = scenarios[scenario];
  const shown = reduced ? last : step;

  useEffect(() => {
    if (reduced || !active || step >= last) return;
    const id = window.setTimeout(() => setStep((value) => value + 1), 900);
    return () => window.clearTimeout(id);
  }, [reduced, active, step, scenario]);

  return (
    <VisualFrame
      animated
      title="ARP request and reply"
      caption="On the local subnet the owner answers. For any other network, the host asks for the gateway instead."
      description="Host 10.0.10.57 broadcasts an ARP request, Who has 10.0.10.20, and only that host replies with a unicast. The sender ARP cache then gains the entry. A second scenario asks for the gateway when the destination is on another network."
    >
      <div className="flex flex-wrap gap-2">
        {(Object.keys(scenarios) as (keyof typeof scenarios)[]).map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={scenario === id}
            onClick={() => {
              setScenario(id);
              setStep(0);
            }}
            className={`cursor-pointer rounded-md border px-3 py-2 text-left text-[13px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface min-h-11 ${
              scenario === id ? "border-accent bg-selected text-foreground" : "border-line bg-background text-foreground"
            }`}
          >
            {scenarios[id].label}
          </button>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 min-[720px]:grid-cols-4">
        {nodes.map((node) => {
          const isSender = node.startsWith("10.0.10.57");
          const replies = shown >= 2 && node === story.reply;
          const hears = shown >= 1 && !isSender && !replies;
          const hot = isSender || replies;
          return (
            <div key={node} className={`rounded-lg border px-2 py-2 text-[13px] ${hot ? "border-accent bg-selected" : "border-line bg-background"}`}>
              <p className="font-mono text-foreground">{node}</p>
              <p className="mt-1 text-muted">{isSender ? "Sends the request" : replies ? "Unicast reply" : hears ? "Hears the broadcast" : "Idle"}</p>
            </div>
          );
        })}
      </div>
      <p aria-live="polite" className="mt-3 text-sm text-foreground">
        {story.steps[shown]}
      </p>
      <table className="mt-3 w-full text-left text-[13px]">
        <caption className="mb-1 text-left font-semibold text-foreground">ARP cache on 10.0.10.57</caption>
        <thead>
          <tr className="text-muted">
            <th className="py-1 pr-3 font-medium">IP address</th>
            <th className="py-1 font-medium">MAC address</th>
          </tr>
        </thead>
        <tbody>
          {shown >= 3 ? (
            <tr className="border-t border-line">
              <td className="py-1 pr-3 font-mono text-accent">{story.cache[0]}</td>
              <td className="py-1 font-mono text-accent">{story.cache[1]}</td>
            </tr>
          ) : (
            <tr>
              <td className="py-1 text-muted" colSpan={2}>
                Empty
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </VisualFrame>
  );
}
