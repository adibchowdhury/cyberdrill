"use client";

import { useId, useState } from "react";
import { VisualFrame } from "@/components/visuals/frame";
import { binaryOctets, formatIp, maskOf, sizeOf, usableHosts } from "@/components/visuals/ipv4-math";

const marks = [8, 16, 24, 26, 27, 28, 29, 30];

export function PrefixSize() {
  const sliderId = useId();
  const [prefix, setPrefix] = useState(24);
  const mask = maskOf(prefix);
  const total = sizeOf(prefix);
  const usable = usableHosts(prefix);
  const groups = binaryOctets(mask);
  let note = `${32 - prefix} host bits give 2^${32 - prefix} = ${total.toLocaleString("en-US")} addresses. Two are reserved (network and broadcast), so ${usable.toLocaleString("en-US")} are usable.`;
  if (prefix === 31) note = "A /31 has 2 addresses and no network or broadcast address: both are usable on a point-to-point link (RFC 3021).";
  if (prefix === 32) note = "A /32 is a single address, used for one host route or a loopback.";

  return (
    <VisualFrame
      title="What a /prefix means"
      caption="Each extra network bit halves the number of addresses. A bigger prefix number is a smaller network."
      description="Choose a prefix length from 0 to 32 with the slider or a preset button. The diagram shows the 32 mask bits split into network bits and host bits, the dotted-decimal mask, the total number of addresses and the usable hosts. For example /24 is 255.255.255.0 with 256 addresses and 254 usable hosts, and /26 is 255.255.255.192 with 64 addresses and 62 usable hosts."
    >
      <label htmlFor={sliderId} className="text-[13px] font-medium text-foreground">
        Prefix length: <span className="font-mono">/{prefix}</span>
      </label>
      <input
        id={sliderId}
        type="range"
        min={0}
        max={32}
        step={1}
        value={prefix}
        onChange={(event) => setPrefix(Number(event.target.value))}
        className="mt-1 block min-h-11 w-full accent-[var(--accent,currentColor)]"
      />
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Common prefixes">
        {marks.map((mark) => (
          <button
            key={mark}
            type="button"
            aria-pressed={prefix === mark}
            onClick={() => setPrefix(mark)}
            className={`min-h-11 cursor-pointer rounded-md border px-3 py-1.5 font-mono text-[13px] text-foreground hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${
              prefix === mark ? "border-accent bg-selected" : "border-line bg-background"
            }`}
          >
            /{mark}
          </button>
        ))}
      </div>

      <div className="mt-3 overflow-x-auto">
        <div className="flex min-w-max gap-3 font-mono text-[13px]" aria-hidden="true">
          {groups.map((group, g) => (
            <div key={g} className="flex gap-0.5">
              {group.split("").map((bit, b) => {
                const index = g * 8 + b;
                const isNetwork = index < prefix;
                return (
                  <span
                    key={index}
                    className={`flex h-7 w-5 items-center justify-center rounded border ${
                      isNetwork ? "border-accent bg-selected text-foreground" : "border-line bg-background text-muted"
                    }`}
                  >
                    {bit}
                  </span>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <p className="mt-2 text-[13px] text-muted">
        <span className="font-medium text-foreground">{prefix}</span> network bits (1s in the mask), <span className="font-medium text-foreground">{32 - prefix}</span> host bits (0s).
      </p>

      <dl className="mt-3 grid gap-2 text-[13px] min-[640px]:grid-cols-3">
        <div className="rounded-lg border border-line bg-background px-3 py-2">
          <dt className="text-muted">Subnet mask</dt>
          <dd className="font-mono text-foreground">{formatIp(mask)}</dd>
        </div>
        <div className="rounded-lg border border-line bg-background px-3 py-2">
          <dt className="text-muted">Total addresses</dt>
          <dd className="font-mono text-foreground">{total.toLocaleString("en-US")}</dd>
        </div>
        <div className="rounded-lg border border-line bg-background px-3 py-2">
          <dt className="text-muted">Usable hosts</dt>
          <dd className="font-mono text-foreground">{usable.toLocaleString("en-US")}</dd>
        </div>
      </dl>
      <p className="mt-3 text-[13px] leading-5 text-foreground" aria-live="polite">
        {note}
      </p>
    </VisualFrame>
  );
}
