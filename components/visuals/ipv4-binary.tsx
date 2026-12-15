"use client";

import { useState } from "react";
import { fieldClass, VisualFrame } from "@/components/visuals/frame";
import { octetBits } from "@/components/visuals/ipv4-addressing-utils";

const weights = [128, 64, 32, 16, 8, 4, 2, 1];

function parseOctet(text: string): number | null {
  if (!/^\d{1,3}$/.test(text.trim())) return null;
  const value = Number(text);
  return value <= 255 ? value : null;
}

export function Ipv4Binary() {
  const [octets, setOctets] = useState([10, 0, 10, 20]);
  const [drafts, setDrafts] = useState(["10", "0", "10", "20"]);

  function setOctet(index: number, value: number) {
    setOctets((current) => current.map((item, i) => (i === index ? value : item)));
    setDrafts((current) => current.map((item, i) => (i === index ? String(value) : item)));
  }

  function setDraft(index: number, text: string) {
    setDrafts((current) => current.map((item, i) => (i === index ? text : item)));
    const parsed = parseOctet(text);
    if (parsed !== null) setOctets((current) => current.map((item, i) => (i === index ? parsed : item)));
  }

  const invalid = drafts.map((draft) => parseOctet(draft) === null);
  const dotted = octets.join(".");
  const binary = octets.map(octetBits).join(".");
  const whole = octets.reduce((sum, octet) => sum * 256 + octet, 0);

  return (
    <VisualFrame
      title="An IPv4 address is 32 bits"
      caption="Each octet is 8 bits. Turn a bit on and its value is added to the octet: 128 + 64 = 192."
      description="Four octets of eight bits each. Each octet has a decimal field and eight bit buttons worth 128, 64, 32, 16, 8, 4, 2 and 1. Editing the decimal number changes the bits, and toggling a bit changes the decimal number. The full address is shown in dotted decimal and in dotted binary. Valid octet values are 0 to 255."
    >
      <div className="grid gap-3 min-[720px]:grid-cols-2">
        {octets.map((octet, index) => {
          const bits = octetBits(octet);
          const inputId = `ipv4-binary-octet-${index}`;
          return (
            <div key={index} className="rounded-lg border border-line bg-background p-2">
              <label htmlFor={inputId} className="text-[13px] font-medium text-foreground">
                Octet {index + 1} (decimal)
              </label>
              <input
                id={inputId}
                className={fieldClass}
                inputMode="numeric"
                autoComplete="off"
                value={drafts[index]}
                aria-invalid={invalid[index]}
                aria-describedby={invalid[index] ? `${inputId}-error` : undefined}
                onChange={(event) => setDraft(index, event.target.value)}
              />
              {invalid[index] ? (
                <p id={`${inputId}-error`} className="mt-1 text-[13px] text-danger">
                  Must be a whole number from 0 to 255. Showing the last valid value, {octet}.
                </p>
              ) : null}
              <div className="mt-2 grid grid-cols-8 gap-1" role="group" aria-label={`Octet ${index + 1} bits`}>
                {weights.map((weight, bit) => {
                  const on = bits[bit] === "1";
                  return (
                    <button
                      key={weight}
                      type="button"
                      aria-pressed={on}
                      aria-label={`Octet ${index + 1}, bit worth ${weight}`}
                      onClick={() => setOctet(index, on ? octet - weight : octet + weight)}
                      className={`flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-md border px-0 text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
                        on ? "border-accent bg-selected font-semibold text-foreground" : "border-line bg-surface text-muted"
                      }`}
                    >
                      <span className="font-mono text-sm">{on ? "1" : "0"}</span>
                      <span className="text-[11px]">{weight}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-1 text-[13px] text-muted">
                {weights.filter((_, bit) => bits[bit] === "1").join(" + ") || "no bits on"} = {octet}
              </p>
            </div>
          );
        })}
      </div>
      <dl aria-live="polite" className="mt-3 grid gap-2 text-[13px]">
        <div className="rounded-lg border border-line bg-background px-3 py-2">
          <dt className="text-muted">Dotted decimal</dt>
          <dd className="font-mono text-foreground">{dotted}</dd>
        </div>
        <div className="rounded-lg border border-line bg-background px-3 py-2">
          <dt className="text-muted">Dotted binary (32 bits)</dt>
          <dd className="break-all font-mono text-foreground">{binary}</dd>
        </div>
        <div className="rounded-lg border border-line bg-background px-3 py-2">
          <dt className="text-muted">The same 32 bits read as one number</dt>
          <dd className="font-mono text-foreground">{whole.toLocaleString("en-US")}</dd>
        </div>
      </dl>
    </VisualFrame>
  );
}
