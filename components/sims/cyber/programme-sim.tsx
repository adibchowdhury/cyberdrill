"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Circle, RotateCcw } from "lucide-react";
import { lessonHref } from "@/lib/path/data";
import { applyAction, draftProblems, emptyFunctions, functionCounts, gapFeedback, policiesFeedback, progressPercent, reasonsFeedback } from "@/lib/sims/cyber/programme/engine";
import { createBrowserStore } from "@/lib/sims/cyber/programme/persistence";
import { COMPANY, DOCUMENTS, FRAMEWORKS, FUNCTIONS, KIND_LABELS, LAYER_LABELS, OUTCOMES, PEOPLE, POLICIES, PRACTICES, PROFILE, REASONS, SAFEGUARDS, SCOPES, STATUS_LABELS, TODAY } from "@/lib/sims/cyber/programme/scenario";
import type { FrameworkKind, FunctionId, LayerKind, ProgrammeAction, ProgrammeProject, ProgrammeState, ProgrammeTool, SafeguardStatus } from "@/lib/sims/cyber/programme/types";
import { Mascot } from "@/components/brand/mascot";
import { whenProgressReady } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

const store = createBrowserStore();

const TOOLS: { id: ProgrammeTool; label: string }[] = [
  { id: "profile", label: "Firm profile" },
  { id: "frameworks", label: "Frameworks" },
  { id: "assessment", label: "Where we stand" },
  { id: "policies", label: "Policies" },
];

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";

type Dispatch = (action: ProgrammeAction) => void;

export function ProgrammeWorkbench({ definition, title, eyebrow, backHref }: { definition: ProgrammeProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<ProgrammeState>(() => definition.initial());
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
    (action: ProgrammeAction) => {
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
    document.getElementById(`programme-tab-${next}`)?.focus();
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
          <div role="tablist" aria-label="Security programme workspace" className="flex flex-wrap gap-1 border-b border-line px-3 pt-2">
            {TOOLS.map((tool, index) => (
              <button
                key={tool.id}
                id={`programme-tab-${tool.id}`}
                type="button"
                role="tab"
                aria-selected={state.tool === tool.id}
                aria-controls="programme-panel"
                tabIndex={state.tool === tool.id ? 0 : -1}
                onClick={() => dispatch({ type: "tool.open", tool: tool.id })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tool === tool.id ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {tool.label}
              </button>
            ))}
          </div>
          <div id="programme-panel" role="tabpanel" aria-labelledby={`programme-tab-${state.tool}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded ? <RecordTasks project={definition.slug} done={definition.tasks.filter((task) => task.check(state)).length} total={definition.tasks.length} complete={state.completedAt !== null} /> : null}
            {loaded && state.tool === "profile" ? <Profile /> : null}
            {loaded && state.tool === "frameworks" ? <Frameworks state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "assessment" ? <Assessment state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "policies" ? <Policies state={state} dispatch={dispatch} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Ticket({ definition, state, dispatch }: { definition: ProgrammeProject; state: ProgrammeState; dispatch: Dispatch }) {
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

function Profile() {
  return (
    <section aria-label="Firm profile">
      <h2 className="text-sm font-semibold">{COMPANY}</h2>
      <p className="mt-1 text-sm text-muted">What Helen, Sam and Priya told you. Use these facts for every decision in the other tabs. Today is {TODAY}.</p>
      <table className="mt-3 w-full border-collapse text-left text-sm">
        <caption className="sr-only">Firm profile</caption>
        <tbody>
          {PROFILE.map((row) => (
            <tr key={row.item} className="border-b border-line align-top">
              <th scope="row" className="w-32 py-2 pr-3 text-xs font-semibold uppercase tracking-wide text-muted">
                {row.item}
              </th>
              <td className="py-2">{row.detail}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted">People</h3>
      <ul className="mt-1 space-y-1 text-sm">
        {PEOPLE.map((person) => (
          <li key={person.id}>
            {person.name} - {person.role}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Frameworks({ state, dispatch }: { state: ProgrammeState; dispatch: Dispatch }) {
  const feedback = reasonsFeedback(state);
  return (
    <section aria-label="Frameworks">
      <p className="text-sm text-muted">Say what kind of thing each framework is, then recommend one for {COMPANY} and give your reasons.</p>
      <ul className="mt-3 space-y-3">
        {FRAMEWORKS.map((framework) => (
          <li key={framework.id} className="rounded border border-line bg-background p-3">
            <h3 className="text-sm font-semibold">{framework.name}</h3>
            <p className="mt-1 text-sm">{framework.detail}</p>
            <label className="mt-2 block text-sm">
              <span className="mb-1 block text-xs text-muted">Kind of framework: {framework.name}</span>
              <select className={`${field} sm:max-w-xs`} value={state.kinds[framework.id] ?? ""} onChange={(event) => dispatch({ type: "kind.set", id: framework.id, value: event.target.value as FrameworkKind })}>
                <option value="">Choose…</option>
                {KIND_LABELS.map((kind) => (
                  <option key={kind.id} value={kind.id}>
                    {kind.label}
                  </option>
                ))}
              </select>
            </label>
          </li>
        ))}
      </ul>
      <h3 className="mt-5 text-sm font-semibold">Recommendation</h3>
      <label className="mt-2 block text-sm">
        <span className="mb-1 block text-xs text-muted">Framework to start from</span>
        <select className={`${field} sm:max-w-sm`} value={state.pick} onChange={(event) => dispatch({ type: "pick.set", value: event.target.value })}>
          <option value="">Choose…</option>
          {FRAMEWORKS.map((framework) => (
            <option key={framework.id} value={framework.id}>
              {framework.name}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="mt-3">
        <legend className="text-xs text-muted">Reasons to put in the recommendation (tick every one that is true)</legend>
        <ul className="mt-1 space-y-2">
          {REASONS.map((reason) => (
            <li key={reason.id}>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={state.reasons.includes(reason.id)} onChange={() => dispatch({ type: "reason.toggle", id: reason.id })} />
                <span>{reason.text}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <p className="mt-3 text-sm" role="status">
        {feedback ?? "A sound recommendation, with reasons that come from the firm's own facts."}
      </p>
    </section>
  );
}

function Assessment({ state, dispatch }: { state: ProgrammeState; dispatch: Dispatch }) {
  const counts = functionCounts(state);
  const mapped = PRACTICES.every((practice) => state.mapping[practice.id]);
  const empty = mapped ? emptyFunctions(state) : [];
  const assessed = SAFEGUARDS.every((safeguard) => state.statuses[safeguard.id]);
  return (
    <section aria-label="Where we stand">
      <h2 className="text-sm font-semibold">Current Profile: practice by Function</h2>
      <p className="mt-1 text-sm text-muted">Put each thing the firm already does under the NIST CSF Function it belongs to.</p>
      <ul className="mt-3 space-y-3">
        {PRACTICES.map((practice) => (
          <li key={practice.id} className="rounded border border-line bg-background p-3">
            <p className="text-sm">{practice.text}</p>
            <label className="mt-2 block text-sm">
              <span className="sr-only">Function for: {practice.text}</span>
              <select className={`${field} sm:max-w-xs`} value={state.mapping[practice.id] ?? ""} onChange={(event) => dispatch({ type: "practice.map", id: practice.id, value: event.target.value as FunctionId | "" })}>
                <option value="">Choose a Function…</option>
                {FUNCTIONS.map((fn) => (
                  <option key={fn.id} value={fn.id}>
                    {fn.name}
                  </option>
                ))}
              </select>
            </label>
          </li>
        ))}
      </ul>
      <table className="mt-4 w-full max-w-md border-collapse text-left text-sm">
        <caption className="mb-1 text-left text-xs font-semibold uppercase tracking-wide text-muted">Practices per Function, from your mapping</caption>
        <thead>
          <tr className="border-b border-line text-xs text-muted">
            <th scope="col" className="py-1 pr-3">Function</th>
            <th scope="col" className="py-1">Practices</th>
          </tr>
        </thead>
        <tbody>
          {FUNCTIONS.map((fn) => (
            <tr key={fn.id} className="border-b border-line">
              <th scope="row" className="py-1 pr-3 font-normal">
                {fn.name} <span className="text-xs text-muted">{fn.summary}</span>
              </th>
              <td className="py-1">{counts[fn.id]}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className="mt-6 text-sm font-semibold">Target Profile: close the gaps</h2>
      {!mapped ? (
        <p className="mt-1 text-sm text-muted">Map every practice above and the empty Functions appear here.</p>
      ) : empty.length === 0 ? (
        <p className="mt-1 text-sm">Every Function has a practice. Check your mapping against lesson 2.</p>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted">These Functions have nothing in place. Give each one a task: the outcome it delivers, an owner and a due date.</p>
          <ul className="mt-3 space-y-3">
            {empty.map((fn) => {
              const gap = state.gaps[fn] ?? { outcome: "", owner: "", due: "" };
              const name = FUNCTIONS.find((candidate) => candidate.id === fn)?.name ?? fn;
              const message = gapFeedback(state, fn);
              return (
                <li key={fn} className="rounded border border-line bg-background p-3">
                  <h3 className="text-sm font-semibold">{name}: nothing in place</h3>
                  <div className="mt-2 grid gap-2 sm:grid-cols-3">
                    <label className="text-sm sm:col-span-3">
                      <span className="mb-1 block text-xs text-muted">Outcome for {name}</span>
                      <select className={field} value={gap.outcome} onChange={(event) => dispatch({ type: "gap.set", fn, field: "outcome", value: event.target.value })}>
                        <option value="">Choose…</option>
                        {OUTCOMES.map((outcome) => (
                          <option key={outcome.id} value={outcome.id}>
                            {outcome.text}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-sm">
                      <span className="mb-1 block text-xs text-muted">Owner for {name}</span>
                      <select className={field} value={gap.owner} onChange={(event) => dispatch({ type: "gap.set", fn, field: "owner", value: event.target.value })}>
                        <option value="">Choose…</option>
                        {PEOPLE.map((person) => (
                          <option key={person.id} value={person.id}>
                            {person.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-sm">
                      <span className="mb-1 block text-xs text-muted">Due date for {name} (YYYY-MM-DD)</span>
                      <input className={field} value={gap.due} placeholder="2027-03-31" onChange={(event) => dispatch({ type: "gap.set", fn, field: "due", value: event.target.value })} />
                    </label>
                  </div>
                  {message ? (
                    <p className="mt-2 text-xs text-muted" role="status">
                      {message}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </>
      )}

      <h2 className="mt-6 text-sm font-semibold">First wins: how far along are we?</h2>
      <p className="mt-1 text-sm text-muted">Mark each safeguard from the evidence. Count a safeguard as done only when it is configured and working, not when a tool is merely installed.</p>
      <ul className="mt-3 space-y-3">
        {SAFEGUARDS.map((safeguard) => (
          <li key={safeguard.id} className="rounded border border-line bg-background p-3">
            <h3 className="text-sm font-semibold">{safeguard.name}</h3>
            <p className="mt-1 text-sm">{safeguard.evidence}</p>
            <label className="mt-2 block text-sm">
              <span className="mb-1 block text-xs text-muted">Status of {safeguard.name}</span>
              <select className={`${field} sm:max-w-xs`} value={state.statuses[safeguard.id] ?? ""} onChange={(event) => dispatch({ type: "safeguard.set", id: safeguard.id, value: event.target.value as SafeguardStatus })}>
                <option value="">Choose…</option>
                {STATUS_LABELS.map((status) => (
                  <option key={status.id} value={status.id}>
                    {status.label}
                  </option>
                ))}
              </select>
            </label>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm" role="status">
        {assessed ? `Progress for the board: ${progressPercent(state)}% of the first wins are done (${SAFEGUARDS.filter((s) => state.statuses[s.id] === "done").length} of ${SAFEGUARDS.length}; partly done does not count).` : "Mark every safeguard to see the progress figure for the board."}
      </p>
    </section>
  );
}

function Policies({ state, dispatch }: { state: ProgrammeState; dispatch: Dispatch }) {
  const feedback = policiesFeedback(state);
  const chosen = POLICIES.filter((policy) => state.chosen.includes(policy.id));
  return (
    <section aria-label="Policies">
      <h2 className="text-sm font-semibold">First five policies</h2>
      <p className="mt-1 text-sm text-muted">Tick the five policies the firm should write first. Each answers something in the firm profile.</p>
      <ul className="mt-3 space-y-2">
        {POLICIES.map((policy) => (
          <li key={policy.id} className="rounded border border-line bg-background p-3">
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={state.chosen.includes(policy.id)} onChange={() => dispatch({ type: "policy.toggle", id: policy.id })} />
              <span>
                <span className="font-semibold">{policy.name}</span>
                <span className="block text-xs text-muted">{policy.why}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm" role="status">
        {feedback ?? "Five policies that answer what went wrong. Now write each one."}
      </p>

      {feedback === null && chosen.length === 5 ? (
        <>
          <h2 className="mt-6 text-sm font-semibold">Write each policy</h2>
          <p className="mt-1 text-sm text-muted">
            A good policy names an owner, applies to a clear scope, has a review date and uses &quot;must&quot; for requirements. Review dates fall within a year of {TODAY}.
          </p>
          <ul className="mt-3 space-y-4">
            {chosen.map((policy) => {
              const draft = state.drafts[policy.id] ?? { owner: "", scope: "", review: "", rule: "" };
              const problems = draftProblems(state, policy.id);
              const touched = draft.owner || draft.scope || draft.review || draft.rule;
              return (
                <li key={policy.id} className="rounded border border-line bg-background p-3">
                  <h3 className="text-sm font-semibold">{policy.name} policy</h3>
                  <div className="mt-2 grid gap-2 sm:grid-cols-3">
                    <label className="text-sm">
                      <span className="mb-1 block text-xs text-muted">Owner of {policy.name}</span>
                      <select className={field} value={draft.owner} onChange={(event) => dispatch({ type: "draft.set", id: policy.id, field: "owner", value: event.target.value })}>
                        <option value="">Choose…</option>
                        {PEOPLE.map((person) => (
                          <option key={person.id} value={person.id}>
                            {person.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-sm">
                      <span className="mb-1 block text-xs text-muted">Scope of {policy.name}</span>
                      <select className={field} value={draft.scope} onChange={(event) => dispatch({ type: "draft.set", id: policy.id, field: "scope", value: event.target.value })}>
                        {SCOPES.map((scope) => (
                          <option key={scope.id} value={scope.id}>
                            {scope.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-sm">
                      <span className="mb-1 block text-xs text-muted">Review date of {policy.name} (YYYY-MM-DD)</span>
                      <input className={field} value={draft.review} placeholder="2027-07-18" onChange={(event) => dispatch({ type: "draft.set", id: policy.id, field: "review", value: event.target.value })} />
                    </label>
                  </div>
                  <label className="mt-2 block text-sm">
                    <span className="mb-1 block text-xs text-muted">The rule ({draft.rule.trim().length} characters, at least 60)</span>
                    <textarea className={`${field} h-24`} value={draft.rule} onChange={(event) => dispatch({ type: "draft.set", id: policy.id, field: "rule", value: event.target.value })} />
                  </label>
                  <div role="status" className="mt-2 text-xs text-muted">
                    {!touched ? null : problems.length === 0 ? <p>This policy is complete.</p> : <ul className="list-disc pl-5">{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      ) : null}

      <h2 className="mt-6 text-sm font-semibold">Policy, standard, procedure or guideline?</h2>
      <p className="mt-1 text-sm text-muted">Priya has pasted four lines from other companies&apos; documents. Say which layer each one belongs to, so you keep them in separate documents.</p>
      <ul className="mt-3 space-y-3">
        {DOCUMENTS.map((doc) => (
          <li key={doc.id} className="rounded border border-line bg-background p-3">
            <p className="text-sm">{doc.text}</p>
            <label className="mt-2 block text-sm">
              <span className="sr-only">Layer for: {doc.text}</span>
              <select className={`${field} sm:max-w-xs`} value={state.layers[doc.id] ?? ""} onChange={(event) => dispatch({ type: "layer.set", id: doc.id, value: event.target.value as LayerKind })}>
                <option value="">Choose…</option>
                {LAYER_LABELS.map((layer) => (
                  <option key={layer.id} value={layer.id}>
                    {layer.label}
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
