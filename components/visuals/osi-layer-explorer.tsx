"use client";

import { useState } from "react";
import { Detail, VisualFrame } from "@/components/visuals/frame";

const layers = [
  {
    n: 7,
    name: "Application",
    job: "Network services that applications use.",
    protocols: "HTTP, DNS, SMTP, SSH",
    devices: "Hosts and servers",
    failure: "Misconfigured web server",
    color: "var(--color-expert)",
  },
  {
    n: 6,
    name: "Presentation",
    job: "Data formats, encoding and encryption.",
    protocols: "TLS is often placed here",
    devices: "The two endpoints",
    failure: "Data the other side cannot decode",
    color: "var(--color-accent)",
  },
  {
    n: 5,
    name: "Session",
    job: "Sets up and manages the conversation between applications.",
    protocols: "The conversation between the applications",
    devices: "The two applications",
    failure: "The conversation drops",
    color: "var(--color-primary)",
  },
  {
    n: 4,
    name: "Transport",
    job: "End-to-end delivery between applications, using ports.",
    protocols: "TCP and UDP",
    devices: "Hosts",
    failure: "A blocked port",
    color: "var(--color-success)",
  },
  {
    n: 3,
    name: "Network",
    job: "Logical addressing and routing between networks.",
    protocols: "IP",
    devices: "Routers",
    failure: "Wrong IP address or a missing route",
    color: "var(--color-warning)",
  },
  {
    n: 2,
    name: "Data link",
    job: "Delivery on the local link, using MAC addresses.",
    protocols: "Ethernet and Wi-Fi",
    devices: "Switches",
    failure: "Wrong VLAN on a switch port",
    color: "var(--color-terminal-response)",
  },
  {
    n: 1,
    name: "Physical",
    job: "Bits as electrical, light, or radio signals.",
    protocols: "Cables, connectors and transceivers",
    devices: "Cables, connectors and transceivers",
    failure: "unplugged cable",
    color: "var(--color-muted)",
  },
];

export function OsiLayerExplorer() {
  const [selected, setSelected] = useState(1);
  const layer = layers.find((item) => item.n === selected) ?? layers[6];

  return (
    <VisualFrame
      title="The seven OSI layers"
      caption="Application is on top. Pick a layer to see its job, protocols, devices, and a typical failure."
      description="Seven OSI layers stacked with layer 7 at the top. Choosing a layer shows its job, example protocols, example devices, and a typical failure. Layer 1 is an unplugged cable."
    >
      <div className="grid gap-3 min-[720px]:grid-cols-[minmax(0,16rem)_1fr]">
        <div className="grid gap-1">
          {layers.map((item) => (
            <button
              key={item.n}
              type="button"
              aria-pressed={item.n === selected}
              onClick={() => setSelected(item.n)}
              className={`cursor-pointer rounded-md border px-3 py-2 text-left text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface min-h-11 ${
                item.n === selected ? "border-accent bg-selected text-foreground" : "border-line bg-background text-foreground"
              }`}
              style={{ boxShadow: `inset 4px 0 0 ${item.color}` }}
            >
              <span className="font-semibold">{item.n}</span> {item.name}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          <Detail>
            <p className="font-semibold">
              Layer {layer.n}: {layer.name}
            </p>
            <p className="mt-2">
              <span className="text-muted">Job. </span>
              {layer.job}
            </p>
            <p className="mt-1">
              <span className="text-muted">Example protocols. </span>
              {layer.protocols}
            </p>
            <p className="mt-1">
              <span className="text-muted">Example devices. </span>
              {layer.devices}
            </p>
            <p className="mt-1 text-warning-text">
              Layer {layer.n}: {layer.failure}
            </p>
          </Detail>
        </div>
      </div>
    </VisualFrame>
  );
}
