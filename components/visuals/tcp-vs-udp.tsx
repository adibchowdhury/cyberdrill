"use client";

import { useState } from "react";
import { ChoiceButton, Detail, StepControls, VisualFrame } from "@/components/visuals/frame";

type Tone = "neutral" | "danger" | "success" | "warning";
type Side = { text: string; tone?: Tone };
type Step = { label: string; tcp: Side; udp: Side };

const scenarios: Record<string, { label: string; note: string; steps: Step[] }> = {
  clean: {
    label: "Every packet arrives",
    note: "With no loss, both protocols deliver the data. TCP pays for reliability with setup, acknowledgments and a close.",
    steps: [
      {
        label: "Start",
        tcp: { text: "Before any data moves, the two hosts run the three-way handshake (SYN, SYN-ACK, ACK). One round trip is spent on setup." },
        udp: { text: "No setup. The sender simply addresses a datagram to the destination IP and port." },
      },
      {
        label: "Send segment 1",
        tcp: { text: "Segment 1 (bytes 1 to 1,000) is sent. The receiver answers with an acknowledgment for the next byte it expects: 1,001." },
        udp: { text: "Datagram 1 is sent. Nothing comes back, because UDP defines no acknowledgment." },
      },
      {
        label: "Send segment 2",
        tcp: { text: "Segment 2 arrives and is acknowledged. The receiver passes the bytes to the application in order." },
        udp: { text: "Datagram 2 arrives. It is handed to the application as it is, with no ordering or delivery guarantee." },
      },
      {
        label: "Finish",
        tcp: { text: "Either side sends FIN to close gracefully. Both directions are shut down, and the connection state is cleaned up." },
        udp: { text: "Nothing to close. There was never a connection, so the exchange just ends." },
      },
    ],
  },
  loss: {
    label: "One packet is lost",
    note: "A lost packet shows the real difference: TCP notices and repairs the gap, UDP never knows unless the application checks.",
    steps: [
      {
        label: "Start",
        tcp: { text: "Handshake first (SYN, SYN-ACK, ACK). The connection is established before data is sent." },
        udp: { text: "No setup. Datagrams go out straight away." },
      },
      {
        label: "Send segment 1",
        tcp: { text: "Segment 1 arrives and is acknowledged.", tone: "success" },
        udp: { text: "Datagram 1 arrives. The sender gets no confirmation either way." },
      },
      {
        label: "Packet 2 is lost",
        tcp: { text: "Segment 2 is dropped on the way. No acknowledgment comes back, and the sender's retransmission timer keeps running.", tone: "warning" },
        udp: { text: "Datagram 2 is dropped on the way. The sender has no way to find out.", tone: "danger" },
      },
      {
        label: "Recovery or gap",
        tcp: { text: "The timer expires (or duplicate ACKs arrive) and TCP retransmits segment 2. It is acknowledged and the data arrives complete and in order.", tone: "success" },
        udp: { text: "The datagram is never resent. The receiver has a gap: in a call you hear a dropout, in a DNS query the client waits and asks again.", tone: "danger" },
      },
      {
        label: "Finish",
        tcp: { text: "FIN closes the connection. The cost of the repair was a short delay while TCP waited and resent." },
        udp: { text: "Nothing to close. Any recovery is up to the application, as in QUIC, which adds its own reliability on top of UDP." },
      },
    ],
  },
};

export function TcpVsUdp() {
  const [scenario, setScenario] = useState<keyof typeof scenarios>("clean");
  const [step, setStep] = useState(0);
  const story = scenarios[scenario];
  const current = story.steps[step];

  return (
    <VisualFrame
      title="TCP and UDP side by side"
      caption="Step through the same transfer over both protocols, with and without a lost packet."
      description="A two-column comparison of TCP and UDP sending two packets. TCP runs a handshake, acknowledges each segment, retransmits a lost segment and closes with FIN. UDP sends datagrams with no setup, no acknowledgments and no retransmission, so a lost datagram is simply missing."
    >
      <div className="flex flex-wrap gap-2">
        {Object.entries(scenarios).map(([id, item]) => (
          <ChoiceButton
            key={id}
            pressed={scenario === id}
            onClick={() => {
              setScenario(id);
              setStep(0);
            }}
          >
            {item.label}
          </ChoiceButton>
        ))}
      </div>
      <p className="mt-3 text-[13px] font-semibold text-foreground">
        Step {step + 1}: {current.label}
      </p>
      <div className="mt-2 grid gap-2 min-[720px]:grid-cols-2" aria-live="polite">
        <div>
          <p className="mb-1 text-[13px] font-semibold text-foreground">TCP: connection-oriented</p>
          <Detail tone={current.tcp.tone}>{current.tcp.text}</Detail>
        </div>
        <div>
          <p className="mb-1 text-[13px] font-semibold text-foreground">UDP: connectionless</p>
          <Detail tone={current.udp.tone}>{current.udp.text}</Detail>
        </div>
      </div>
      <p className="mt-3 text-[13px] leading-5 text-muted">{story.note}</p>
      <div className="mt-3">
        <StepControls step={step} total={story.steps.length} onBack={() => setStep(step - 1)} onNext={() => setStep(step + 1)} />
      </div>
    </VisualFrame>
  );
}
