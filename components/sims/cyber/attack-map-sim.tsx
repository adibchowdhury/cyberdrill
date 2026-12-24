"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Check, Circle, RotateCcw } from "lucide-react";
import { lessonHref } from "@/lib/path/data";
import { applyAction } from "@/lib/sims/cyber/attack-map/engine";
import { createBrowserStore } from "@/lib/sims/cyber/attack-map/persistence";
import { COMPANY, CONTROLS, EVENTS, GAP_ID, GAP_LABEL, SHUFFLED, STAGES, TACTICS } from "@/lib/sims/cyber/attack-map/scenario";
import type { AttackEvent } from "@/lib/sims/cyber/attack-map/scenario";
import type { AttackMapAction, AttackMapProject, AttackMapState, AttackMapTool } from "@/lib/sims/cyber/attack-map/types";
import { whenProgressReady } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

const store = createBrowserStore();

const TOOLS: { id: AttackMapTool; label: string }[] = [
  { id: "report", label: "Incident report" },
  { id: "stages", label: "Attack stages" },
  { id: "tactics", label: "ATT&CK tactics" },
  { id: "controls", label: "Controls" },
  { id: "map", label: "Board map" },
];

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-40";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";

type Dispatch = (action: AttackMapAction) => void;

const eventById = (id: string) => EVENTS.find((event) => event.id === id) as AttackEvent;

export function AttackMapWorkbench({ definition, title, eyebrow, backHref }: { definition: AttackMapProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<AttackMapState>(() => definition.initial());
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
    (action: AttackMapAction) => {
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
    document.getElementById(`attack-map-tab-${next}`)?.focus();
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
        <p className="text-xs text-muted">HackLynx simulation · not affiliated with MITRE or Lockheed Martin</p>
        <button type="button" className={`${button} inline-flex items-center gap-1`} onClick={() => dispatch({ type: "reset" })}>
          <RotateCcw size={14} aria-hidden="true" /> Start over
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto min-[900px]:flex-row min-[900px]:overflow-hidden">
        <main className="flex min-h-[28rem] min-w-0 flex-1 flex-col">
          <div role="tablist" aria-label="Attack mapping tools" className="flex flex-wrap gap-1 border-b border-line px-3 pt-2">
            {TOOLS.map((tool, index) => (
              <button
                key={tool.id}
                id={`attack-map-tab-${tool.id}`}
                type="button"
                role="tab"
                aria-selected={state.tool === tool.id}
                aria-controls="attack-map-panel"
                tabIndex={state.tool === tool.id ? 0 : -1}
                onClick={() => dispatch({ type: "tool.open", tool: tool.id })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tool === tool.id ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {tool.label}
              </button>
            ))}
          </div>
          <div id="attack-map-panel" role="tabpanel" aria-labelledby={`attack-map-tab-${state.tool}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded ? <RecordTasks project={definition.slug} done={definition.tasks.filter((task) => task.check(state)).length} total={definition.tasks.length} complete={state.completedAt !== null} /> : null}
            {loaded && state.tool === "report" ? <Report /> : null}
            {loaded && state.tool === "stages" ? <Stages state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "tactics" ? <Tactics state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "controls" ? <Controls state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "map" ? <BoardMap state={state} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Ticket({ definition, state, dispatch }: { definition: AttackMapProject; state: AttackMapState; dispatch: Dispatch }) {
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

function Report() {
  return (
    <section aria-label="Incident report">
      <h2 className="text-sm font-semibold">{COMPANY}: summary of the ransomware incident</h2>
      <p className="mt-1 text-sm text-muted">
        A public summary of the incident at a competitor. The findings below are listed as the investigators wrote them up, not in the order the attack happened. Work out the order from the details.
      </p>
      <ul className="mt-3 space-y-2">
        {SHUFFLED.map((id, index) => (
          <li key={id} className="rounded border border-line bg-background p-3 text-sm">
            <span className="text-xs text-muted">Finding {index + 1}</span>
            <p>{eventById(id).text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Stages({ state, dispatch }: { state: AttackMapState; dispatch: Dispatch }) {
  return (
    <section aria-label="Attack stages">
      <p className="text-sm text-muted">
        Put the findings in the order the attack happened, using the arrows, then name the Cyber Kill Chain stage each one belongs to.
      </p>
      <ol className="mt-3 space-y-2">
        {state.order.map((id, index) => {
          const event = eventById(id);
          return (
            <li key={id} className="flex flex-col gap-2 rounded border border-line bg-background p-3 sm:flex-row sm:items-start">
              <span className="w-6 shrink-0 text-sm font-semibold text-muted" aria-hidden="true">
                {index + 1}
              </span>
              <p className="min-w-0 flex-1 text-sm">{event.text}</p>
              <div className="flex shrink-0 flex-col gap-2 sm:w-52">
                <label className="text-sm">
                  <span className="mb-1 block text-xs text-muted">Kill Chain stage</span>
                  <select className={field} value={state.stageOf[id] ?? ""} onChange={(e) => dispatch({ type: "stage.set", id, value: e.target.value })}>
                    <option value="">Choose…</option>
                    {STAGES.map((stage) => (
                      <option key={stage.id} value={stage.id}>
                        {stage.name}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex gap-2">
                  <button type="button" className={`${button} inline-flex items-center gap-1`} disabled={index === 0} onClick={() => dispatch({ type: "order.move", id, direction: "up" })}>
                    <ArrowUp size={14} aria-hidden="true" /> Earlier<span className="sr-only"> (finding currently at position {index + 1})</span>
                  </button>
                  <button type="button" className={`${button} inline-flex items-center gap-1`} disabled={index === state.order.length - 1} onClick={() => dispatch({ type: "order.move", id, direction: "down" })}>
                    <ArrowDown size={14} aria-hidden="true" /> Later<span className="sr-only"> (finding currently at position {index + 1})</span>
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function stageName(state: AttackMapState, id: string) {
  const stage = STAGES.find((item) => item.id === state.stageOf[id as keyof typeof state.stageOf]);
  return stage ? stage.name : "Stage not named yet";
}

function Tactics({ state, dispatch }: { state: AttackMapState; dispatch: Dispatch }) {
  return (
    <section aria-label="ATT&CK tactics">
      <p className="text-sm text-muted">Choose the Enterprise ATT&amp;CK tactic, the attacker&apos;s goal, that matches each finding. The Kill Chain has no exact equivalent of some stages, so pick the closest tactic.</p>
      <ul className="mt-3 space-y-2">
        {state.order.map((id) => {
          const event = eventById(id);
          return (
            <li key={id} className="flex flex-col gap-2 rounded border border-line bg-background p-3 sm:flex-row sm:items-start">
              <div className="min-w-0 flex-1 text-sm">
                <p className="text-xs font-semibold text-muted">{stageName(state, id)}</p>
                <p>{event.text}</p>
              </div>
              <label className="text-sm sm:w-56 sm:shrink-0">
                <span className="mb-1 block text-xs text-muted">ATT&amp;CK tactic</span>
                <select className={field} value={state.tacticOf[id] ?? ""} onChange={(e) => dispatch({ type: "tactic.set", id, value: e.target.value })}>
                  <option value="">Choose…</option>
                  {TACTICS.map((tactic) => (
                    <option key={tactic.id} value={tactic.id}>
                      {tactic.name}
                    </option>
                  ))}
                </select>
              </label>
            </li>
          );
        })}
      </ul>
      <h3 className="mt-5 text-sm font-semibold">The 14 Enterprise tactics</h3>
      <dl className="mt-2 grid gap-x-4 gap-y-1 text-xs sm:grid-cols-[11rem_1fr]">
        {TACTICS.map((tactic) => (
          <div key={tactic.id} className="contents">
            <dt className="font-semibold">{tactic.name}</dt>
            <dd className="text-muted">{tactic.goal}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Controls({ state, dispatch }: { state: AttackMapState; dispatch: Dispatch }) {
  return (
    <section aria-label="Controls">
      <p className="text-sm text-muted">
        Choose one control for each stage. Use a control only once, and mix preventive, detective and response controls. If the stage happens entirely on the attacker&apos;s side and we have nothing to place there, report it as a gap.
      </p>
      <ul className="mt-3 space-y-2">
        {state.order.map((id) => {
          const event = eventById(id);
          return (
            <li key={id} className="flex flex-col gap-2 rounded border border-line bg-background p-3 sm:flex-row sm:items-start">
              <div className="min-w-0 flex-1 text-sm">
                <p className="text-xs font-semibold text-muted">{stageName(state, id)}</p>
                <p>{event.text}</p>
              </div>
              <label className="text-sm sm:w-72 sm:shrink-0">
                <span className="mb-1 block text-xs text-muted">Control at this stage</span>
                <select className={field} value={state.controlOf[id] ?? ""} onChange={(e) => dispatch({ type: "control.set", id, value: e.target.value })}>
                  <option value="">Choose…</option>
                  {CONTROLS.map((control) => (
                    <option key={control.id} value={control.id}>
                      {control.label} ({control.kind})
                    </option>
                  ))}
                  <option value={GAP_ID}>{GAP_LABEL}</option>
                </select>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function BoardMap({ state }: { state: AttackMapState }) {
  return (
    <section aria-label="Board map">
      <p className="text-sm text-muted">The one-page attack-chain map built from your choices. Check it before you submit the ticket.</p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">Attack chain with ATT&amp;CK tactics and controls</caption>
          <thead>
            <tr className="border-b border-line text-xs text-muted">
              <th scope="col" className="py-1 pr-3 font-normal">
                #
              </th>
              <th scope="col" className="py-1 pr-3 font-normal">
                Stage
              </th>
              <th scope="col" className="py-1 pr-3 font-normal">
                ATT&amp;CK tactic
              </th>
              <th scope="col" className="py-1 font-normal">
                Control
              </th>
            </tr>
          </thead>
          <tbody>
            {state.order.map((id, index) => {
              const tactic = TACTICS.find((item) => item.id === state.tacticOf[id]);
              const pick = state.controlOf[id];
              const control = CONTROLS.find((item) => item.id === pick);
              return (
                <tr key={id} className="border-b border-line align-top">
                  <td className="py-2 pr-3">{index + 1}</td>
                  <td className="py-2 pr-3">{stageName(state, id)}</td>
                  <td className="py-2 pr-3">{tactic ? tactic.name : "Not chosen"}</td>
                  <td className="py-2">{control ? `${control.label} (${control.kind})` : pick === GAP_ID ? "Gap: no control available to us" : "Not chosen"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted">Real attacks do not always follow this order and often repeat stages on a second system. Techniques seen in this incident: T1566 Phishing, T1059 Command and Scripting Interpreter, T1486 Data Encrypted for Impact.</p>
    </section>
  );
}
