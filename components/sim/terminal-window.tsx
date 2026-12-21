"use client";

import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { execCmd } from "@/lib/sim/cmd";
import { commit, reduce } from "@/lib/sim/engine";
import { OS_BUILD } from "@/lib/sim/types";
import { execPowerShell } from "@/lib/sim/powershell";
import type { SimWindow } from "@/lib/sim/types";
import { consoleToLaunch, useDemoInput, useDemoRun, useDemoSeed, useSim } from "./sim-context";

const POWERSHELL_HEADER = ["Windows PowerShell", "Copyright (C) Microsoft Corporation. All rights reserved.", ""];
const COMMAND_HEADER = [`Microsoft Windows [Version ${OS_BUILD}]`, "(c) Microsoft Corporation. All rights reserved.", ""];

export function TerminalWindow({ win }: { win: SimWindow }) {
  const payload = win.payload;
  if (payload.app !== "powershell" && payload.app !== "cmd") return null;
  return <TerminalSession win={win} kind={payload.app} cwd={payload.cwd} />;
}

function TerminalSession({ win, kind, cwd }: { win: SimWindow; kind: "powershell" | "cmd"; cwd: string }) {
  const { state, dispatch, restart, openLaunch, stateRef } = useSim();
  const demoTyped = useDemoInput();
  const demoRun = useDemoRun();
  const seed = useDemoSeed();
  const header = kind === "powershell" ? POWERSHELL_HEADER : COMMAND_HEADER;
  const [lines, setLines] = useState(() => seed ?? header);
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [cursor, setCursor] = useState(-1);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<import("@/lib/sim/types").Action | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const demoRunRef = demoRun;
  const remotePrefix = kind === "powershell" && state.jea?.session ? `[${state.hostname}]: ` : "";
  const prompt = kind === "powershell" ? `${remotePrefix}PS ${cwd}> ` : `${cwd}>`;
  const demo = demoTyped !== null;

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [lines, input, demoTyped]);

  function answer(line: string) {
    if (!pending) return;
    const choice = line.trim().toLowerCase();
    if (choice === "?" || choice === "help") {
      setLines((current) => [...current, `${prompt}${line}`, "Y continues, A continues for all, N skips, L skips all, S suspends."]);
      setInput("");
      return;
    }
    if (choice === "s") {
      setLines((current) => [...current, `${prompt}${line}`, "The command is suspended."]);
      setInput("");
      return;
    }
    if (choice === "n" || choice === "l" || choice === "no") {
      setLines((current) => [...current, `${prompt}${line}`]);
      setPending(null);
      setInput("");
      return;
    }
    const outcome = commit(state, pending, new Date().toISOString());
    setLines((current) => [...current, `${prompt}${line || "Y"}`, ...(outcome.error ? [outcome.error.code === "denied" ? "Access is denied." : outcome.error.path] : [])]);
    if (!outcome.error) dispatch({ type: "replace", state: outcome.state });
    setPending(null);
    setInput("");
  }

  function submit(line: string) {
    if (pending) {
      answer(line);
      return;
    }
    const current = stateRef?.current ?? state;
    const nextHistory = [...history, line];
    const context = { cwd, history: nextHistory, now: new Date() };
    const result = kind === "powershell" ? execPowerShell(current, context, line) : execCmd(current, context, line);
    if (result.clear) setLines(header);
    else setLines((existing) => [...existing, `${prompt}${line}`, ...result.lines]);
    setHistory(nextHistory);
    setCursor(-1);
    setDraft("");
    setInput("");
    if (result.confirm) setPending(result.confirm.action);
    if (result.launch) openLaunch(consoleToLaunch(result.launch));
    if (demo && stateRef) {
      let next = result.restart ? { ...result.state, desktop: current.desktop } : result.state;
      if (!result.restart && result.cwd !== cwd) next = reduce(next, { type: "ui.patch", id: win.id, payload: { app: kind, cwd: result.cwd } }, new Date().toISOString());
      dispatch({ type: "replace", state: next });
      if (result.exit) dispatch({ type: "ui.close", id: win.id });
      return;
    }
    if (result.restart) {
      dispatch({ type: "replace", state: result.state });
      restart(true);
      return;
    }
    let next = result.state;
    if (result.cwd !== cwd) next = reduce(next, { type: "ui.patch", id: win.id, payload: { app: kind, cwd: result.cwd } }, new Date().toISOString());
    if (next !== state) dispatch({ type: "replace", state: next });
    if (result.exit) dispatch({ type: "ui.close", id: win.id });
  }

  useEffect(() => {
    if (!demoRunRef) return;
    demoRunRef.current = submit;
    return () => {
      demoRunRef.current = null;
    };
  });

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      if (pending || input.trim()) submit(input);
      else setInput("");
      return;
    }
    if (event.key === "l" && event.ctrlKey) {
      event.preventDefault();
      setLines(header);
      return;
    }
    if (event.key === "c" && event.ctrlKey) {
      event.preventDefault();
      setLines((current) => [...current, `${prompt}${input}^C`]);
      setInput("");
      setCursor(-1);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (history.length === 0) return;
      const next = cursor < 0 ? history.length - 1 : Math.max(0, cursor - 1);
      if (cursor < 0) setDraft(input);
      setCursor(next);
      setInput(history[next] ?? "");
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (cursor < 0) return;
      if (cursor >= history.length - 1) {
        setCursor(-1);
        setInput(draft);
        return;
      }
      const next = cursor + 1;
      setCursor(next);
      setInput(history[next] ?? "");
    }
  }

  const dark = kind === "powershell";
  return (
    <div
      ref={scroller}
      className={`h-full overflow-auto px-3 py-2 font-mono text-[13px] leading-5 ${dark ? "bg-[#012456] text-[#f2f2f2]" : "bg-black text-[#cccccc]"}`}
      onMouseDown={() => {
        if (!demo) inputRef.current?.focus();
      }}
    >
      <div role="log" aria-live="polite" aria-label={kind === "powershell" ? "Windows PowerShell output" : "Command Prompt output"}>
        {lines.map((line, index) => (
          <div key={`${index}-${line}`} className="whitespace-pre-wrap break-all">
            {line || " "}
          </div>
        ))}
      </div>
      <form
        className="flex"
        onSubmit={(event) => {
          event.preventDefault();
          if (demo) return;
          if (pending || input.trim()) submit(input);
        }}
      >
        <span className="whitespace-pre">{prompt}</span>
        <input
          ref={inputRef}
          value={demo ? demoTyped : input}
          readOnly={demo}
          tabIndex={demo ? -1 : undefined}
          onChange={(event) => {
            if (!demo) setInput(event.target.value);
          }}
          onKeyDown={(event) => {
            if (!demo) onKeyDown(event);
          }}
          aria-label={kind === "powershell" ? "Windows PowerShell command" : "Command Prompt command"}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          className="min-w-0 flex-1 bg-transparent text-inherit outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-white"
        />
      </form>
    </div>
  );
}
