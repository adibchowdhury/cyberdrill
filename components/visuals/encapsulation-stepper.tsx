"use client";

import { useState } from "react";
import { Detail, StepControls, VisualFrame } from "@/components/visuals/frame";

const steps = [
  {
    title: "Data",
    body: "The application hands over the data. Nothing has been added yet.",
  },
  {
    title: "Segment",
    body: "Transport adds a TCP header with ports. Example: source port 52341, destination port 443.",
  },
  {
    title: "Packet",
    body: "The network layer adds an IP header. Example: source 10.0.10.57, destination 203.0.113.10. The ports stay inside.",
  },
  {
    title: "Frame",
    body: "The data link adds an Ethernet header with MAC addresses and an FCS trailer. Example MACs: source 00:15:5d:0a:14:2c, destination 00:15:5d:bb:00:01.",
  },
  {
    title: "Bits",
    body: "The physical layer sends the frame as bits: electrical signals, light, or radio.",
  },
  {
    title: "Across a router",
    body: "The router strips the Ethernet header, reads the IP packet, and builds a new frame for the next link. The IP addresses stay 10.0.10.57 and 203.0.113.10. The MAC addresses change.",
  },
];

function Tag({ children, tone }: { children: string; tone: "data" | "header" | "trailer" }) {
  const toneClass = tone === "header" ? "border-accent text-accent" : tone === "trailer" ? "border-warning text-warning-text" : "border-line text-foreground";
  return <span className={`rounded-md border px-2 py-1 text-[13px] ${toneClass}`}>{children}</span>;
}

export function EncapsulationStepper() {
  const [step, setStep] = useState(0);
  const current = steps[step];

  return (
    <VisualFrame
      title="Headers on the way down"
      caption="Each layer adds a header. A router rebuilds the Ethernet header, so the MAC addresses change and the IP addresses do not."
      description="Step through encapsulation from data to a TCP segment, an IP packet, an Ethernet frame with an FCS trailer, and bits. Then a router strips and rebuilds the Ethernet header while the IP addresses stay the same."
    >
      <StepControls step={step} total={steps.length} onBack={() => setStep((value) => Math.max(0, value - 1))} onNext={() => setStep((value) => Math.min(steps.length - 1, value + 1))} />
      <p className="mt-3 text-sm font-semibold text-foreground">{current.title}</p>
      <div className="mt-3 flex flex-wrap items-center gap-1" aria-hidden="true">
        {step >= 3 ? <Tag tone="header">Ethernet MACs</Tag> : null}
        {step >= 2 ? <Tag tone="header">IP addresses</Tag> : null}
        {step >= 1 ? <Tag tone="header">TCP ports</Tag> : null}
        <Tag tone="data">Data</Tag>
        {step >= 3 && step < 5 ? <Tag tone="trailer">FCS</Tag> : null}
        {step === 4 ? <Tag tone="data">Bits on the wire</Tag> : null}
      </div>
      {step === 5 ? (
        <div className="mt-3 grid gap-2 min-[640px]:grid-cols-2">
          <Detail>
            <p className="font-semibold">Arrives at the router</p>
            <p className="mt-1 font-mono text-[13px]">MAC 00:15:5d:0a:14:2c → 00:15:5d:bb:00:01</p>
            <p className="font-mono text-[13px]">IP 10.0.10.57 → 203.0.113.10</p>
          </Detail>
          <Detail>
            <p className="font-semibold">Leaves for the next link</p>
            <p className="mt-1 font-mono text-[13px]">MAC 00:15:5d:bb:00:02 → 00:15:5d:cc:00:10</p>
            <p className="font-mono text-[13px]">IP 10.0.10.57 → 203.0.113.10</p>
          </Detail>
        </div>
      ) : null}
      <p aria-live="polite" className="mt-3 text-[13px] leading-5 text-foreground">
        {current.body}
      </p>
    </VisualFrame>
  );
}
