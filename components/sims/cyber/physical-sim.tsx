"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Circle, RotateCcw } from "lucide-react";
import { Mascot } from "@/components/brand/mascot";
import { lessonHref } from "@/lib/path/data";
import { applyAction } from "@/lib/sims/cyber/physical/engine";
import { createBrowserStore } from "@/lib/sims/cyber/physical/persistence";
import { QUESTIONS, SETTINGS, SPOTS, observe } from "@/lib/sims/cyber/physical/scenario";
import type { PhysicalAction, PhysicalProject, PhysicalState, PhysicalTab } from "@/lib/sims/cyber/physical/types";
import { whenProgressReady } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

const store = createBrowserStore();

const TABS: { id: PhysicalTab; label: string }[] = [
  { id: "plan", label: "Floor plan" },
  { id: "questions", label: "Closing questions" },
];

const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";
const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";

type Dispatch = (action: PhysicalAction) => void;

export function PhysicalWorkbench({ definition, title, eyebrow, backHref }: { definition: PhysicalProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<PhysicalState>(() => definition.initial());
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
    (action: PhysicalAction) => {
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
    const next = TABS[(index + move + TABS.length) % TABS.length].id;
    dispatch({ type: "tab.open", tab: next });
    document.getElementById(`physical-tab-${next}`)?.focus();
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
          <div role="tablist" aria-label="Review tools" className="flex flex-wrap gap-1 border-b border-line px-3 pt-2">
            {TABS.map((tab, index) => (
              <button
                key={tab.id}
                id={`physical-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={state.tab === tab.id}
                aria-controls="physical-panel"
                tabIndex={state.tab === tab.id ? 0 : -1}
                onClick={() => dispatch({ type: "tab.open", tab: tab.id })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tab === tab.id ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div id="physical-panel" role="tabpanel" aria-labelledby={`physical-tab-${state.tab}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded ? <RecordTasks project={definition.slug} done={definition.tasks.filter((task) => task.check(state)).length} total={definition.tasks.length} complete={state.completedAt !== null} /> : null}
            {loaded && state.message && state.tab === "plan" ? (
              <p role="status" className="mb-3 rounded border border-line bg-background px-3 py-2 text-sm">
                {state.message}
              </p>
            ) : null}
            {loaded && state.tab === "plan" ? <Plan state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "questions" ? <Questions state={state} dispatch={dispatch} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Plan({ state, dispatch }: { state: PhysicalState; dispatch: Dispatch }) {
  const spot = SPOTS.find((item) => item.id === state.spot) ?? SPOTS[0];
  const inspected = state.inspected.includes(spot.id);
  const settings = SETTINGS.filter((setting) => setting.spot === spot.id);
  return (
    <section aria-label="Office floor plan">
      <p className="text-sm text-muted">Northwind Dental Group, 2nd floor. Choose an area, inspect it, then change the controls there. {state.inspected.length} of {SPOTS.length} areas inspected.</p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4" aria-label="Areas">
        {SPOTS.map((item) => {
          const seen = state.inspected.includes(item.id);
          return (
            <li key={item.id}>
              <button
                type="button"
                aria-pressed={state.spot === item.id}
                onClick={() => dispatch({ type: "spot.open", spot: item.id })}
                className={`w-full rounded border p-2 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.spot === item.id ? "border-accent bg-background" : "border-line bg-surface hover:bg-hover"}`}
              >
                <span className="block font-medium">{item.label}</span>
                <span className="block text-xs text-muted">{seen ? "Inspected" : "Not inspected yet"}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 rounded border border-line bg-background p-3">
        <h2 className="text-sm font-semibold">{spot.label}</h2>
        <p className="mt-1 text-sm text-muted">{spot.blurb}</p>
        <button type="button" className={`${primary} mt-3`} onClick={() => dispatch({ type: "spot.inspect", spot: spot.id })}>
          {inspected ? "Inspect again" : "Inspect this area"}
        </button>
        {inspected ? (
          <>
            <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted">What you see</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm" aria-live="polite">
              {observe(state, spot.id).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted">Controls</h3>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {settings.map((setting) => (
                <label key={setting.id} className="text-sm">
                  <span className="mb-1 block text-xs text-muted">{setting.label}</span>
                  <select className={field} value={state.settings[setting.id]} onChange={(event) => dispatch({ type: "setting.set", id: setting.id, value: event.target.value })}>
                    {setting.options.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </>
        ) : (
          <p className="mt-3 text-sm text-muted">Inspect the area to see what is there and unlock its controls.</p>
        )}
      </div>
    </section>
  );
}

function Questions({ state, dispatch }: { state: PhysicalState; dispatch: Dispatch }) {
  return (
    <section aria-label="Closing questions">
      <p className="text-sm text-muted">Three short questions about what you just did.</p>
      <div className="mt-3 space-y-4">
        {QUESTIONS.map((question) => {
          const chosen = state.answers[question.id];
          return (
            <fieldset key={question.id} className="rounded border border-line bg-background p-3">
              <legend className="px-1 text-sm font-medium">{question.prompt}</legend>
              <div className="mt-1 space-y-1">
                {question.options.map((option) => (
                  <label key={option.id} className="flex items-start gap-2 text-sm">
                    <input type="radio" className="mt-1" name={question.id} checked={chosen === option.id} onChange={() => dispatch({ type: "answer.set", id: question.id, value: option.id })} />
                    <span>{option.label}</span>
                  </label>
                ))}
              </div>
              {chosen ? (
                <p role="status" className="mt-2 text-sm">
                  {chosen === question.answer ? `Correct. ${question.explanation}` : "Not quite. Think again and choose another answer."}
                </p>
              ) : null}
            </fieldset>
          );
        })}
      </div>
    </section>
  );
}

function Ticket({ definition, state, dispatch }: { definition: PhysicalProject; state: PhysicalState; dispatch: Dispatch }) {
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
      <p className={state.completedAt ? "mt-4 flex items-center gap-3 rounded bg-success/15 px-3 py-2 text-sm font-semibold" : "mt-4 text-xs text-muted"} role="status">
        {state.completedAt ? <Mascot mood="celebrate" size={40} /> : null}
        <span>{state.completedAt ? "Ticket submitted. Every task passed." : ready ? "All tasks are done. Submit the ticket." : `${results.filter(Boolean).length} of ${results.length} tasks done. Progress is saved in this browser.`}</span>
      </p>
      <button type="button" className={`${primary} mt-2`} disabled={!ready || state.completedAt !== null} onClick={() => dispatch({ type: "ticket.submit", at: new Date().toISOString() })}>
        {state.completedAt ? "Submitted" : "Submit ticket"}
      </button>
    </aside>
  );
}
