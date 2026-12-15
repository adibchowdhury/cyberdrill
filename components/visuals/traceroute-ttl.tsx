"use client";

import { useState } from "react";
import { ChoiceButton, Detail, StepControls, VisualFrame } from "@/components/visuals/frame";

type Hop = { name: string; ip: string; router: boolean };

const hops: Hop[] = [
  { name: "Router 1", ip: "10.0.10.1", router: true },
  { name: "Router 2", ip: "203.0.113.1", router: true },
  { name: "Router 3", ip: "198.51.100.1", router: true },
  { name: "Server", ip: "192.0.2.80", router: false },
];

export function TracerouteTtl() {
  const [silent, setSilent] = useState(false);
  const [step, setStep] = useState(0);
  const ttl = step + 1;
  const hop = hops[step];
  const hidden = silent && step === 1;

  const lines = hops.slice(0, step + 1).map((item, index) =>
    silent && index === 1 ? `${index + 1}   *   Request timed out.` : `${index + 1}   ${index === 3 ? "4 ms" : `${index + 1} ms`}   ${item.ip}`,
  );

  let text: string;
  let tone: "neutral" | "danger" | "success" | "warning" = "neutral";
  if (!hop.router) {
    text = `TTL ${ttl}: the probe survives every router and reaches ${hop.ip}. The server answers with an ICMP echo reply (the type tracert on Windows uses). The trace is complete.`;
    tone = "success";
  } else if (hidden) {
    text = `TTL ${ttl}: ${hop.name} drops the probe at TTL 0, but it is set not to send ICMP Time Exceeded. tracert prints * for this hop. Traffic still passes through it, as the next hop proves.`;
    tone = "warning";
  } else {
    text = `TTL ${ttl}: ${hop.name} subtracts 1 and the TTL reaches 0, so it discards the probe and sends back ICMP Time Exceeded (type 11) from ${hop.ip}. That reply reveals the hop.`;
  }

  return (
    <VisualFrame
      title="Traceroute raises the TTL one hop at a time"
      caption="Times shown are illustrative. Linux traceroute sends UDP probes by default and the last hop answers port unreachable instead of echo reply."
      description="A client sends probes toward a server through three routers. The first probe has TTL 1 and the first router replies with ICMP Time Exceeded. Each following probe has a TTL one higher, so the next router replies, until a probe reaches the server, which answers with an echo reply. A toggle makes router 2 stay silent, which shows as an asterisk."
    >
      <div className="flex flex-wrap gap-2">
        <ChoiceButton pressed={silent} onClick={() => setSilent(!silent)}>
          Router 2 does not send ICMP replies
        </ChoiceButton>
      </div>
      <ol className="mt-3 grid grid-cols-2 gap-2 min-[720px]:grid-cols-5" aria-label="Path from the client to the server">
        <li className="rounded-lg border border-line bg-background px-2 py-2 text-[13px]">
          <p className="font-semibold text-foreground">Client</p>
          <p className="font-mono text-muted">10.0.10.57</p>
          <p className="mt-1 text-accent">Sends TTL {ttl}</p>
        </li>
        {hops.map((item, index) => {
          const reached = index <= step;
          const here = index === step;
          return (
            <li key={item.ip} className={`rounded-lg border px-2 py-2 text-[13px] ${here ? "border-accent bg-selected" : "border-line bg-background"}`}>
              <p className="font-semibold text-foreground">{item.name}</p>
              <p className="font-mono text-muted">{item.ip}</p>
              <p className={here ? "mt-1 text-accent" : "mt-1 text-muted"}>
                {here
                  ? item.router
                    ? hidden
                      ? "Drops it, stays silent"
                      : "TTL hits 0: replies"
                    : "Replies"
                  : reached
                    ? "Forwards it"
                    : "Not reached"}
              </p>
            </li>
          );
        })}
      </ol>
      <div className="mt-3" aria-live="polite">
        <Detail tone={tone}>{text}</Detail>
      </div>
      <pre className="mt-3 overflow-x-auto rounded-lg border border-line bg-background px-3 py-2 font-mono text-[13px] leading-5 text-foreground" aria-label="tracert output so far">
        {`tracert 192.0.2.80\n${lines.join("\n")}`}
      </pre>
      <div className="mt-3">
        <StepControls step={step} total={hops.length} onBack={() => setStep(step - 1)} onNext={() => setStep(step + 1)} />
      </div>
    </VisualFrame>
  );
}
