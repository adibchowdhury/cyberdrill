"use client";

import { useState } from "react";
import { ChoiceButton, Detail, fieldClass, VisualFrame } from "@/components/visuals/frame";
import { hex, hex4, longestZeroRun, parseIpv6, shorten } from "@/components/visuals/ipv6-utils";

const presets = [
  { label: "Documentation host", value: "2001:0db8:0000:0000:0000:ff00:0042:8329" },
  { label: "Two zero runs", value: "2001:0db8:0000:0000:0001:0000:0000:0001" },
  { label: "Single zero group", value: "2001:0db8:0000:0001:0000:0000:0000:0001" },
  { label: "Loopback", value: "0000:0000:0000:0000:0000:0000:0000:0001" },
];

export function Ipv6Shortener() {
  const [value, setValue] = useState(presets[0].value);
  const groups = parseIpv6(value);
  const run = groups ? longestZeroRun(groups) : null;
  const rule1 = groups ? groups.map(hex) : [];
  const zeroGroups = groups ? groups.filter((g) => g === 0).length : 0;

  let note = "";
  if (groups) {
    if (run) {
      const runs = countRuns(groups);
      note =
        runs > 1
          ? `There are ${runs} runs of zero groups. Only one can become ::, so the longest wins (the first one if they tie).`
          : `One run of ${run.length} zero groups becomes ::.`;
    } else if (zeroGroups > 0) {
      note = "A single zero group stays as 0. RFC 5952 says :: should not be used to shorten just one group.";
    } else {
      note = "No zero groups, so nothing can become ::.";
    }
  }

  return (
    <VisualFrame
      title="Shortening an IPv6 address"
      caption="Rule 1 drops leading zeros in each group. Rule 2 replaces the longest run of all-zero groups with ::, once. Output follows RFC 5952: lowercase, and :: never for a single group."
      description="Type or choose an IPv6 address. The diagram shows its eight groups, then the result of dropping leading zeros, then the final shortened form with the longest run of zero groups replaced by a double colon."
    >
      <div className="flex flex-wrap gap-2">
        {presets.map((item) => (
          <ChoiceButton key={item.label} pressed={value === item.value} onClick={() => setValue(item.value)}>
            {item.label}
          </ChoiceButton>
        ))}
      </div>
      <label className="mt-3 block text-[13px] font-medium text-foreground">
        IPv6 address (full or already shortened)
        <input
          type="text"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-invalid={groups ? undefined : true}
          className={`${fieldClass} font-mono`}
        />
      </label>
      {groups ? (
        <div className="mt-3 space-y-3" aria-live="polite">
          <Row title="Full form: 8 groups of 4 hex digits">
            {groups.map((g, i) => (
              <Chip key={i} hot={g === 0 && inRun(i, run)}>
                {hex4(g)}
              </Chip>
            ))}
          </Row>
          <Row title="Rule 1: drop leading zeros in each group">
            {rule1.map((g, i) => (
              <Chip key={i} hot={g === "0" && inRun(i, run)}>
                {g}
              </Chip>
            ))}
          </Row>
          <Row title="Rule 2: replace one run of zero groups with ::">
            <span className="break-all rounded-md border border-accent bg-selected px-2 py-1 font-mono text-sm text-foreground">{shorten(groups)}</span>
          </Row>
          <Detail>{note}</Detail>
        </div>
      ) : (
        <div className="mt-3" aria-live="polite">
          <Detail tone="danger">
            Not a valid IPv6 address. Use up to 4 hex digits per group, 8 groups, and at most one :: (which must stand for at least one group).
          </Detail>
        </div>
      )}
    </VisualFrame>
  );
}

function countRuns(groups: number[]) {
  let count = 0;
  for (let i = 0; i < groups.length; i += 1) {
    if (groups[i] === 0 && (i === 0 || groups[i - 1] !== 0)) {
      let j = i;
      while (j < groups.length && groups[j] === 0) j += 1;
      if (j - i >= 2) count += 1;
    }
  }
  return count;
}

function inRun(index: number, run: { start: number; length: number } | null) {
  return !!run && index >= run.start && index < run.start + run.length;
}

function Row({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[13px] font-semibold text-foreground">{title}</p>
      <div className="mt-1 flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

function Chip({ children, hot }: { children: React.ReactNode; hot?: boolean }) {
  return (
    <span className={`rounded-md border px-2 py-1 font-mono text-[13px] text-foreground ${hot ? "border-accent bg-selected" : "border-line bg-background"}`}>
      {children}
    </span>
  );
}
