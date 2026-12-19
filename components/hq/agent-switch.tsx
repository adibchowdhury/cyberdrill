"use client";

import { Power } from "lucide-react";
import { useCallback, useEffect, useState, useTransition } from "react";
import { readAgentsOn, setAgentsOn } from "@/app/hq/actions";
import { AGENT_SWITCH_PATH, HQ_REPO, HQ_REPORTS_BRANCH } from "@/lib/hq/agents";

/** Whether the agents' schedules are on, as the switch file says. A missing file means on. */
export async function readSwitch(): Promise<boolean | null> {
  // Fresh from GitHub through the server when it can; the raw file address below lags a few minutes.
  const fresh = await readAgentsOn().catch(() => null);
  if (fresh !== null) return fresh;
  try {
    const response = await fetch(`https://raw.githubusercontent.com/${HQ_REPO}/${HQ_REPORTS_BRANCH}/${AGENT_SWITCH_PATH}?t=${Date.now()}`, { cache: "no-store" });
    if (response.status === 404) return true;
    if (!response.ok) return null;
    return !/^state:\s*off\s*$/im.test(await response.text());
  } catch {
    return null;
  }
}

/** One switch for every agent's schedule, so the owner can stop all runs to save usage and start them again. */
export function AgentSwitch({ onChange }: { onChange?: (on: boolean) => void }) {
  const [on, setOn] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let live = true;
    void readSwitch().then((value) => {
      if (!live) return;
      setOn(value);
      if (value !== null) onChange?.(value);
    });
    return () => {
      live = false;
    };
  }, [onChange]);

  const flip = useCallback(() => {
    if (on === null) return;
    const next = !on;
    setError(null);
    startTransition(async () => {
      const outcome = await setAgentsOn(next).catch(() => ({ ok: false as const, error: "Could not reach the server. Try again." }));
      if (outcome.ok) {
        setOn(next);
        onChange?.(next);
      } else setError(outcome.error);
    });
  }, [on, onChange]);

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        <Power className={`h-3.5 w-3.5 shrink-0 ${on === false ? "text-muted" : "text-success"}`} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="font-medium">Agent schedules</span>{" "}
          <span className="text-muted">{on === null ? "checking…" : on ? "on" : "off: every run stops at once"}</span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={on === true}
          aria-label="Agent schedules"
          disabled={on === null || pending}
          onClick={flip}
          className={`relative h-5 w-9 shrink-0 rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:opacity-50 ${on ? "bg-success" : "bg-raised border border-line"}`}
        >
          <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-[left] ${on ? "left-[18px]" : "left-0.5"}`} />
        </button>
      </div>
      {pending ? <p className="text-muted">Saving…</p> : null}
      {error ? <p className="text-red-400">{error}</p> : null}
    </div>
  );
}
