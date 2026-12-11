"use client";

import { useState } from "react";
import { Detail, VisualFrame } from "@/components/visuals/frame";
import { Glyph, type GlyphName } from "@/components/visuals/glyphs";

const devices: { id: string; name: string; glyph: GlyphName; job: string; layer: string; checks: string }[] = [
  {
    id: "switch",
    name: "Switch",
    glyph: "switch",
    job: "Connects devices within a LAN and forwards frames using MAC addresses.",
    layer: "Layer 2",
    checks: "Forwards each frame by its destination MAC address.",
  },
  {
    id: "router",
    name: "Router",
    glyph: "router",
    job: "Connects different networks and forwards packets using IP addresses. The default gateway is a router.",
    layer: "Layer 3",
    checks: "Forwards each packet by its destination IP address.",
  },
  {
    id: "firewall",
    name: "Firewall",
    glyph: "firewall",
    job: "Filters traffic between networks according to security rules.",
    layer: "Layers 3 and 4",
    checks: "Checks the traffic against its security rules.",
  },
  {
    id: "ap",
    name: "Access point",
    glyph: "ap",
    job: "Connects Wi-Fi devices to the wired network.",
    layer: "Layer 2",
    checks: "Bridges Wi-Fi clients onto the wired LAN.",
  },
  {
    id: "wlc",
    name: "Wireless controller",
    glyph: "controller",
    job: "Centrally manages many access points.",
    layer: "Manages the layer 2 access points",
    checks: "Checks and pushes configuration to the access points.",
  },
  {
    id: "modem",
    name: "Modem / ONT",
    glyph: "modem",
    job: "Connects to the service provider line: cable, DSL, or fiber.",
    layer: "Layer 1",
    checks: "Converts the provider signal for the local network.",
  },
  {
    id: "lb",
    name: "Load balancer",
    glyph: "balancer",
    job: "Spreads traffic across several servers.",
    layer: "Layer 4",
    checks: "Forwards each request to one of the servers.",
  },
];

export function DeviceRoles() {
  const [selected, setSelected] = useState(devices[0].id);
  const device = devices.find((item) => item.id === selected) ?? devices[0];

  return (
    <VisualFrame
      title="What each device does"
      caption="The role tells you what a device forwards or checks, and which layer to test."
      description="A grid of network devices. Choosing one shows its job, the OSI layer it mainly works at, and what it forwards or checks."
    >
      <div className="grid grid-cols-2 gap-2 min-[720px]:grid-cols-4">
        {devices.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item.id === selected}
            onClick={() => setSelected(item.id)}
            className={`cursor-pointer rounded-lg border px-2 py-2 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface min-h-11 ${
              item.id === selected ? "border-accent bg-selected" : "border-line bg-background hover:border-accent"
            }`}
          >
            <span className="mx-auto flex justify-center">
              <Glyph name={item.glyph} />
            </span>
            <span className="mt-1 block text-[13px] font-medium text-foreground">{item.name}</span>
          </button>
        ))}
      </div>
      <div className="mt-3" aria-live="polite">
        <Detail>
          <p className="font-semibold">{device.name}</p>
          <p className="mt-1">
            <span className="text-muted">Job. </span>
            {device.job}
          </p>
          <p className="mt-1">
            <span className="text-muted">OSI layer. </span>
            {device.layer}
          </p>
          <p className="mt-1">
            <span className="text-muted">Forwards or checks. </span>
            {device.checks}
          </p>
        </Detail>
      </div>
    </VisualFrame>
  );
}
