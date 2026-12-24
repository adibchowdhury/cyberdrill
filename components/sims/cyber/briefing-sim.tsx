"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Circle, RotateCcw } from "lucide-react";
import { lessonHref } from "@/lib/path/data";
import { applyAction, controlFeedback } from "@/lib/sims/cyber/briefing/engine";
import { createBrowserStore } from "@/lib/sims/cyber/briefing/persistence";
import { ASSETS, CASE_STORY, CASE_TITLE, COMPANY, CONTROLS, STATEMENTS, STATEMENT_KINDS } from "@/lib/sims/cyber/briefing/scenario";
import type { BriefingAction, BriefingProject, BriefingState, BriefingTool, CiaProperty, StatementKind } from "@/lib/sims/cyber/briefing/types";
import { whenProgressReady } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

const store = createBrowserStore();

const TOOLS: { id: BriefingTool; label: string }[] = [
  { id: "assets", label: "Asset register" },
  { id: "case", label: "Invoice fraud case" },
  { id: "controls", label: "Control catalogue" },
  { id: "briefing", label: "Briefing" },
];

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";

type Dispatch = (action: BriefingAction) => void;

export function BriefingWorkbench({ definition, title, eyebrow, backHref }: { definition: BriefingProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<BriefingState>(() => definition.initial());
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
    (action: BriefingAction) => {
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
    document.getElementById(`briefing-tab-${next}`)?.focus();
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
          <div role="tablist" aria-label="Briefing workspace" className="flex flex-wrap gap-1 border-b border-line px-3 pt-2">
            {TOOLS.map((tool, index) => (
              <button
                key={tool.id}
                id={`briefing-tab-${tool.id}`}
                type="button"
                role="tab"
                aria-selected={state.tool === tool.id}
                aria-controls="briefing-panel"
                tabIndex={state.tool === tool.id ? 0 : -1}
                onClick={() => dispatch({ type: "tool.open", tool: tool.id })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tool === tool.id ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {tool.label}
              </button>
            ))}
          </div>
          <div id="briefing-panel" role="tabpanel" aria-labelledby={`briefing-tab-${state.tool}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded ? <RecordTasks project={definition.slug} done={definition.tasks.filter((task) => task.check(state)).length} total={definition.tasks.length} complete={state.completedAt !== null} /> : null}
            {loaded && state.tool === "assets" ? <Assets state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "case" ? <Case state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "controls" ? <Controls state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "briefing" ? <Briefing state={state} dispatch={dispatch} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Ticket({ definition, state, dispatch }: { definition: BriefingProject; state: BriefingState; dispatch: Dispatch }) {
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

function Assets({ state, dispatch }: { state: BriefingState; dispatch: Dispatch }) {
  return (
    <section aria-label="Asset register">
      <p className="text-sm text-muted">
        {COMPANY}&apos;s asset register, as the owners described it. For at least three assets, choose the CIA property that matters most, judging by what the owner says would go wrong.
      </p>
      <ul className="mt-3 space-y-3">
        {ASSETS.map((asset) => (
          <li key={asset.id} className="rounded border border-line bg-background p-3">
            <h3 className="text-sm font-semibold">{asset.name}</h3>
            <p className="text-xs text-muted">Owner: {asset.owner}</p>
            <p className="mt-2 text-sm">{asset.description}</p>
            <label className="mt-2 block text-sm">
              <span className="mb-1 block text-xs text-muted">Matters most for {asset.name}</span>
              <select className={`${field} sm:max-w-xs`} value={state.assetProperty[asset.id] ?? ""} onChange={(event) => dispatch({ type: "asset.set", id: asset.id, value: event.target.value as CiaProperty })}>
                <option value="">Not assessed</option>
                <option value="confidentiality">Confidentiality</option>
                <option value="integrity">Integrity</option>
                <option value="availability">Availability</option>
              </select>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Case({ state, dispatch }: { state: BriefingState; dispatch: Dispatch }) {
  return (
    <section aria-label="Invoice fraud case">
      <h2 className="text-sm font-semibold">{CASE_TITLE}</h2>
      {CASE_STORY.map((paragraph) => (
        <p key={paragraph} className="mt-2 text-sm">
          {paragraph}
        </p>
      ))}
      <ul className="mt-3 space-y-3">
        {STATEMENTS.map((statement) => (
          <li key={statement.id} className="rounded border border-line bg-background p-3">
            <p className="text-sm">{statement.text}</p>
            <label className="mt-2 block text-sm">
              <span className="sr-only">Classify: {statement.text}</span>
              <select className={`${field} sm:max-w-xs`} value={state.classified[statement.id] ?? ""} onChange={(event) => dispatch({ type: "statement.set", id: statement.id, value: event.target.value as StatementKind })}>
                <option value="">Choose…</option>
                {STATEMENT_KINDS.map((kind) => (
                  <option key={kind.id} value={kind.id}>
                    {kind.label}
                  </option>
                ))}
              </select>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Controls({ state, dispatch }: { state: BriefingState; dispatch: Dispatch }) {
  const feedback = controlFeedback(state);
  return (
    <section aria-label="Control catalogue">
      <p className="text-sm text-muted">Tick the two controls you would put in first against the invoice fraud risk. Each one shows its layer, type and role.</p>
      <ul className="mt-3 space-y-3">
        {CONTROLS.map((control) => (
          <li key={control.id} className="rounded border border-line bg-background p-3">
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={state.recommended.includes(control.id)} onChange={() => dispatch({ type: "control.toggle", id: control.id })} />
              <span>
                <span className="font-semibold">{control.name}</span>
                <span className="block text-xs text-muted">
                  Layer: {control.layer} · {control.kind} · {control.role}
                </span>
                <span className="mt-1 block">{control.effect}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm" role="status">
        {feedback ?? "Two controls from different layers, both acting on the risk. Good."}
      </p>
    </section>
  );
}

function Briefing({ state, dispatch }: { state: BriefingState; dispatch: Dispatch }) {
  return (
    <section aria-label="Briefing">
      <p className="text-sm text-muted">
        Write the briefing for new staff in plain language. Cover the three assets you assessed and the property that matters most for each, the invoice fraud case as a threat, a vulnerability and the risk, and the two controls you recommend.
      </p>
      <label className="mt-3 block text-sm">
        <span className="mb-1 block text-xs text-muted">Briefing ({state.note.trim().length} characters, at least 200)</span>
        <textarea className={`${field} h-72`} value={state.note} onChange={(event) => dispatch({ type: "note.set", value: event.target.value })} />
      </label>
    </section>
  );
}
