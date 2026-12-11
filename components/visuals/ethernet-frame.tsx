"use client";

import { useState } from "react";
import { Detail, VisualFrame } from "@/components/visuals/frame";

const fields = [
  {
    id: "preamble",
    name: "Preamble",
    weight: 8,
    holds: "A run of bits so the receiver can lock onto the signal before the frame.",
    example: "Alternating 1s and 0s, then the start frame delimiter.",
  },
  {
    id: "dest",
    name: "Destination MAC",
    weight: 6,
    holds: "The device this frame is for, on this local link only.",
    example: "00:15:5d:0a:14:2c. A broadcast uses FF:FF:FF:FF:FF:FF.",
  },
  {
    id: "src",
    name: "Source MAC",
    weight: 6,
    holds: "The device that sent the frame on this link.",
    example: "00:15:5d:11:22:33",
  },
  {
    id: "type",
    name: "EtherType",
    weight: 2,
    holds: "Which protocol is inside the frame.",
    example: "0x0800 = IPv4",
  },
  {
    id: "payload",
    name: "Payload",
    weight: 46,
    holds: "The packet carried in the frame. Normally 46 to 1,500 bytes.",
    example: "An IP packet, padded to 46 bytes if it is shorter.",
  },
  {
    id: "fcs",
    name: "FCS",
    weight: 4,
    holds: "The frame check sequence. The receiver drops the frame when the check fails.",
    example: "A 4-byte error check over the frame.",
  },
];

export function EthernetFrame() {
  const [selected, setSelected] = useState("type");
  const field = fields.find((item) => item.id === selected) ?? fields[3];

  return (
    <VisualFrame
      title="Inside an Ethernet frame"
      caption="Wider fields take more bytes. The payload is the large part, normally 46 to 1,500 bytes."
      description="A horizontal Ethernet frame with preamble, destination MAC, source MAC, EtherType, payload, and FCS. Choosing a field shows what it holds and an example value. EtherType 0x0800 means IPv4."
    >
      <div className="flex flex-col gap-2 min-[760px]:flex-row min-[760px]:items-stretch">
        {fields.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item.id === selected}
            onClick={() => setSelected(item.id)}
            className={`cursor-pointer rounded-md border px-2 py-2 text-left text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface min-h-11 min-[760px]:min-w-[4.5rem] ${
              item.id === selected ? "border-accent bg-selected text-foreground" : "border-line bg-background text-foreground"
            }`}
            style={{ flexGrow: item.weight }}
          >
            <span className="block font-semibold">{item.name}</span>
            <span className="mt-2 block h-2 rounded-full bg-accent min-[760px]:hidden" style={{ width: `${Math.max(8, (item.weight / 46) * 100)}%` }} />
          </button>
        ))}
      </div>
      <div className="mt-3" aria-live="polite">
        <Detail>
          <p className="font-semibold">{field.name}</p>
          <p className="mt-1">{field.holds}</p>
          <p className="mt-1 font-mono text-accent">{field.example}</p>
        </Detail>
      </div>
    </VisualFrame>
  );
}
