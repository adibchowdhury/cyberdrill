"use client";

import { useEffect, useRef, useState } from "react";
import { prompt } from "@/lib/sims/cloud/engine";
import type { CloudAction, CloudState, ShellKind } from "@/lib/sims/cloud/types";

const TABS: { shell: ShellKind; label: string }[] = [
  { shell: "bash", label: "Bash" },
  { shell: "powershell", label: "PowerShell" },
];

export function CloudTerminal({ state, dispatch }: { state: CloudState; dispatch: (action: CloudAction) => void }) {
  const [shell, setShell] = useState<ShellKind>("bash");
  const [line, setLine] = useState("");
  const [recall, setRecall] = useState(-1);
  const logRef = useRef<HTMLDivElement>(null);
  const entries = state.history.filter((entry) => entry.shell === shell);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [entries.length, shell]);

  function submit() {
    if (!line.trim()) return;
    dispatch({ type: "shell.run", shell, line });
    setLine("");
    setRecall(-1);
  }

  function onKeyDown(key: string) {
    const past = entries.map((entry) => entry.input);
    if (key === "ArrowUp" && past.length) {
      const next = Math.min(recall + 1, past.length - 1);
      setRecall(next);
      setLine(past[past.length - 1 - next]);
    } else if (key === "ArrowDown") {
      const next = Math.max(recall - 1, -1);
      setRecall(next);
      setLine(next < 0 ? "" : past[past.length - 1 - next]);
    }
  }

  return (
    <section aria-label="Terminal" className="flex h-full min-h-0 flex-col bg-[#0c0f14] text-[#e4e4e7]">
      <div role="tablist" aria-label="Shell" className="flex shrink-0 items-center gap-1 border-b border-[#2a3140] px-2 pt-1">
        {TABS.map((tab) => (
          <button
            key={tab.shell}
            type="button"
            role="tab"
            id={`cloud-tab-${tab.shell}`}
            aria-selected={shell === tab.shell}
            aria-controls="cloud-terminal-log"
            className={`rounded-t px-3 py-1 text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[#60a5fa] ${shell === tab.shell ? "bg-[#1b2230] text-white" : "text-[#a1a1aa] hover:text-white"}`}
            onClick={() => setShell(tab.shell)}
          >
            {tab.label}
          </button>
        ))}
        <span className="ml-auto pr-2 text-[11px] text-[#a1a1aa]">Your laptop terminal (not signed in until you sign in)</span>
      </div>
      <div
        ref={logRef}
        id="cloud-terminal-log"
        role="log"
        aria-live="polite"
        aria-labelledby={`cloud-tab-${shell}`}
        tabIndex={0}
        className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap break-words px-3 py-2 font-mono text-[13px] leading-5 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#60a5fa]"
      >
        {entries.length === 0 ? <p className="text-[#a1a1aa]">{shell === "bash" ? "Type az --help to start, or help for what this terminal understands." : "Try Connect-AzAccount, then Get-AzSubscription."}</p> : null}
        {entries.map((entry, index) => (
          <div key={index}>
            <p>
              <span className="text-[#86efac]">{prompt(entry.shell)}</span> {entry.input}
            </p>
            {entry.output ? <p className={entry.ok ? "" : "text-[#fca5a5]"}>{entry.output}</p> : null}
          </div>
        ))}
      </div>
      <form
        className="flex shrink-0 items-center gap-2 border-t border-[#2a3140] px-3 py-1.5 font-mono text-[13px]"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <span className="text-[#86efac]" aria-hidden="true">
          {prompt(shell)}
        </span>
        <label className="sr-only" htmlFor="cloud-terminal-input">
          {shell === "bash" ? "Bash command" : "PowerShell command"}
        </label>
        <input
          id="cloud-terminal-input"
          value={line}
          onChange={(event) => setLine(event.target.value)}
          onKeyDown={(event) => onKeyDown(event.key)}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          className="min-w-0 flex-1 bg-transparent text-[#e4e4e7] outline-none placeholder:text-[#71717a]"
          placeholder="Type a command and press Enter"
        />
      </form>
    </section>
  );
}
