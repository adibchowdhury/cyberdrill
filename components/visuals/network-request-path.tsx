"use client";

import { useEffect, useState } from "react";
import { buttonClass, usePlayback, VisualFrame } from "@/components/visuals/frame";
import { Glyph, type GlyphName } from "@/components/visuals/glyphs";

const devices: { id: string; name: string; glyph: GlyphName }[] = [
  { id: "laptop", name: "Laptop", glyph: "laptop" },
  { id: "switch", name: "Switch", glyph: "switch" },
  { id: "router", name: "Router", glyph: "router" },
  { id: "firewall", name: "Firewall", glyph: "firewall" },
  { id: "internet", name: "Internet", glyph: "cloud" },
  { id: "server", name: "Web server", glyph: "server" },
];

const order = [0, 1, 2, 3, 4, 5, 5, 4, 3, 2, 1, 0];
const last = order.length - 1;

const teaching = [
  { id: "switch", text: "Switch forwards by MAC" },
  { id: "router", text: "Router forwards by IP" },
  { id: "firewall", text: "Firewall checks rules" },
];

function noteFor(id: string, phase: "request" | "response") {
  if (id === "laptop") return phase === "response" ? "The response is back at the laptop." : "The laptop sends the request.";
  if (id === "switch") return "Switch forwards by MAC";
  if (id === "router") return "Router forwards by IP";
  if (id === "firewall") return "Firewall checks rules";
  if (id === "internet") return "The packet crosses the internet.";
  return phase === "response" ? "The web server sends the response." : "The web server receives the request.";
}

export function NetworkRequestPath() {
  const { active, reduced, replayKey } = usePlayback();
  const [step, setStep] = useState(-1);
  const [running, setRunning] = useState(false);
  const [seenReplay, setSeenReplay] = useState(replayKey);
  if (seenReplay !== replayKey) {
    setSeenReplay(replayKey);
    setRunning(!reduced);
    setStep(reduced ? last : 0);
  }

  useEffect(() => {
    if (!running || reduced || !active || step < 0 || step >= last) return;
    const id = window.setTimeout(() => setStep((value) => value + 1), 700);
    return () => window.clearTimeout(id);
  }, [running, reduced, active, step]);

  function send() {
    if (reduced) {
      setRunning(false);
      setStep(last);
      return;
    }
    setStep(0);
    setRunning(true);
  }

  const current = step < 0 ? -1 : order[step];
  const phase = step < 0 ? null : step <= 5 ? "request" : "response";
  const currentId = current < 0 ? "" : devices[current].id;
  const note = phase && currentId ? noteFor(currentId, phase) : "Press Send request to watch one packet cross the path.";

  return (
    <VisualFrame
      animated
      title="A request across the network"
      caption="A request and its response pass each device. Switches use MAC addresses, routers use IP, and firewalls check rules."
      description="Animated path of a packet from a laptop through a switch, router, firewall and the internet to a web server, then back. The switch forwards by MAC, the router forwards by IP, and the firewall checks rules."
    >
      <button type="button" className={buttonClass} onClick={send}>
        Send request
      </button>
      <ol className="mt-3 grid grid-cols-2 gap-2 min-[720px]:grid-cols-6">
        {devices.map((device, index) => {
          const on = index === current;
          return (
            <li
              key={device.id}
              className={`rounded-lg border px-2 py-2 text-center ${on ? "border-accent bg-selected" : "border-line bg-background"}`}
              aria-current={on ? "step" : undefined}
            >
              <span className="mx-auto flex justify-center">
                <Glyph name={device.glyph} />
              </span>
              <span className="mt-1 block text-[13px] font-medium text-foreground">{device.name}</span>
              <span className={`mx-auto mt-1 block h-2.5 w-2.5 rounded-full ${on ? "bg-accent" : "bg-transparent"}`} />
            </li>
          );
        })}
      </ol>
      <p aria-live="polite" className="mt-3 min-h-6 text-sm text-accent">
        {phase ? `${phase === "request" ? "Request" : "Response"}. ${note}` : note}
      </p>
      <ul className="mt-2 grid gap-1 text-[13px] min-[720px]:grid-cols-3">
        {teaching.map((item) => (
          <li key={item.id} className={currentId === item.id ? "text-accent" : "text-foreground"}>
            {item.text}
          </li>
        ))}
      </ul>
    </VisualFrame>
  );
}
