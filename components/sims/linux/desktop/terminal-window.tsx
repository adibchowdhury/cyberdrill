"use client";

import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { prompt } from "@/lib/sims/linux/engine";
import type { MachineState } from "@/lib/sims/linux/types";
import { VM_LABELS } from "@/lib/sims/linux/desktop/lab";
import type { VmId } from "@/lib/sims/linux/desktop/lab";
import { EditorScreen } from "../editor-screen";

export type TermLine = { prompt: string; command: string; output: string };

const BANNERS: Record<VmId, string> = {
  ubuntu: "Welcome to Ubuntu 24.04.1 LTS (GNU/Linux 6.8.0-45-generic x86_64)\n\nThis is test machine ubuntu-lab. HackLynx simulation, not a real server.",
  rocky: "Activate the web console with: systemctl enable --now cockpit.socket\n\nThis is test machine rocky-lab (Rocky Linux 9). HackLynx simulation, not a real server.",
};

/** One terminal window with a tab for each test machine. Each tab is its own machine with its own history and files. */
export function TerminalWindow({
  machines,
  active,
  lines,
  onSwitch,
  onRun,
  onKey,
  onClear,
  onInterrupt,
}: {
  machines: Record<VmId, MachineState>;
  active: VmId;
  lines: Record<VmId, TermLine[]>;
  onSwitch: (vm: VmId) => void;
  onRun: (vm: VmId, command: string) => void;
  onKey: (vm: VmId, key: string) => void;
  onClear: (vm: VmId) => void;
  onInterrupt: (vm: VmId, input: string) => void;
}) {
  const state = machines[active];
  const [input, setInput] = useState("");
  const [recall, setRecall] = useState<number | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const shown = lines[active];

  useEffect(() => {
    const box = scroller.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [shown, active]);

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      onRun(active, input);
      setInput("");
      setRecall(null);
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const history = state.history;
      if (!history.length) return;
      let next = recall;
      if (event.key === "ArrowUp") next = recall === null ? history.length - 1 : Math.max(0, recall - 1);
      else next = recall === null ? null : recall + 1 >= history.length ? null : recall + 1;
      setRecall(next);
      setInput(next === null ? "" : history[next]);
    } else if (event.ctrlKey && event.key.toLowerCase() === "l") {
      event.preventDefault();
      onClear(active);
    } else if (event.ctrlKey && event.key.toLowerCase() === "c") {
      event.preventDefault();
      onInterrupt(active, input);
      setInput("");
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#0f1115] text-[#e6e6e6]">
      <div role="tablist" aria-label="Test machines" className="flex shrink-0 gap-1 border-b border-white/10 bg-[#171a21] px-2 pt-1">
        {(Object.keys(VM_LABELS) as VmId[]).map((vm) => (
          <button
            key={vm}
            type="button"
            role="tab"
            id={`tab-${vm}`}
            aria-selected={active === vm}
            aria-controls="terminal-panel"
            onClick={() => {
              onSwitch(vm);
              setInput("");
              setRecall(null);
              window.setTimeout(() => field.current?.focus(), 0);
            }}
            className={`rounded-t px-3 py-1.5 font-mono text-xs outline-none focus-visible:ring-2 focus-visible:ring-[#9ecbff] ${active === vm ? "bg-[#0f1115] text-white" : "text-[#9aa3b2] hover:bg-white/5"}`}
          >
            {machines[vm].user}@{VM_LABELS[vm]}
          </button>
        ))}
      </div>
      <div id="terminal-panel" role="tabpanel" aria-labelledby={`tab-${active}`} className="flex min-h-0 flex-1 flex-col" onClick={() => field.current?.focus()}>
        {state.editor ? (
          <EditorScreen editor={state.editor} onKey={(key) => onKey(active, key)} />
        ) : (
          <div ref={scroller} role="log" aria-live="polite" aria-label={`Terminal output on ${VM_LABELS[active]}`} className="min-h-0 flex-1 overflow-auto p-3 font-mono text-[13px] leading-relaxed">
            <pre className="whitespace-pre-wrap break-words text-[#9aa3b2]">{BANNERS[active]}</pre>
            {shown.map((line, index) => (
              <div key={index} className="mt-1">
                <pre className="whitespace-pre-wrap break-words">
                  <span className="text-[#7ee787]">{line.prompt}</span> {line.command}
                </pre>
                {line.output ? <pre className="whitespace-pre-wrap break-words">{line.output.replace(/\n$/, "")}</pre> : null}
              </div>
            ))}
            <div className="mt-1 flex items-center gap-2">
              <label htmlFor="lab-terminal-input" className="shrink-0 text-[#7ee787]">
                <span className="sr-only">Command prompt on {VM_LABELS[active]}: </span>
                {prompt(state)}
              </label>
              <input
                id="lab-terminal-input"
                key={active}
                ref={field}
                value={input}
                autoFocus
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={onKeyDown}
                className="min-w-0 flex-1 bg-transparent font-mono text-[13px] text-[#e6e6e6] caret-[#e6e6e6] outline-none"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
