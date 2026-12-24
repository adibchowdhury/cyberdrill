"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Circle, RotateCcw } from "lucide-react";
import { lessonHref } from "@/lib/path/data";
import { lockedOut, sudoUsable } from "@/lib/sims/cyber/linuxharden/checks";
import { applyAction } from "@/lib/sims/cyber/linuxharden/engine";
import { createBrowserStore } from "@/lib/sims/cyber/linuxharden/persistence";
import { ACTION_LABELS, ADMIN, BENCHMARKS, CHECKS, COMPANY, FILE_LABELS, HOST, HOST_ADDRESS, OS_NAME, OWNER_LABELS, RESULT_LABELS } from "@/lib/sims/cyber/linuxharden/scenario";
import type { FileId, LinuxHardenAction, LinuxHardenProject, LinuxHardenState, LinuxHardenTool } from "@/lib/sims/cyber/linuxharden/types";
import { whenProgressReady } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

const store = createBrowserStore();

const TOOLS: { id: LinuxHardenTool; label: string }[] = [
  { id: "terminal", label: "Terminal" },
  { id: "files", label: "Files" },
  { id: "checklist", label: "Hardening checklist" },
];

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";

type Dispatch = (action: LinuxHardenAction) => void;

export function LinuxHardenWorkbench({ definition, title, eyebrow, backHref }: { definition: LinuxHardenProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<LinuxHardenState>(() => definition.initial());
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
    (action: LinuxHardenAction) => {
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
    document.getElementById(`linuxharden-tab-${next}`)?.focus();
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
        <p className="text-xs text-muted">HackLynx simulation · not affiliated with any Linux vendor or CIS</p>
        <button type="button" className={`${button} inline-flex items-center gap-1`} onClick={() => dispatch({ type: "reset" })}>
          <RotateCcw size={14} aria-hidden="true" /> Start over
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto min-[900px]:flex-row min-[900px]:overflow-hidden">
        <main className="flex min-h-[28rem] min-w-0 flex-1 flex-col">
          <div role="tablist" aria-label="Server workspace" className="flex flex-wrap gap-1 border-b border-line px-3 pt-2">
            {TOOLS.map((tool, index) => (
              <button
                key={tool.id}
                id={`linuxharden-tab-${tool.id}`}
                type="button"
                role="tab"
                aria-selected={state.tool === tool.id}
                aria-controls="linuxharden-panel"
                tabIndex={state.tool === tool.id ? 0 : -1}
                onClick={() => dispatch({ type: "tool.open", tool: tool.id })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tool === tool.id ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {tool.label}
              </button>
            ))}
          </div>
          <div id="linuxharden-panel" role="tabpanel" aria-labelledby={`linuxharden-tab-${state.tool}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded ? <RecordTasks project={definition.slug} done={definition.tasks.filter((task) => task.check(state)).length} total={definition.tasks.length} complete={state.completedAt !== null} /> : null}
            {loaded && state.tool === "terminal" ? <Terminal state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "files" ? <Files state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "checklist" ? <Checklist state={state} dispatch={dispatch} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Ticket({ definition, state, dispatch }: { definition: LinuxHardenProject; state: LinuxHardenState; dispatch: Dispatch }) {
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
                <span className="sr-only"> (opens in a new tab)</span>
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

function Terminal({ state, dispatch }: { state: LinuxHardenState; dispatch: Dispatch }) {
  const [input, setInput] = useState("");
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [state.console.length]);
  const stuck = lockedOut(state) || !sudoUsable(state);
  return (
    <section aria-label="Terminal on web01">
      <p className="text-sm text-muted">
        SSH session on {HOST} ({HOST_ADDRESS}), {COMPANY}&apos;s new web server running {OS_NAME}, signed in as {ADMIN}. Type <code>help</code> to see the commands.
      </p>
      <div ref={log} role="log" tabIndex={0} aria-label="Terminal output" className="mt-3 h-72 overflow-y-auto rounded border border-line bg-terminal p-3 font-mono text-xs text-terminal-foreground">
        {state.console.length === 0 ? <p className="text-terminal-muted">No commands run yet.</p> : null}
        {state.console.map((line, index) => (
          <pre key={index} className={`whitespace-pre-wrap ${line.kind === "input" ? "text-terminal-prompt" : line.kind === "error" ? "text-warning" : ""}`}>
            {line.kind === "input" ? `${ADMIN}@${HOST}:~$ ${line.text}` : line.text}
          </pre>
        ))}
      </div>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          dispatch({ type: "console.run", input });
          setInput("");
        }}
      >
        <label className="flex-1">
          <span className="sr-only">Command</span>
          <input className={`${field} font-mono`} value={input} onChange={(event) => setInput(event.target.value)} spellCheck={false} autoComplete="off" placeholder="getent group sudo wheel" />
        </label>
        <button type="submit" className={primary}>
          Run
        </button>
      </form>
      <div role="status" className={stuck ? "mt-3 rounded border border-line bg-background p-3 text-sm" : "sr-only"}>
      {stuck ? (
        <>
          <p>{lockedOut(state) ? "Your SSH session was cut off by the firewall." : "sudo no longer works on this server."} The hosting provider&apos;s console is the way back in.</p>
          <button type="button" className={`${button} mt-2`} onClick={() => dispatch({ type: "rescue" })}>
            Reconnect through the hosting console
          </button>
        </>
      ) : null}
      </div>
    </section>
  );
}

function Files({ state, dispatch }: { state: LinuxHardenState; dispatch: Dispatch }) {
  const ids = Object.keys(FILE_LABELS) as FileId[];
  const saved = state.files[state.selectedFile];
  const [draft, setDraft] = useState({ id: state.selectedFile, text: saved });
  const text = draft.id === state.selectedFile ? draft.text : saved;
  return (
    <section aria-label="Configuration files">
      <p className="text-sm text-muted">Edit a file and save it. Saving does not apply SSH changes: run sshd -t, then reload ssh in the Terminal, as the lesson shows.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {ids.map((id) => (
          <button key={id} type="button" aria-pressed={state.selectedFile === id} className={`${button} ${state.selectedFile === id ? "border-accent" : ""}`} onClick={() => dispatch({ type: "file.select", id })}>
            {FILE_LABELS[id].path}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">{FILE_LABELS[state.selectedFile].note}</p>
      <label className="mt-2 block text-sm">
        <span className="sr-only">Contents of {FILE_LABELS[state.selectedFile].path}</span>
        <textarea className={`${field} h-72 font-mono text-xs`} value={text} spellCheck={false} onChange={(event) => setDraft({ id: state.selectedFile, text: event.target.value })} />
      </label>
      <div className="mt-2 flex items-center gap-3">
        <button type="button" className={primary} onClick={() => dispatch({ type: "file.save", id: state.selectedFile, text })}>
          Save file
        </button>
        <p className="text-sm" role="status">
          {state.fileNotice}
        </p>
      </div>
    </section>
  );
}

function Checklist({ state, dispatch }: { state: LinuxHardenState; dispatch: Dispatch }) {
  return (
    <section aria-label="Hardening checklist">
      <p className="text-sm text-muted">
        Record what you checked on {HOST} ({OS_NAME}) against the benchmark. Judge each check on the server as it is now, and say what you did about it. Run the audit tool after your last change so the report matches the server.
      </p>
      <label className="mt-3 block text-sm">
        <span className="mb-1 block text-xs text-muted">Benchmark used</span>
        <select className={`${field} sm:max-w-md`} value={state.benchmark} onChange={(event) => dispatch({ type: "benchmark.set", value: event.target.value })}>
          <option value="">Choose the benchmark that matches this server…</option>
          {BENCHMARKS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </label>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[40rem] border-collapse text-sm">
          <caption className="sr-only">Hardening checklist for {HOST}</caption>
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-muted">
              <th scope="col" className="px-2 py-1">Check</th>
              <th scope="col" className="px-2 py-1">Result</th>
              <th scope="col" className="px-2 py-1">Action</th>
              <th scope="col" className="px-2 py-1">Exception owner</th>
            </tr>
          </thead>
          <tbody>
            {CHECKS.map((def) => {
              const row = state.checklist[def.id] ?? { result: "", action: "", owner: "" };
              return (
                <tr key={def.id} className="border-t border-line">
                  <th scope="row" className="px-2 py-1 text-left font-normal">{def.label}</th>
                  <td className="px-2 py-1">
                    <label>
                      <span className="sr-only">Result for {def.label}</span>
                      <select className={field} value={row.result} onChange={(event) => dispatch({ type: "check.set", id: def.id, field: "result", value: event.target.value })}>
                        <option value="">Choose…</option>
                        {Object.entries(RESULT_LABELS).map(([id, label]) => (
                          <option key={id} value={id}>{label}</option>
                        ))}
                      </select>
                    </label>
                  </td>
                  <td className="px-2 py-1">
                    <label>
                      <span className="sr-only">Action for {def.label}</span>
                      <select className={field} value={row.action} onChange={(event) => dispatch({ type: "check.set", id: def.id, field: "action", value: event.target.value })}>
                        <option value="">Choose…</option>
                        {Object.entries(ACTION_LABELS).map(([id, label]) => (
                          <option key={id} value={id}>{label}</option>
                        ))}
                      </select>
                    </label>
                  </td>
                  <td className="px-2 py-1">
                    <label>
                      <span className="sr-only">Owner of the exception for {def.label}</span>
                      <select className={field} value={row.owner} onChange={(event) => dispatch({ type: "check.set", id: def.id, field: "owner", value: event.target.value })}>
                        <option value="">Not an exception</option>
                        {Object.entries(OWNER_LABELS).map(([id, label]) => (
                          <option key={id} value={id}>{label}</option>
                        ))}
                      </select>
                    </label>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm" role="status">
        {state.auditedAt === null ? "No audit has been run yet. Run sudo lynis audit system in the Terminal." : state.auditedAt === state.changes ? "The audit report is up to date with the server." : "You changed the server after the last audit. Run it again."}
      </p>
    </section>
  );
}
