"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Circle, RotateCcw } from "lucide-react";
import { lessonHref } from "@/lib/path/data";
import { applyAction } from "@/lib/sims/cyber/harden/engine";
import { createBrowserStore } from "@/lib/sims/cyber/harden/persistence";
import { COMPANY, EXCEPTION_OWNERS, HOST, RECOVERY_KEY_OPTIONS, ROWS } from "@/lib/sims/cyber/harden/scenario";
import type { HardenAction, HardenProject, HardenState, HardenTool, Verdict } from "@/lib/sims/cyber/harden/types";
import { whenProgressReady } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

const store = createBrowserStore();

const TOOLS: { id: HardenTool; label: string }[] = [
  { id: "console", label: "Workstation console" },
  { id: "baseline", label: "Audit and baseline" },
  { id: "record", label: "Hardening record" },
];

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";

type Dispatch = (action: HardenAction) => void;

export function HardenWorkbench({ definition, title, eyebrow, backHref }: { definition: HardenProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<HardenState>(() => definition.initial());
  const [loaded, setLoaded] = useState(false);
  const stateRef = useRef(state);

  useEffect(() => {
    let cancelled = false;
    // Wait for account sync so the latest saved work loads, not an older copy from this browser.
    void whenProgressReady().then(() => {
      if (cancelled) return;
      const saved = store.load(definition.slug);
      if (saved) {
        stateRef.current = saved;
        setState(saved);
      }
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [definition]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  const dispatch = useCallback(
    (action: HardenAction) => {
      const next = applyAction(definition, stateRef.current, action);
      stateRef.current = next;
      setState(next);
      if (action.type === "reset") store.clear(definition.slug);
      else store.save(definition.slug, next);
    },
    [definition],
  );

  function onTabKey(event: React.KeyboardEvent, index: number) {
    const move = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!move) return;
    event.preventDefault();
    const next = TOOLS[(index + move + TOOLS.length) % TOOLS.length].id;
    dispatch({ type: "tool.open", tool: next });
    document.getElementById(`harden-tab-${next}`)?.focus();
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-background text-foreground">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line bg-surface px-4 py-2">
        <Link href={backHref} className="text-sm text-accent underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent">
          Back to learning path
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-xs uppercase tracking-wide text-muted">{eyebrow}</p>
          <h1 className="truncate text-base font-semibold">{title}</h1>
        </div>
        <p className="text-xs text-muted">HackLynx simulation · not affiliated with Microsoft or any security vendor</p>
        <button type="button" className={`${button} inline-flex items-center gap-1`} onClick={() => dispatch({ type: "reset" })}>
          <RotateCcw size={14} aria-hidden="true" /> Start over
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto min-[900px]:flex-row min-[900px]:overflow-hidden">
        <main className="flex min-h-[28rem] min-w-0 flex-1 flex-col">
          <div role="tablist" aria-label="Hardening tools" className="flex flex-wrap gap-1 border-b border-line px-3 pt-2">
            {TOOLS.map((tool, index) => (
              <button
                key={tool.id}
                id={`harden-tab-${tool.id}`}
                type="button"
                role="tab"
                aria-selected={state.tool === tool.id}
                aria-controls="harden-panel"
                tabIndex={state.tool === tool.id ? 0 : -1}
                onClick={() => dispatch({ type: "tool.open", tool: tool.id })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tool === tool.id ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {tool.label}
              </button>
            ))}
          </div>
          <div id="harden-panel" role="tabpanel" aria-labelledby={`harden-tab-${state.tool}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded ? <RecordTasks project={definition.slug} done={definition.tasks.filter((task) => task.check(state)).length} total={definition.tasks.length} complete={state.completedAt !== null} /> : null}
            {loaded && state.tool === "console" ? <Console state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "baseline" ? <Baseline /> : null}
            {loaded && state.tool === "record" ? <RecordTool state={state} dispatch={dispatch} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Ticket({ definition, state, dispatch }: { definition: HardenProject; state: HardenState; dispatch: Dispatch }) {
  const results = definition.tasks.map((task) => task.check(state));
  const ready = results.every(Boolean);
  const { ticket } = definition;
  return (
    <aside aria-label="Ticket" className="shrink-0 overflow-y-auto border-t border-line bg-surface p-4 min-[900px]:w-80 min-[900px]:border-l min-[900px]:border-t-0">
      <p className="text-xs text-muted">
        {ticket.id} · {ticket.priority} priority
      </p>
      <h2 className="mt-1 text-sm font-semibold">{ticket.title}</h2>
      <p className="mt-1 text-xs text-muted">From {ticket.from}</p>
      <p className="mt-2 text-sm">{ticket.request}</p>
      <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted">Requirements</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
        {ticket.requirements.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted">Tasks</h3>
      <ul className="mt-1 space-y-2">
        {definition.tasks.map((task, index) => (
          <li key={task.id} className="flex items-start gap-2 text-sm">
            {results[index] ? <Check size={16} className="mt-0.5 shrink-0 text-success" aria-hidden="true" /> : <Circle size={16} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />}
            <span>
              <span className="sr-only">{results[index] ? "Done: " : "Not done: "}</span>
              {task.title}
              <a className="block text-xs text-accent underline-offset-2 hover:underline" href={lessonHref(definition.path, definition.slug, task.lessonSlug)} target="_blank" rel="noreferrer">
                Review lesson {task.lesson}
              </a>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-muted" role="status">
        {state.completedAt ? "Ticket submitted. Every task passed." : ready ? "All tasks are done. Submit the ticket." : `${results.filter(Boolean).length} of ${results.length} tasks done. Progress is saved in this browser.`}
      </p>
      <button type="button" className={`${primary} mt-2`} disabled={!ready || state.completedAt !== null} onClick={() => dispatch({ type: "ticket.submit", at: new Date().toISOString() })}>
        {state.completedAt ? "Submitted" : "Submit ticket"}
      </button>
    </aside>
  );
}

function Console({ state, dispatch }: { state: HardenState; dispatch: Dispatch }) {
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "end" });
  }, [state.console.length]);
  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!input.trim()) return;
    dispatch({ type: "console.run", input });
    setInput("");
  }
  return (
    <section aria-label="Workstation console" className="flex h-full min-h-[22rem] flex-col">
      <p className="text-sm text-muted">
        An elevated PowerShell window on {HOST}, a {COMPANY} finance workstation. Type <code>help</code> to see the commands the lessons teach. Read each setting before you change it, and again afterwards.
      </p>
      <div role="log" aria-label="Console output" tabIndex={0} className="mt-3 min-h-0 flex-1 overflow-y-auto rounded border border-line bg-background p-3 font-mono text-xs outline-none focus-visible:ring-2 focus-visible:ring-accent">
        {state.console.length === 0 ? <p className="text-muted">PS C:\Windows\system32&gt;</p> : null}
        {state.console.map((line, index) => (
          <pre key={index} className={`whitespace-pre-wrap break-words ${line.kind === "error" ? "text-danger" : ""}`}>
            {line.kind === "input" ? `PS C:\\Windows\\system32> ${line.text}` : line.text}
          </pre>
        ))}
        <div ref={endRef} />
      </div>
      <form onSubmit={submit} className="mt-2 flex gap-2">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Command</span>
          <input className={`${field} font-mono`} value={input} onChange={(event) => setInput(event.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="Type a command and press Enter" />
        </label>
        <button type="submit" className={primary}>
          Run
        </button>
        <button type="button" className={button} onClick={() => dispatch({ type: "console.clear" })}>
          Clear
        </button>
      </form>
    </section>
  );
}

function Baseline() {
  return (
    <section aria-label="Audit and baseline">
      <p className="text-sm text-muted">
        The audit of {COMPANY}&apos;s finance workstations, and the baseline for a finance workstation. Rita Gomez&apos;s daily account is one of the administrators on {HOST}.
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="min-w-full border-collapse text-sm">
          <caption className="sr-only">Finance workstation baseline</caption>
          <thead>
            <tr className="text-left text-muted">
              <th scope="col" className="py-1 pr-4 font-normal">Setting</th>
              <th scope="col" className="pr-4 font-normal">Baseline value</th>
              <th scope="col" className="font-normal">Where to read it</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row.id} className="border-t border-line align-top">
                <th scope="row" className="py-2 pr-4 text-left font-normal">{row.setting}</th>
                <td className="py-2 pr-4">{row.baseline}</td>
                <td className="py-2 font-mono text-xs">{row.readBy}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted">
        Notes from IT: the nightly backup agent runs as svc-backup, and removing it from Administrators would stop the backup. The audit did not say what the machine looked like before, so read it first.
      </p>
    </section>
  );
}

const VERDICT_LABEL: Record<Exclude<Verdict, "">, string> = { pass: "Already met the baseline", fixed: "Deviated, now fixed", exception: "Accepted exception" };

function RecordTool({ state, dispatch }: { state: HardenState; dispatch: Dispatch }) {
  return (
    <section aria-label="Hardening record" className="space-y-6">
      <div>
        <h3 className="text-sm font-semibold">1. Record each setting</h3>
        <p className="mt-1 text-xs text-muted">
          One row per baseline setting. Say what you found, then why the setting matters. A row only counts when you have read its current value from the console and it meets the baseline (or, for the exception, the backup account is still in place).
        </p>
        <ul className="mt-3 space-y-3">
          {ROWS.map((row) => {
            const entry = state.record[row.id] ?? { verdict: "", reason: "" };
            const evidence = state.verified.includes(row.id);
            return (
              <li key={row.id} className="rounded border border-line bg-background p-3">
                <h4 className="text-sm font-semibold">{row.setting}</h4>
                <p className="mt-1 text-xs text-muted">Baseline: {row.baseline}</p>
                <p className="mt-1 text-xs">{evidence ? "Evidence: current value read from the machine." : "Evidence: not yet read, or the last read did not meet the baseline."}</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <label className="block text-sm">
                    <span className="mb-1 block text-xs text-muted">What the check found</span>
                    <select className={field} value={entry.verdict} onChange={(event) => dispatch({ type: "record.verdict", row: row.id, value: event.target.value as Verdict })}>
                      <option value="">Choose…</option>
                      {(Object.keys(VERDICT_LABEL) as Exclude<Verdict, "">[]).map((key) => (
                        <option key={key} value={key}>
                          {VERDICT_LABEL[key]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm">
                    <span className="mb-1 block text-xs text-muted">Why it matters</span>
                    <select className={field} value={entry.reason} onChange={(event) => dispatch({ type: "record.reason", row: row.id, value: event.target.value })}>
                      <option value="">Choose…</option>
                      {row.reasons.map((reason) => (
                        <option key={reason.id} value={reason.id}>
                          {reason.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block text-sm font-semibold">2. Where the BitLocker recovery key is kept</span>
          <select className={field} value={state.recoveryKey} onChange={(event) => dispatch({ type: "recovery.set", value: event.target.value })}>
            <option value="">Choose…</option>
            {RECOVERY_KEY_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-sm font-semibold">3. Owner of the open exception</span>
          <select className={field} value={state.exceptionOwner} onChange={(event) => dispatch({ type: "owner.set", value: event.target.value })}>
            <option value="">Choose…</option>
            {EXCEPTION_OWNERS.map((owner) => (
              <option key={owner} value={owner}>
                {owner}
              </option>
            ))}
          </select>
        </label>
      </div>
      <fieldset>
        <legend className="text-sm font-semibold">4. Summary for the auditor</legend>
        <p className="mt-1 text-xs text-muted">Count your rows: how many settings were checked, how many already passed, how many you fixed, and how many exceptions stay open.</p>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(["checked", "passed", "fixed", "exceptions"] as const).map((key) => (
            <label key={key} className="block text-sm">
              <span className="mb-1 block text-xs capitalize text-muted">{key}</span>
              <input className={field} inputMode="numeric" value={state.summary[key]} onChange={(event) => dispatch({ type: "summary.set", field: key, value: event.target.value })} />
            </label>
          ))}
        </div>
      </fieldset>
    </section>
  );
}
