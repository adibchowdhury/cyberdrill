"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Check, Circle, RotateCcw, X } from "lucide-react";
import { lessonHref } from "@/lib/path/data";
import { applyAction, flowResults, formatPorts, planFeedback, policyFeedback } from "@/lib/sims/cyber/firewall-review/engine";
import { createBrowserStore } from "@/lib/sims/cyber/firewall-review/persistence";
import { CLASSES, COMPANY, COUNTERS_RESET, FLOWS, RULES, STATE_QUESTIONS, STEPS } from "@/lib/sims/cyber/firewall-review/scenario";
import type { Rule } from "@/lib/sims/cyber/firewall-review/scenario";
import type { FirewallAction, FirewallProject, FirewallState, FirewallTool, RuleClass } from "@/lib/sims/cyber/firewall-review/types";
import { whenProgressReady } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

const store = createBrowserStore();

const TOOLS: { id: FirewallTool; label: string }[] = [
  { id: "rules", label: "Rule base" },
  { id: "state", label: "Stateful or not" },
  { id: "policy", label: "New policy" },
  { id: "plan", label: "Change plan" },
];

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";

type Dispatch = (action: FirewallAction) => void;

export function FirewallWorkbench({ definition, title, eyebrow, backHref }: { definition: FirewallProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<FirewallState>(() => definition.initial());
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
    (action: FirewallAction) => {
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
    document.getElementById(`firewall-tab-${next}`)?.focus();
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
          <div role="tablist" aria-label="Firewall review workspace" className="flex flex-wrap gap-1 border-b border-line px-3 pt-2">
            {TOOLS.map((tool, index) => (
              <button
                key={tool.id}
                id={`firewall-tab-${tool.id}`}
                type="button"
                role="tab"
                aria-selected={state.tool === tool.id}
                aria-controls="firewall-panel"
                tabIndex={state.tool === tool.id ? 0 : -1}
                onClick={() => dispatch({ type: "tool.open", tool: tool.id })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tool === tool.id ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {tool.label}
              </button>
            ))}
          </div>
          <div id="firewall-panel" role="tabpanel" aria-labelledby={`firewall-tab-${state.tool}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded ? <RecordTasks project={definition.slug} done={definition.tasks.filter((task) => task.check(state)).length} total={definition.tasks.length} complete={state.completedAt !== null} /> : null}
            {loaded && state.tool === "rules" ? <RuleBase state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "state" ? <StateQuestions state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "policy" ? <Policy state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "plan" ? <Plan state={state} dispatch={dispatch} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Ticket({ definition, state, dispatch }: { definition: FirewallProject; state: FirewallState; dispatch: Dispatch }) {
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

function Address({ value }: { value: string }) {
  return <span className="font-mono">{value === "any" ? "Any" : value}</span>;
}

function RuleBase({ state, dispatch }: { state: FirewallState; dispatch: Dispatch }) {
  const reviewed = RULES.filter((rule) => rule.reviewed);
  const cleanup = RULES.find((rule) => rule.id === "r13")!;
  return (
    <section aria-label="Rule base">
      <p className="text-sm text-muted">
        The first rules of {COMPANY}&apos;s perimeter firewall, in the order the firewall checks them, with their 12-month hit counts (counters last reset {COUNTERS_RESET}). For each rule, choose what your review finds. Read the evidence, not just the comment.
      </p>
      <ol className="mt-3 space-y-3">
        {state.order
          .map((id) => RULES.find((rule) => rule.id === id)!)
          .filter((rule) => rule.reviewed || rule.id === "r13")
          .map((rule, index) => (
            <RuleCard key={rule.id} rule={rule} position={index + 1} state={state} dispatch={dispatch} />
          ))}
      </ol>
      <p className="mt-3 text-xs text-muted" role="status">
        {reviewed.filter((rule) => state.classified[rule.id] === rule.answer).length} of {reviewed.length} findings match the evidence. {cleanup.name} is the existing final deny and log rule; it is not part of the findings.
      </p>
    </section>
  );
}

function RuleCard({ rule, position, state, dispatch }: { rule: Rule; position: number; state: FirewallState; dispatch: Dispatch }) {
  const value = state.classified[rule.id] ?? "";
  return (
    <li className="rounded border border-line bg-background p-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="text-sm font-semibold">
          {position}. {rule.name}
        </h3>
        <p className="text-sm">
          <Address value={rule.src} /> → <Address value={rule.dst} /> · {rule.proto === "any" ? "Any protocol" : rule.proto.toUpperCase()} · port {formatPorts(rule)} ·{" "}
          <span className={rule.action === "allow" ? "text-foreground" : "font-semibold"}>{rule.action === "allow" ? "Allow" : "Deny"}</span>
          {rule.log ? " · logged" : " · not logged"}
        </p>
      </div>
      <p className="mt-1 text-xs text-muted">
        “{rule.comment}” · owner: {rule.owner} · ticket: {rule.ticket} · hits: {rule.hits.toLocaleString("en-US")}
      </p>
      <p className="mt-1 text-sm">{rule.evidence}</p>
      {rule.reviewed ? (
        <label className="mt-2 block text-sm">
          <span className="mb-1 block text-xs text-muted">Finding for {rule.name}</span>
          <select className={`${field} sm:max-w-xs`} value={value} onChange={(event) => dispatch({ type: "rule.classify", id: rule.id, value: event.target.value as RuleClass })}>
            <option value="">Not reviewed</option>
            {CLASSES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      ) : null}
    </li>
  );
}

function StateQuestions({ state, dispatch }: { state: FirewallState; dispatch: Dispatch }) {
  return (
    <section aria-label="Stateful or not">
      <p className="text-sm text-muted">Two questions the review has to settle before rule 12 can be judged. This firewall is stateful.</p>
      <div className="mt-3 space-y-4">
        {STATE_QUESTIONS.map((question) => {
          const chosen = state.stateAnswers[question.id] ?? "";
          return (
            <fieldset key={question.id} className="rounded border border-line bg-background p-3">
              <legend className="px-1 text-sm font-semibold">{question.prompt}</legend>
              <div className="mt-2 space-y-2">
                {question.choices.map((choice) => (
                  <label key={choice.id} className="flex items-start gap-2 text-sm">
                    <input type="radio" className="mt-1" name={`state-${question.id}`} checked={chosen === choice.id} onChange={() => dispatch({ type: "state.answer", question: question.id, value: choice.id })} />
                    <span>{choice.text}</span>
                  </label>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted" role="status">
                {chosen === "" ? "Choose an answer." : chosen === question.answer ? "Correct." : "Not quite. Think about what a stateful firewall remembers."}
              </p>
            </fieldset>
          );
        })}
      </div>
    </section>
  );
}

function Policy({ state, dispatch }: { state: FirewallState; dispatch: Dispatch }) {
  const results = flowResults(state);
  const feedback = policyFeedback(state);
  return (
    <section aria-label="New policy">
      <p className="text-sm text-muted">
        Build the proposed policy. Switch rules on or off and move them up or down: the firewall checks the list from the top and the first enabled rule that matches decides. A packet that matches nothing is dropped. The traffic checks below update as you change the policy.
      </p>
      <ol className="mt-3 space-y-2">
        {state.order.map((id, index) => {
          const rule = RULES.find((item) => item.id === id)!;
          const enabled = state.enabled[id];
          return (
            <li key={id} className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded border border-line bg-background p-2 ${enabled ? "" : "opacity-60"}`}>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={enabled} onChange={() => dispatch({ type: "rule.toggle", id })} />
                <span className="sr-only">Enable {rule.name}</span>
                <span className="w-6 text-right text-xs text-muted" aria-hidden="true">
                  {index + 1}
                </span>
              </label>
              <span className="min-w-0 flex-1 text-sm">
                <span className="font-semibold">{rule.name}</span>
                {rule.proposed ? <span className="ml-1 text-xs text-muted">(new)</span> : null}: <Address value={rule.src} /> → <Address value={rule.dst} /> · {rule.proto === "any" ? "any" : rule.proto.toUpperCase()} {formatPorts(rule)} · {rule.action === "allow" ? "Allow" : "Deny"}
                <span className="block text-xs text-muted">{rule.comment}</span>
              </span>
              <span className="flex gap-1">
                <button type="button" className={button} aria-label={`Move ${rule.name} up`} disabled={index === 0} onClick={() => dispatch({ type: "rule.move", id, direction: "up" })}>
                  <ArrowUp size={14} aria-hidden="true" />
                </button>
                <button type="button" className={button} aria-label={`Move ${rule.name} down`} disabled={index === state.order.length - 1} onClick={() => dispatch({ type: "rule.move", id, direction: "down" })}>
                  <ArrowDown size={14} aria-hidden="true" />
                </button>
              </span>
            </li>
          );
        })}
      </ol>
      <h3 className="mt-4 text-sm font-semibold">Traffic checks</h3>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <caption className="sr-only">Each check shows what the business needs and what the policy does</caption>
          <thead>
            <tr className="border-b border-line text-xs text-muted">
              <th scope="col" className="py-1 pr-2 font-medium">Traffic</th>
              <th scope="col" className="py-1 pr-2 font-medium">Needed</th>
              <th scope="col" className="py-1 pr-2 font-medium">Policy</th>
              <th scope="col" className="py-1 font-medium">Decided by</th>
            </tr>
          </thead>
          <tbody>
            {results.map(({ flow, verdict, ok }) => (
              <tr key={flow.id} className="border-b border-line align-top">
                <td className="py-1 pr-2">
                  {flow.label}
                  <span className="block font-mono text-xs text-muted">
                    {flow.src} → {flow.dst} {flow.proto.toUpperCase()} {flow.port}
                  </span>
                </td>
                <td className="py-1 pr-2">{flow.want === "allow" ? "Allow" : "Deny"}</td>
                <td className="py-1 pr-2">
                  {verdict.action === "allow" ? "Allowed" : "Denied"} <span className="sr-only">{ok ? "(correct)" : "(wrong)"}</span>
                  {ok ? <Check size={14} className="ml-1 inline text-success" aria-hidden="true" /> : <X size={14} className="ml-1 inline text-warning" aria-hidden="true" />}
                </td>
                <td className="py-1">{verdict.rule ? verdict.rule.name : "Implicit deny"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm" role="status">
        {feedback ?? "Every check passes, nothing unneeded is left on, and the policy ends with default deny and log. Good."}
      </p>
      <p className="mt-1 text-xs text-muted">{FLOWS.length} checks. Replies to allowed connections need no rule: this firewall is stateful.</p>
    </section>
  );
}

function Plan({ state, dispatch }: { state: FirewallState; dispatch: Dispatch }) {
  const feedback = planFeedback(state);
  return (
    <section aria-label="Change plan">
      <p className="text-sm text-muted">Choose the steps that belong in the change plan for CHG-4019, then write the plan for Ines.</p>
      <ul className="mt-3 space-y-2">
        {STEPS.map((step) => (
          <li key={step.id} className="rounded border border-line bg-background p-3">
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={state.steps.includes(step.id)} onChange={() => dispatch({ type: "step.toggle", id: step.id })} />
              <span>{step.text}</span>
            </label>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm" role="status">
        {feedback ?? "A safe plan: approved, reversible, small steps, tested."}
      </p>
      <label className="mt-3 block text-sm">
        <span className="mb-1 block text-xs text-muted">Change plan ({state.note.trim().length} characters, at least 200). Name the ticket, the rollback point, the maintenance window, disabling before deleting, and at least two of the risky rules.</span>
        <textarea className={`${field} h-56`} value={state.note} onChange={(event) => dispatch({ type: "note.set", value: event.target.value })} />
      </label>
    </section>
  );
}
