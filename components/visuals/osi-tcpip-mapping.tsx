"use client";

import { useState } from "react";
import { Detail, VisualFrame } from "@/components/visuals/frame";

const groups = [
  {
    id: "application",
    tcp: "Application",
    osi: ["7 Application", "6 Presentation", "5 Session"],
    note: "Application covers OSI layers 5 to 7: HTTP, DNS, SMTP, SSH and DHCP.",
  },
  {
    id: "transport",
    tcp: "Transport",
    osi: ["4 Transport"],
    note: "Transport is OSI layer 4. TCP and UDP add ports, and TCP adds reliability.",
  },
  {
    id: "internet",
    tcp: "Internet",
    osi: ["3 Network"],
    note: "Internet is OSI layer 3: IP addressing and routing, plus ICMP.",
  },
  {
    id: "link",
    tcp: "Link",
    osi: ["2 Data link", "1 Physical"],
    note: "Link, also called network access, covers OSI layers 1 and 2: Ethernet, Wi-Fi and the physical media.",
  },
];

export function OsiTcpipMapping() {
  const [active, setActive] = useState<string | null>(null);
  const group = groups.find((item) => item.id === active);

  return (
    <VisualFrame
      title="OSI and TCP/IP"
      caption="Four TCP/IP layers line up with the seven OSI layers."
      description="OSI and TCP/IP side by side. Application matches OSI 5 through 7, Transport matches 4, Internet matches 3, and Link matches 1 and 2. Hovering or focusing either side highlights the match."
    >
      <div className="grid gap-2">
        <div className="hidden text-[13px] font-medium text-muted min-[640px]:grid min-[640px]:grid-cols-[1fr_auto_1fr]">
          <span>OSI</span>
          <span />
          <span>TCP/IP</span>
        </div>
        {groups.map((item) => {
          const on = active === item.id;
          return (
            <div
              key={item.id}
              className={`grid gap-2 rounded-lg border p-2 min-[640px]:grid-cols-[1fr_auto_1fr] min-[640px]:items-center ${on ? "border-accent bg-selected" : "border-line"}`}
              onMouseEnter={() => setActive(item.id)}
            >
              <div className="flex flex-wrap gap-1">
                {item.osi.map((label) => (
                  <button
                    key={label}
                    type="button"
                    onFocus={() => setActive(item.id)}
                    onClick={() => setActive(item.id)}
                    className="cursor-pointer rounded-md border border-line bg-background px-2 py-2 text-left text-[13px] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent min-h-11"
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span className="text-center text-[13px] text-accent" aria-hidden="true">
                ↔
              </span>
              <button
                type="button"
                onFocus={() => setActive(item.id)}
                onClick={() => setActive(item.id)}
                className="cursor-pointer rounded-md border border-line bg-background px-3 py-2 text-left text-[13px] font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent min-h-11"
              >
                {item.tcp}
              </button>
            </div>
          );
        })}
      </div>
      <div className="mt-3" aria-live="polite">
        <Detail>{group ? group.note : "Hover or focus a layer on either side."}</Detail>
      </div>
    </VisualFrame>
  );
}
