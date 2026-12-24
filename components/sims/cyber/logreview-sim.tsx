"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Circle, RotateCcw } from "lucide-react";
import { lessonHref } from "@/lib/path/data";
import { applyAction, replay } from "@/lib/sims/cyber/logreview/engine";
import { createBrowserStore } from "@/lib/sims/cyber/logreview/persistence";
import { ALERTS, COMPANY, IDENTITY_EVENTS, QUESTIONS, SAMPLE, SOURCES, TIMECHECK } from "@/lib/sims/cyber/logreview/scenario";
import { LOGREVIEW_TABS } from "@/lib/sims/cyber/logreview/types";
import type { LogReviewAction, LogReviewProject, LogReviewState, LogReviewTab, Transport } from "@/lib/sims/cyber/logreview/types";
import { Mascot } from "@/components/brand/mascot";
import { whenProgressReady } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

const store = createBrowserStore();

const TAB_LABELS: Record<LogReviewTab, string> = { sources: "Log sources", time: "Clocks", retention: "Retention", integrity: "Integrity and alerts", check: "Final check" };

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";

type Dispatch = (action: LogReviewAction) => void;

export function LogReviewWorkbench({ definition, title, eyebrow, backHref }: { definition: LogReviewProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<LogReviewState>(() => definition.initial());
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
    (action: LogReviewAction) => {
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
    const next = LOGREVIEW_TABS[(index + move + LOGREVIEW_TABS.length) % LOGREVIEW_TABS.length];
    dispatch({ type: "tab.open", tab: next });
    document.getElementById(`logreview-tab-${next}`)?.focus();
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
          <div role="tablist" aria-label="Logging standard workspace" className="flex flex-wrap gap-1 border-b border-line px-3 pt-2">
            {LOGREVIEW_TABS.map((tab, index) => (
              <button
                key={tab}
                id={`logreview-tab-${tab}`}
                type="button"
                role="tab"
                aria-selected={state.tab === tab}
                aria-controls="logreview-panel"
                tabIndex={state.tab === tab ? 0 : -1}
                onClick={() => dispatch({ type: "tab.open", tab })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tab === tab ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {TAB_LABELS[tab]}
              </button>
            ))}
          </div>
          <div id="logreview-panel" role="tabpanel" aria-labelledby={`logreview-tab-${state.tab}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded ? <RecordTasks project={definition.slug} done={definition.tasks.filter((task) => task.check(state)).length} total={definition.tasks.length} complete={state.completedAt !== null} /> : null}
            {loaded && state.tab === "sources" ? <Sources state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "time" ? <Time state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "retention" ? <Retention state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "integrity" ? <Integrity state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "check" ? <FinalCheck state={state} dispatch={dispatch} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Ticket({ definition, state, dispatch }: { definition: LogReviewProject; state: LogReviewState; dispatch: Dispatch }) {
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

function Select<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-xs text-muted">{label}</span>
      <select className={`${field} sm:max-w-sm`} value={String(value)} onChange={(event) => onChange((typeof value === "number" ? Number(event.target.value) : event.target.value) as T)}>
        {options.map((option) => (
          <option key={String(option.value)} value={String(option.value)}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" className="mt-1" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

function Replay({ state, ids }: { state: LogReviewState; ids: string[] }) {
  const list = replay(state).filter((item) => ids.includes(item.id));
  return (
    <div className="mt-4 rounded border border-line bg-background p-3" aria-live="polite">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Replay of last month&apos;s near miss</h3>
      <ul className="mt-2 space-y-1 text-sm">
        {list.map((item) => (
          <li key={item.id} className={item.ok ? "text-success" : "text-danger"}>
            <span className="font-medium">{item.label}</span> {item.text}
          </li>
        ))}
      </ul>
    </div>
  );
}

const transports: { value: Transport; label: string }[] = [
  { value: "", label: "Not sending" },
  { value: "udp", label: "Syslog over UDP 514, clear text" },
  { value: "tcp", label: "Syslog over TCP 514, clear text" },
  { value: "tls", label: "Syslog over TLS, TCP 6514" },
];

function Sources({ state, dispatch }: { state: LogReviewState; dispatch: Dispatch }) {
  return (
    <section aria-label="Log sources">
      <h2 className="text-sm font-semibold">Logging standard for {COMPANY}</h2>
      <p className="mt-1 text-sm text-muted">For every source: collect it, name an owner and choose how it travels to the central collector. Ben&apos;s note: the near miss could not be rebuilt, and the attacker&apos;s admin account cleared a log.</p>
      <div className="mt-3 space-y-3">
        {SOURCES.map((source) => {
          const setting = state.sources[source.id];
          return (
            <fieldset key={source.id} className="rounded border border-line bg-background p-3">
              <legend className="px-1 text-sm font-medium">{source.label}</legend>
              <p className="text-xs text-muted">Today: {source.today}. {source.note}.</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <div className="space-y-1">
                  <Toggle label="Collect centrally" checked={setting.collect} onChange={(collect) => dispatch({ type: "source.set", id: source.id, settings: { collect } })} />
                  <Toggle label="Named owner who is told when it stops" checked={setting.owner} onChange={(owner) => dispatch({ type: "source.set", id: source.id, settings: { owner } })} />
                </div>
                <Select label="Transport to the collector" value={setting.transport} options={transports} onChange={(transport) => dispatch({ type: "source.set", id: source.id, settings: { transport } })} />
              </div>
            </fieldset>
          );
        })}
      </div>
      <fieldset className="mt-3 rounded border border-line bg-background p-3">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">Identity logs: events to capture</legend>
        <div className="space-y-1">
          {IDENTITY_EVENTS.map((event) => (
            <Toggle key={event.id} label={event.label} checked={state.identityEvents.includes(event.id)} onChange={(value) => dispatch({ type: "identity.event", id: event.id, value })} />
          ))}
        </div>
      </fieldset>
      <p className="mt-3 font-mono text-xs text-muted">Sample from a Linux host: {SAMPLE}</p>
      <Replay state={state} ids={["who", "net", "host"]} />
    </section>
  );
}

function Time({ state, dispatch }: { state: LogReviewState; dispatch: Dispatch }) {
  const { time } = state;
  return (
    <section aria-label="Clocks">
      <h2 className="text-sm font-semibold">Clocks and timestamps</h2>
      <p className="mt-1 text-sm text-muted">Logs from different machines only make a timeline if the clocks agree.</p>
      <pre className="mt-2 overflow-x-auto rounded border border-line bg-background p-3 font-mono text-xs">{TIMECHECK}</pre>
      <div className="mt-3 space-y-3">
        <Select label="Web server (Linux) time source" value={time.webSync} options={[{ value: "" as const, label: "None: clock not synchronised" }, { value: "chrony" as const, label: "chrony to the internal time servers" }]} onChange={(webSync) => dispatch({ type: "time.set", settings: { webSync } })} />
        <Toggle label="Windows laptops and servers sync from their domain controller" checked={time.domainSync} onChange={(domainSync) => dispatch({ type: "time.set", settings: { domainSync } })} />
        <Select label="Timestamps in the logs" value={time.format} options={[{ value: "local" as const, label: "Each site's local time" }, { value: "utc" as const, label: "UTC, ISO 8601 / RFC 3339" }]} onChange={(format) => dispatch({ type: "time.set", settings: { format } })} />
      </div>
      <Replay state={state} ids={["order"]} />
    </section>
  );
}

function Retention({ state, dispatch }: { state: LogReviewState; dispatch: Dispatch }) {
  const { retention } = state;
  return (
    <section aria-label="Retention">
      <h2 className="text-sm font-semibold">How long we keep logs</h2>
      <p className="mt-1 text-sm text-muted">The shop takes card payments, so PCI DSS applies. The file server&apos;s Security log overwrites in about two days today. Set retention from the rules and from what investigations need, not from the disk.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Select label="Immediately searchable (hot storage)" value={retention.hotDays} options={[{ value: 30 as const, label: "30 days" }, { value: 90 as const, label: "90 days" }, { value: 365 as const, label: "365 days" }]} onChange={(hotDays) => dispatch({ type: "retention.set", settings: { hotDays } })} />
        <Select label="Total kept (the rest in cheaper archive)" value={retention.totalDays} options={[{ value: 30 as const, label: "30 days" }, { value: 90 as const, label: "90 days" }, { value: 365 as const, label: "365 days" }, { value: 0 as const, label: "Forever" }]} onChange={(totalDays) => dispatch({ type: "retention.set", settings: { totalDays } })} />
      </div>
      <Replay state={state} ids={["weeks"]} />
    </section>
  );
}

function Integrity({ state, dispatch }: { state: LogReviewState; dispatch: Dispatch }) {
  const { integrity } = state;
  const set = (settings: Partial<LogReviewState["integrity"]>) => dispatch({ type: "integrity.set", settings });
  return (
    <section aria-label="Integrity and alerts">
      <h2 className="text-sm font-semibold">Stop the logs being changed, and notice when they are</h2>
      <fieldset className="mt-3 rounded border border-line bg-background p-3">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">Integrity</legend>
        <div className="space-y-1">
          <Toggle label="Keep logs only on the machine that produced them" checked={integrity.localOnly} onChange={(localOnly) => set({ localOnly })} />
          <Toggle label="Forward events to the central collector as they happen" checked={integrity.forward} onChange={(forward) => set({ forward })} />
          <Toggle label="Separate admin accounts with MFA for the log platform, so server admins cannot delete logs" checked={integrity.separateAdmins} onChange={(separateAdmins) => set({ separateAdmins })} />
          <Toggle label="Archives in write-once (WORM) or immutable storage" checked={integrity.worm} onChange={(worm) => set({ worm })} />
        </div>
        <div className="mt-3">
          <Select label="Hashes of archived files" value={integrity.hashes} options={[{ value: "" as const, label: "Not hashed" }, { value: "same" as const, label: "Stored in the same folder as each file" }, { value: "apart" as const, label: "Stored somewhere else, apart from the files" }]} onChange={(hashes) => set({ hashes })} />
        </div>
      </fieldset>
      <fieldset className="mt-3 rounded border border-line bg-background p-3">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">Raise these as alerts</legend>
        <div className="space-y-1">
          {ALERTS.map((alert) => (
            <Toggle key={alert.id} label={alert.label} checked={state.alerts.includes(alert.id)} onChange={(value) => dispatch({ type: "alert.set", id: alert.id, value })} />
          ))}
        </div>
      </fieldset>
      <Replay state={state} ids={["clear"]} />
    </section>
  );
}

function FinalCheck({ state, dispatch }: { state: LogReviewState; dispatch: Dispatch }) {
  return (
    <section aria-label="Final check">
      <h2 className="text-sm font-semibold">Three closing questions</h2>
      <p className="mt-1 text-sm text-muted">Short, and based on what you just did. You can change an answer.</p>
      <div className="mt-3 space-y-4">
        {QUESTIONS.map((question) => {
          const chosen = state.answers[question.id];
          return (
            <fieldset key={question.id} className="rounded border border-line bg-background p-3">
              <legend className="px-1 text-sm font-medium">{question.prompt}</legend>
              <div className="space-y-1">
                {question.options.map((option) => (
                  <label key={option.id} className="flex items-start gap-2 text-sm">
                    <input type="radio" name={`q-${question.id}`} className="mt-1" checked={chosen === option.id} onChange={() => dispatch({ type: "answer.set", id: question.id, value: option.id })} />
                    <span>{option.label}</span>
                  </label>
                ))}
              </div>
              {chosen ? <p className={`mt-2 text-xs ${chosen === question.answer ? "text-success" : "text-danger"}`} role="status">{chosen === question.answer ? "Correct." : "Not quite. Think about the lesson and try again."}</p> : null}
            </fieldset>
          );
        })}
      </div>
    </section>
  );
}
