"use client";

import { useState } from "react";
import { ChoiceButton, Detail, VisualFrame } from "@/components/visuals/frame";

type Mode = "unicast" | "broadcast" | "multicast";
type NodeId = "b" | "c" | "d" | "router" | "remote";

const modes: Record<Mode, { label: string; ip: string; mac: string; summary: string }> = {
  unicast: {
    label: "Unicast",
    ip: "10.0.10.20",
    mac: "00:15:5d:10:00:20",
    summary: "One sender to one receiver. The switch has learned which port the destination is on, so only that port gets the frame.",
  },
  broadcast: {
    label: "Broadcast",
    ip: "10.0.10.255 (subnet) or 255.255.255.255 (limited)",
    mac: "ff:ff:ff:ff:ff:ff",
    summary: "One sender to every host on the subnet. The switch floods it out every port, and every host processes it.",
  },
  multicast: {
    label: "Multicast",
    ip: "239.1.1.1",
    mac: "01:00:5e:01:01:01",
    summary: "One sender to a group. Hosts 10.0.10.20 and 10.0.10.61 joined the group 239.1.1.1; the others did not.",
  },
};

const nodes: { id: NodeId; name: string; ip: string; member?: boolean }[] = [
  { id: "b", name: "Host B", ip: "10.0.10.20", member: true },
  { id: "c", name: "Host C", ip: "10.0.10.44" },
  { id: "d", name: "Host D", ip: "10.0.10.61", member: true },
  { id: "router", name: "Router (gateway)", ip: "10.0.10.1" },
  { id: "remote", name: "Remote host", ip: "172.16.5.9" },
];

function outcome(mode: Mode, snooping: boolean, id: NodeId): { text: string; hit: boolean } {
  if (id === "remote") return { text: "Not reached. It is on another network.", hit: false };
  if (mode === "unicast") {
    if (id === "b") return { text: "Receives and processes the packet.", hit: true };
    return { text: "Does not receive it. The switch sends the frame only to Host B's port.", hit: false };
  }
  if (mode === "broadcast") {
    if (id === "router") return { text: "Receives it but does not forward it to other networks.", hit: true };
    return { text: "Receives and processes the broadcast.", hit: true };
  }
  if (id === "b" || id === "d") return { text: "Receives and processes it, because it joined the group.", hit: true };
  if (snooping) return { text: "Does not receive it. IGMP snooping keeps the group's traffic off this port.", hit: false };
  if (id === "router") return { text: "The switch floods it here too. The router does not forward it without multicast routing.", hit: false };
  return { text: "The frame arrives because the switch floods it, but the network card discards it. Not in the group.", hit: false };
}

export function TrafficTypes() {
  const [mode, setMode] = useState<Mode>("unicast");
  const [snooping, setSnooping] = useState(true);
  const current = modes[mode];

  return (
    <VisualFrame
      title="Who receives the packet?"
      caption="Host A (10.0.10.57) sends one packet. What it is addressed to decides who receives it."
      description="Host A sends a packet on the 10.0.10.0/24 subnet, which has Hosts B, C and D, a router and a remote host on another network. Choose unicast, broadcast or multicast to see which devices receive and process the packet. For multicast, turn IGMP snooping on or off to see whether the switch limits delivery to group members."
    >
      <div className="flex flex-wrap gap-2" role="group" aria-label="Traffic type">
        {(Object.keys(modes) as Mode[]).map((id) => (
          <ChoiceButton key={id} pressed={mode === id} onClick={() => setMode(id)}>
            {modes[id].label}
          </ChoiceButton>
        ))}
        {mode === "multicast" ? (
          <ChoiceButton pressed={snooping} onClick={() => setSnooping((value) => !value)}>
            IGMP snooping: {snooping ? "on" : "off"}
          </ChoiceButton>
        ) : null}
      </div>
      <div aria-live="polite" className="mt-3 grid gap-2">
        <Detail>{current.summary}</Detail>
        <dl className="grid gap-2 text-[13px] min-[640px]:grid-cols-2">
          <div className="rounded-lg border border-line bg-background px-3 py-2">
            <dt className="text-muted">Destination IP</dt>
            <dd className="break-words font-mono text-foreground">{current.ip}</dd>
          </div>
          <div className="rounded-lg border border-line bg-background px-3 py-2">
            <dt className="text-muted">Destination MAC</dt>
            <dd className="font-mono text-foreground">{current.mac}</dd>
          </div>
        </dl>
      </div>
      <ul className="mt-3 grid gap-2 min-[640px]:grid-cols-2">
        <li className="rounded-lg border border-accent bg-selected px-3 py-2 text-[13px]">
          <p className="font-medium text-foreground">Host A <span className="font-mono">10.0.10.57</span></p>
          <p className="text-muted">Sender</p>
        </li>
        {nodes.map((node) => {
          const result = outcome(mode, snooping, node.id);
          return (
            <li key={node.id} className={`rounded-lg border bg-background px-3 py-2 text-[13px] ${result.hit ? "border-success" : "border-line"}`}>
              <p className="font-medium text-foreground">
                {node.name} <span className="font-mono">{node.ip}</span>
                {mode === "multicast" && node.member ? " · group member" : ""}
              </p>
              <p className={result.hit ? "font-medium text-success-text" : "font-medium text-muted"}>{result.hit ? "Processes it" : "Does not process it"}</p>
              <p className="text-foreground">{result.text}</p>
            </li>
          );
        })}
      </ul>
    </VisualFrame>
  );
}
