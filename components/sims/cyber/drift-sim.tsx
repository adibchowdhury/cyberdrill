"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Circle, RotateCcw } from "lucide-react";
import { lessonHref } from "@/lib/path/data";
import { applyAction, baselineComplete, controlResult, exceptionProblems, HELP } from "@/lib/sims/cyber/drift/engine";
import { createBrowserStore } from "@/lib/sims/cyber/drift/persistence";
import { ALL_HOSTS, COMPENSATING, CONTROLS, COMPANY, FINDINGS, OWNERS, TODAY } from "@/lib/sims/cyber/drift/scenario";
import { DRIFT_TABS } from "@/lib/sims/cyber/drift/types";
import type { DriftAction, DriftProject, DriftState, DriftTab, Finding, Frequency } from "@/lib/sims/cyber/drift/types";
import { Mascot } from "@/components/brand/mascot";
import { whenProgressReady } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

const store = createBrowserStore();

const TAB_LABELS: Record<DriftTab, string> = { console: "Console", baseline: "Baseline", register: "Findings and exceptions", schedule: "Schedule" };

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";

type Dispatch = (action: DriftAction) => void;

export function DriftWorkbench({ definition, title, eyebrow, backHref }: { definition: DriftProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<DriftState>(() => definition.initial());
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
    (action: DriftAction) => {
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
    const next = DRIFT_TABS[(index + move + DRIFT_TABS.length) % DRIFT_TABS.length];
    dispatch({ type: "tab.open", tab: next });
    document.getElementById(`drift-tab-${next}`)?.focus();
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
        <p className="text-xs text-muted">HackLynx simulation · not affiliated with any security vendor</p>
        <button type="button" className={`${button} inline-flex items-center gap-1`} onClick={() => dispatch({ type: "reset" })}>
          <RotateCcw size={14} aria-hidden="true" /> Start over
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto min-[900px]:flex-row min-[900px]:overflow-hidden">
        <main className="flex min-h-[28rem] min-w-0 flex-1 flex-col">
          <div role="tablist" aria-label="Configuration management workspace" className="flex flex-wrap gap-1 border-b border-line px-3 pt-2">
            {DRIFT_TABS.map((tab, index) => (
              <button
                key={tab}
                id={`drift-tab-${tab}`}
                type="button"
                role="tab"
                aria-selected={state.tab === tab}
                aria-controls="drift-panel"
                tabIndex={state.tab === tab ? 0 : -1}
                onClick={() => dispatch({ type: "tab.open", tab })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tab === tab ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {TAB_LABELS[tab]}
              </button>
            ))}
          </div>
          <div id="drift-panel" role="tabpanel" aria-labelledby={`drift-tab-${state.tab}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded ? <RecordTasks project={definition.slug} done={definition.tasks.filter((task) => task.check(state)).length} total={definition.tasks.length} complete={state.completedAt !== null} /> : null}
            {loaded && state.tab === "console" ? <Console state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "baseline" ? <Baseline state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "register" ? <Register state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "schedule" ? <Schedule state={state} dispatch={dispatch} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Ticket({ definition, state, dispatch }: { definition: DriftProject; state: DriftState; dispatch: Dispatch }) {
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
      {state.completedAt ? (
        <p className="mt-4 flex items-center gap-3 rounded bg-raised px-3 py-2 text-sm font-semibold">
          <Mascot mood="celebrate" size={40} />
          <span>Project complete. Every task is done.</span>
        </p>
      ) : null}
      <p className="mt-4 text-xs text-muted" role="status">
        {state.completedAt ? "Ticket submitted. Every task passed." : ready ? "All tasks are done. Submit the ticket." : `${results.filter(Boolean).length} of ${results.length} tasks done. Progress is saved in this browser.`}
      </p>
      <button type="button" className={`${primary} mt-2`} disabled={!ready || state.completedAt !== null} onClick={() => dispatch({ type: "ticket.submit", at: new Date().toISOString() })}>
        {state.completedAt ? "Submitted" : "Submit ticket"}
      </button>
    </aside>
  );
}

function Console({ state, dispatch }: { state: DriftState; dispatch: Dispatch }) {
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "end" });
  }, [state.console.length]);
  return (
    <section aria-label="Console">
      <p className="text-sm text-muted">
        You are on the admin host for {COMPANY}. Type <code>help</code> to see the commands. Write the baseline in the Baseline tab first; the scan and the playbook measure and change the servers against it.
      </p>
      <div role="log" aria-label="Console output" className="mt-3 h-72 overflow-y-auto rounded border border-line bg-background p-3 font-mono text-xs">
        {state.console.length === 0 ? <pre className="whitespace-pre-wrap text-muted">{HELP.join("\n")}</pre> : null}
        {state.console.map((line, index) => (
          <pre key={index} className={`whitespace-pre-wrap ${line.kind === "input" ? "text-accent" : line.kind === "error" ? "text-danger" : "text-foreground"}`}>
            {line.kind === "input" ? `$ ${line.text}` : line.text}
          </pre>
        ))}
        <div ref={endRef} />
      </div>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          dispatch({ type: "console.run", input: text });
          setText("");
        }}
      >
        <label className="min-w-0 flex-1 text-sm">
          <span className="sr-only">Command</span>
          <input className={`${field} font-mono`} value={text} onChange={(event) => setText(event.target.value)} autoComplete="off" spellCheck={false} placeholder="inventory" />
        </label>
        <button type="submit" className={primary}>
          Run
        </button>
      </form>
    </section>
  );
}

function Baseline({ state, dispatch }: { state: DriftState; dispatch: Dispatch }) {
  const complete = baselineComplete(state);
  return (
    <section aria-label="Baseline">
      <h2 className="text-sm font-semibold">baseline.yml for the web servers</h2>
      <p className="mt-1 text-sm text-muted">
        One decision per control, for Ubuntu 24.04 LTS web servers. Read each recommendation in the console (<code>benchmark show &lt;control&gt;</code>) and decide. The playbook enforces exactly what you write here.
      </p>
      <ul className="mt-3 space-y-3">
        {CONTROLS.map((item) => (
          <li key={item.id} className="rounded border border-line bg-background p-3">
            <p className="text-sm font-semibold">{item.label}</p>
            <p className="text-xs text-muted">{item.rule}</p>
            <label className="mt-2 block text-sm">
              <span className="mb-1 block text-xs text-muted">Baseline setting for {item.label}</span>
              <select className={`${field} sm:max-w-xs`} value={state.baseline[item.id] ?? ""} onChange={(event) => dispatch({ type: "baseline.set", control: item.id, value: event.target.value })}>
                <option value="">Choose…</option>
                {item.options.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm" role="status">
        {complete ? "The baseline is complete, so scans and playbook runs work." : "Set every control to unlock scans and playbook runs."}
      </p>
    </section>
  );
}

function Register({ state, dispatch }: { state: DriftState; dispatch: Dispatch }) {
  const [draft, setDraft] = useState({ host: "web-03", control: "port8080", compensating: "", owner: "", review: "" });
  const problems = exceptionProblems(draft);
  return (
    <section aria-label="Findings and exceptions">
      <h2 className="text-sm font-semibold">Send to the security team</h2>
      <p className="mt-1 text-sm text-muted">Drift is not always a mistake. Tick the findings that could be signs of compromise rather than untidy changes. Collect your evidence first: fixing a server removes it.</p>
      <ul className="mt-2 space-y-2">
        {FINDINGS.map((finding) => (
          <li key={finding.id}>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={state.escalated.includes(finding.id)} onChange={() => dispatch({ type: "escalate.toggle", id: finding.id as Finding })} />
              <span>{finding.label}</span>
            </label>
          </li>
        ))}
      </ul>

      <h2 className="mt-6 text-sm font-semibold">Exception register</h2>
      <p className="mt-1 text-sm text-muted">
        Sales Operations asked to keep TCP 8080 open on WEB-03 for the vendor quoting tool, from the sales subnet 192.0.2.0/24. Today is {TODAY}. Record the exception, then put its compensating control on the server from the console.
      </p>
      {state.exceptions.length > 0 ? (
        <table className="mt-3 w-full border-collapse text-left text-sm">
          <caption className="sr-only">Exceptions on file</caption>
          <thead>
            <tr className="border-b border-line text-xs text-muted">
              <th scope="col" className="py-1 pr-2">Server</th>
              <th scope="col" className="py-1 pr-2">Baseline item</th>
              <th scope="col" className="py-1 pr-2">Review by</th>
              <th scope="col" className="py-1"><span className="sr-only">Remove</span></th>
            </tr>
          </thead>
          <tbody>
            {state.exceptions.map((ex, index) => (
              <tr key={`${ex.host}-${ex.control}`} className="border-b border-line">
                <td className="py-1 pr-2">{ex.host.toUpperCase()}</td>
                <td className="py-1 pr-2">{CONTROLS.find((item) => item.id === ex.control)?.label ?? ex.control}</td>
                <td className="py-1 pr-2">{ex.review}</td>
                <td className="py-1">
                  <button type="button" className={button} onClick={() => dispatch({ type: "exception.remove", index })}>
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      <div className="mt-3 grid gap-2 rounded border border-line bg-background p-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block text-xs text-muted">Server</span>
          <select className={field} value={draft.host} onChange={(event) => setDraft({ ...draft, host: event.target.value })}>
            {ALL_HOSTS.map((host) => (
              <option key={host} value={host}>
                {host.toUpperCase()}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs text-muted">Baseline item</span>
          <select className={field} value={draft.control} onChange={(event) => setDraft({ ...draft, control: event.target.value })}>
            {CONTROLS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="mb-1 block text-xs text-muted">Compensating control</span>
          <select className={field} value={draft.compensating} onChange={(event) => setDraft({ ...draft, compensating: event.target.value })}>
            <option value="">Choose…</option>
            {COMPENSATING.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs text-muted">Owner who accepts the risk</span>
          <select className={field} value={draft.owner} onChange={(event) => setDraft({ ...draft, owner: event.target.value })}>
            <option value="">Choose…</option>
            {OWNERS.map((owner) => (
              <option key={owner.id} value={owner.id}>
                {owner.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs text-muted">Review date (YYYY-MM-DD)</span>
          <input className={field} value={draft.review} placeholder="2027-03-10" onChange={(event) => setDraft({ ...draft, review: event.target.value })} />
        </label>
        <div className="sm:col-span-2">
          <button type="button" className={primary} onClick={() => dispatch({ type: "exception.add", exception: draft })}>
            Add to register
          </button>
          <div role="status" className="mt-2 text-xs text-muted">
            {problems.length === 0 ? <p>This exception record is complete.</p> : <ul className="list-disc pl-5">{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>}
          </div>
        </div>
      </div>
      {state.baseline.port8080 ? (
        <p className="mt-3 text-xs text-muted">WEB-03 currently: {controlResult(state, "web-03", "port8080") === "pass" ? "TCP 8080 blocked" : controlResult(state, "web-03", "port8080") === "exception" ? "TCP 8080 open to the sales subnet only (exception on file)" : "TCP 8080 does not match the baseline"}. {state.legacyDown ? "The quoting tool is DOWN." : "The quoting tool is working."}</p>
      ) : null}
    </section>
  );
}

function Schedule({ state, dispatch }: { state: DriftState; dispatch: Dispatch }) {
  return (
    <section aria-label="Schedule">
      <h2 className="text-sm font-semibold">Keep checking</h2>
      <p className="mt-1 text-sm text-muted">A scan run once is a snapshot. Set how often the compliance scan and file check run, and what they cover. Run <code>inventory</code> in the console to see coverage.</p>
      <label className="mt-3 block text-sm">
        <span className="mb-1 block text-xs text-muted">Scan frequency for the web servers</span>
        <select className={`${field} sm:max-w-xs`} value={state.frequency} onChange={(event) => dispatch({ type: "schedule.frequency", value: event.target.value as Frequency })}>
          <option value="">Choose…</option>
          <option value="daily">Daily</option>
          <option value="weekly">Weekly</option>
          <option value="monthly">Monthly</option>
          <option value="manual">Only when someone remembers</option>
        </select>
      </label>
      <label className="mt-3 flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={state.afterChange} onChange={(event) => dispatch({ type: "schedule.afterChange", value: event.target.checked })} />
        <span>Also scan after every significant change</span>
      </label>
      <label className="mt-2 flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={state.autoRemediate} onChange={(event) => dispatch({ type: "schedule.auto", value: event.target.checked })} />
        <span>Reapply the baseline automatically after each scan (untested, in production)</span>
      </label>
      <fieldset className="mt-3">
        <legend className="text-xs text-muted">Servers in the scan scope</legend>
        <ul className="mt-1 space-y-2">
          {ALL_HOSTS.map((host) => (
            <li key={host}>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={state.scope.includes(host)} onChange={(event) => dispatch({ type: "schedule.scope", host, value: event.target.checked })} />
                <span>{host.toUpperCase()}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
    </section>
  );
}
