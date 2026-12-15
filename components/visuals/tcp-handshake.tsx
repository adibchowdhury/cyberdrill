"use client";

import { useState } from "react";
import { ChoiceButton, Detail, StepControls, VisualFrame } from "@/components/visuals/frame";

type Step = {
  arrow: "none" | "right" | "left" | "lost";
  label: string;
  client: string;
  server: string;
  text: string;
  tone?: "neutral" | "danger" | "success" | "warning";
};

const scenarios: Record<string, { label: string; steps: Step[] }> = {
  open: {
    label: "Port is open",
    steps: [
      { arrow: "none", label: "Start", client: "CLOSED", server: "LISTEN", text: "The server has a service listening on port 443. The client has no connection yet." },
      { arrow: "right", label: "SYN", client: "SYN-SENT", server: "LISTEN", text: "The client sends SYN from an ephemeral port to port 443: it asks to open a connection." },
      { arrow: "left", label: "SYN-ACK", client: "SYN-SENT", server: "SYN-RECEIVED", text: "The server agrees. SYN-ACK acknowledges the client's SYN and offers the server's own." },
      { arrow: "right", label: "ACK", client: "ESTABLISHED", server: "ESTABLISHED", text: "The client confirms. The connection is established and data can flow.", tone: "success" },
      { arrow: "right", label: "FIN", client: "FIN-WAIT", server: "ESTABLISHED", text: "To close gracefully, one side sends FIN. The other side acknowledges and later sends its own FIN." },
      { arrow: "none", label: "Closed", client: "CLOSED", server: "CLOSED", text: "Both sides have closed the connection. A graceful close ends with FIN, not RST." },
    ],
  },
  refused: {
    label: "Nothing listening (refused)",
    steps: [
      { arrow: "none", label: "Start", client: "CLOSED", server: "No listener", text: "The server is reachable, but no service is listening on the port." },
      { arrow: "right", label: "SYN", client: "SYN-SENT", server: "No listener", text: "The client sends SYN to the port." },
      { arrow: "left", label: "RST", client: "CLOSED", server: "No listener", text: "The host answers with RST, an immediate reset. The test fails fast with \"connection refused\".", tone: "danger" },
      { arrow: "none", label: "Diagnosis", client: "CLOSED", server: "No listener", text: "A reply came back, so the network path works. Check that the service is running and bound to the right port.", tone: "warning" },
    ],
  },
  dropped: {
    label: "Traffic dropped (timeout)",
    steps: [
      { arrow: "none", label: "Start", client: "CLOSED", server: "Unknown", text: "A firewall sits in the path, or the host is unreachable." },
      { arrow: "right", label: "SYN", client: "SYN-SENT", server: "Unknown", text: "The client sends SYN." },
      { arrow: "lost", label: "SYN (retry)", client: "SYN-SENT", server: "Unknown", text: "No reply arrives. The client retries the SYN a few times, waiting longer each time.", tone: "danger" },
      { arrow: "none", label: "Timed out", client: "CLOSED", server: "Unknown", text: "The attempt times out. Silence points to something dropping the traffic. Check firewalls, routes and whether the host is up.", tone: "warning" },
    ],
  },
};

export function TcpHandshake() {
  const [scenario, setScenario] = useState<keyof typeof scenarios>("open");
  const [step, setStep] = useState(0);
  const story = scenarios[scenario];
  const current = story.steps[step];
  const arrowText = { none: "", right: "→", left: "←", lost: "→ ✕" }[current.arrow];

  return (
    <VisualFrame
      title="TCP three-way handshake"
      caption="What each outcome looks like: an answer (SYN-ACK or RST) versus silence."
      description="A client and server step through the TCP handshake in three cases: the port is open and the connection is established then closed with FIN, nothing is listening and the server replies with RST, and a firewall drops the SYN so the attempt times out."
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
      <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-[13px]">
        <div className="rounded-lg border border-line bg-background px-2 py-2">
          <p className="font-semibold text-foreground">Client</p>
          <p className="font-mono text-muted">{current.client}</p>
        </div>
        <p className="min-w-16 text-center font-mono text-foreground">
          <span aria-hidden="true">{arrowText}</span> {current.label}
        </p>
        <div className="rounded-lg border border-line bg-background px-2 py-2">
          <p className="font-semibold text-foreground">Server</p>
          <p className="font-mono text-muted">{current.server}</p>
        </div>
      </div>
      <div className="mt-3" aria-live="polite">
        <Detail tone={current.tone}>{current.text}</Detail>
      </div>
      <div className="mt-3">
        <StepControls step={step} total={story.steps.length} onBack={() => setStep(step - 1)} onNext={() => setStep(step + 1)} />
      </div>
    </VisualFrame>
  );
}
