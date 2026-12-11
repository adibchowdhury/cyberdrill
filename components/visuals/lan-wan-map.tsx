"use client";

import { useState } from "react";
import { Detail, VisualFrame } from "@/components/visuals/frame";
import { Glyph } from "@/components/visuals/glyphs";

type Part = "lan" | "wan" | "internet";

const copy: Record<Part, string> = {
  lan: "A network in one location, fast and owned by the organization, usually built with switches and Wi-Fi.",
  wan: "A link that connects LANs across cities or countries, usually rented from a service provider.",
  internet: "The largest WAN: a global network of networks run by many providers.",
};

function cardClass(pressed: boolean) {
  return `cursor-pointer rounded-lg border px-3 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface min-h-11 ${
    pressed ? "border-accent bg-selected" : "border-line bg-background hover:border-accent"
  }`;
}

export function LanWanMap() {
  const [part, setPart] = useState<Part | null>(null);

  return (
    <VisualFrame
      title="LAN, WAN and the internet"
      caption="LANs are the sites you own. A WAN joins them. The internet is the largest WAN."
      description="Two office LANs, each with hosts behind a switch and a router, joined by a WAN link and connected to an internet cloud. Choosing LAN, WAN, or Internet highlights that part and shows a one-line definition."
    >
      <div className="grid items-stretch gap-3 min-[720px]:grid-cols-[1fr_auto_1fr]">
        {(["Office A", "WAN", "Office B"] as const).map((name) =>
          name === "WAN" ? (
            <button key={name} type="button" aria-pressed={part === "wan"} onClick={() => setPart("wan")} className={`${cardClass(part === "wan")} min-[720px]:self-center`}>
              <span className="block text-center text-sm font-semibold">WAN</span>
              <span className="mt-1 block text-center text-[13px] text-muted">Between the sites</span>
            </button>
          ) : (
            <button key={name} type="button" aria-pressed={part === "lan"} onClick={() => setPart("lan")} className={cardClass(part === "lan")}>
              <span className="block text-sm font-semibold text-foreground">{name}</span>
              <span className="mt-2 flex flex-wrap items-center justify-center gap-1">
                <Glyph name="host" />
                <Glyph name="switch" />
                <Glyph name="router" />
              </span>
              <span className="mt-1 block text-center text-[13px] text-muted">Hosts, switch, router</span>
            </button>
          ),
        )}
      </div>
      <button type="button" aria-pressed={part === "internet"} onClick={() => setPart("internet")} className={`${cardClass(part === "internet")} mt-3 w-full`}>
        <span className="flex items-center justify-center gap-2">
          <Glyph name="cloud" />
          <span className="text-sm font-semibold">Internet</span>
        </span>
      </button>
      <div className="mt-3">
        <Detail>{part ? copy[part] : "Choose a LAN, the WAN link, or the internet."}</Detail>
      </div>
    </VisualFrame>
  );
}
