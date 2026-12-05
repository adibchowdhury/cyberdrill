"use client";

import { useRef } from "react";
import type { KeyboardEvent } from "react";
import { suggestedMask } from "@/lib/sim/admin";

export function OctetBoxes({
  label,
  value,
  onChange,
  onTabOut,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  onTabOut?: () => void;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const parts = value.split(".");
  const octets = [0, 1, 2, 3].map((index) => parts[index] ?? "");

  function commit(next: string[]) {
    onChange(next.map((part) => part.replace(/\D/g, "").slice(0, 3)).join("."));
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key === "." && octets[index].length > 0 && index < 3) {
      event.preventDefault();
      refs.current[index + 1]?.focus();
    }
    if (event.key === "Tab" && !event.shiftKey && index === 3) onTabOut?.();
  }

  return (
    <div className="inline-flex items-center gap-1" role="group" aria-label={label}>
      {octets.map((octet, index) => (
        <span key={index} className="inline-flex items-center gap-1">
          {index > 0 ? <span aria-hidden="true">.</span> : null}
          <input
            ref={(node) => {
              refs.current[index] = node;
            }}
            aria-label={`${label} octet ${index + 1}`}
            inputMode="numeric"
            value={octet}
            className="h-7 w-12 rounded border border-[#8a8a8a] bg-white px-1 text-center text-sm text-[#1a1a1a] outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]"
            onChange={(event) => {
              const raw = event.target.value;
              if (raw.includes(".")) {
                const pasted = raw.split(".");
                const next = [...octets];
                pasted.forEach((part, offset) => {
                  if (index + offset < 4) next[index + offset] = part;
                });
                commit(next);
                refs.current[Math.min(3, index + Math.max(0, pasted.length - 1))]?.focus();
                return;
              }
              const next = [...octets];
              next[index] = raw;
              commit(next);
              if (raw.replace(/\D/g, "").length >= 3 && index < 3) refs.current[index + 1]?.focus();
            }}
            onPaste={(event) => {
              const text = event.clipboardData.getData("text").trim();
              if (!text.includes(".")) return;
              event.preventDefault();
              const pasted = text.split(".");
              const next = ["", "", "", ""];
              pasted.slice(0, 4).forEach((part, offset) => {
                next[offset] = part;
              });
              commit(next);
            }}
            onKeyDown={(event) => onKeyDown(event, index)}
          />
        </span>
      ))}
    </div>
  );
}

export function fillSuggestedMask(address: string, mask: string) {
  const empty = mask.split(".").filter((part) => part.length > 0).length < 4;
  if (!empty) return mask;
  return suggestedMask(address) ?? mask;
}
