"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Circle, RotateCcw } from "lucide-react";
import { lessonHref } from "@/lib/path/data";
import { applyAction } from "@/lib/sims/cyber/access/engine";
import { createBrowserStore } from "@/lib/sims/cyber/access/persistence";
import { COMPANY, FINDINGS, MFA_SCENARIOS, PEOPLE, PERMISSIONS, ROLES, SHARED_ACCOUNT, SIGN_IN_LOG, SSO_STATEMENTS } from "@/lib/sims/cyber/access/scenario";
import type { AccessAction, AccessProject, AccessState, AccessTool, Rating } from "@/lib/sims/cyber/access/types";
import { whenProgressReady } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

const store = createBrowserStore();

const TOOLS: { id: AccessTool; label: string }[] = [
  { id: "audit", label: "Audit findings" },
  { id: "log", label: "Sign-in log" },
  { id: "mfa", label: "MFA planner" },
  { id: "roles", label: "Roles and accounts" },
  { id: "sso", label: "SSO and proposal" },
];

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";

type Dispatch = (action: AccessAction) => void;

export function AccessWorkbench({ definition, title, eyebrow, backHref }: { definition: AccessProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<AccessState>(() => definition.initial());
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
    (action: AccessAction) => {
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
    document.getElementById(`access-tab-${next}`)?.focus();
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
            {TOOLS.map((tool, index) => (
              <button
                key={tool.id}
                id={`access-tab-${tool.id}`}
                type="button"
                role="tab"
                aria-selected={state.tool === tool.id}
                aria-controls="access-panel"
                tabIndex={state.tool === tool.id ? 0 : -1}
                onClick={() => dispatch({ type: "tool.open", tool: tool.id })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tool === tool.id ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {tool.label}
              </button>
            ))}
          </div>
          <div id="access-panel" role="tabpanel" aria-labelledby={`access-tab-${state.tool}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded ? <RecordTasks project={definition.slug} done={definition.tasks.filter((task) => task.check(state)).length} total={definition.tasks.length} complete={state.completedAt !== null} /> : null}
            {loaded && state.tool === "audit" ? <Audit state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "log" ? <SignInLog /> : null}
            {loaded && state.tool === "mfa" ? <Mfa state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "roles" ? <Roles state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "sso" ? <Sso state={state} dispatch={dispatch} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Ticket({ definition, state, dispatch }: { definition: AccessProject; state: AccessState; dispatch: Dispatch }) {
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

function Audit({ state, dispatch }: { state: AccessState; dispatch: Dispatch }) {
  return (
    <section aria-label="Audit findings">
      <p className="text-sm text-muted">
        Marcus Lee&apos;s audit of {COMPANY}. Rate each finding High, Medium or Low for the risk it creates. Check the Sign-in log tab for evidence first.
      </p>
      <ul className="mt-3 space-y-3">
        {FINDINGS.map((finding) => (
          <li key={finding.id} className="rounded border border-line bg-background p-3">
            <h3 className="text-sm font-semibold">{finding.title}</h3>
            <p className="mt-1 text-sm text-muted">{finding.detail}</p>
            <label className="mt-2 block max-w-xs text-sm">
              <span className="mb-1 block text-xs text-muted">Risk rating</span>
              <select className={field} value={state.ratings[finding.id] ?? ""} onChange={(event) => dispatch({ type: "rating.set", finding: finding.id, value: event.target.value as Rating })}>
                <option value="">Choose…</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SignInLog() {
  return (
    <section aria-label="Sign-in log">
      <p className="text-sm text-muted">Excerpt of the identity provider&apos;s sign-in log for 15 December 2026 (UTC).</p>
      <div className="mt-3 overflow-x-auto">
        <table className="min-w-full border-collapse font-mono text-xs">
          <caption className="sr-only">Sign-in log excerpt</caption>
          <thead>
            <tr className="text-left text-muted">
              <th className="py-1 pr-4 font-normal">Time</th>
              <th className="pr-4 font-normal">User</th>
              <th className="pr-4 font-normal">Source</th>
              <th className="pr-4 font-normal">Application</th>
              <th className="pr-4 font-normal">Result</th>
              <th className="font-normal">MFA</th>
            </tr>
          </thead>
          <tbody>
            {SIGN_IN_LOG.map((row, index) => (
              <tr key={index} className="border-t border-line">
                <td className="py-1 pr-4">{row.time}</td>
                <td className="pr-4">{row.user}</td>
                <td className="pr-4">{row.source}</td>
                <td className="pr-4">{row.app}</td>
                <td className="pr-4">{row.result}</td>
                <td>{row.mfa}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted">The office network uses 192.0.2.0/24. Shared account: {SHARED_ACCOUNT}.</p>
    </section>
  );
}

function Mfa({ state, dispatch }: { state: AccessState; dispatch: Dispatch }) {
  return (
    <section aria-label="MFA planner">
      <p className="text-sm text-muted">Choose the control for each place. Pick the weakest option that the lessons would still accept, not the most expensive one.</p>
      <ul className="mt-3 space-y-3">
        {MFA_SCENARIOS.map((scenario) => (
          <li key={scenario.id} className="rounded border border-line bg-background p-3">
            <h3 className="text-sm font-semibold">{scenario.title}</h3>
            <p className="mt-1 text-sm text-muted">{scenario.detail}</p>
            <label className="mt-2 block text-sm">
              <span className="mb-1 block text-xs text-muted">Choice</span>
              <select className={field} value={state.mfa[scenario.id] ?? ""} onChange={(event) => dispatch({ type: "mfa.set", scenario: scenario.id, method: event.target.value })}>
                <option value="">Choose…</option>
                {scenario.options.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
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

function Roles({ state, dispatch }: { state: AccessState; dispatch: Dispatch }) {
  return (
    <section aria-label="Roles and accounts" className="space-y-6">
      <div>
        <h3 className="text-sm font-semibold">1. Give each role only what its job needs</h3>
        <p className="mt-1 text-xs text-muted">Tick the permissions for each role. A role that can both request and approve a payment breaks separation of duties.</p>
        <div className="mt-2 overflow-x-auto">
          <table className="min-w-full border-collapse text-sm">
            <caption className="sr-only">Permissions granted to each role</caption>
            <thead>
              <tr className="text-left">
                <th scope="col" className="py-1 pr-4 font-normal text-muted">Permission</th>
                {ROLES.map((role) => (
                  <th key={role.id} scope="col" className="px-2 py-1 text-xs font-semibold">
                    {role.name}
                    <span className="block font-normal text-muted">{role.job}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERMISSIONS.map((permission) => (
                <tr key={permission.id} className="border-t border-line">
                  <th scope="row" className="py-1 pr-4 text-left font-normal">{permission.label}</th>
                  {ROLES.map((role) => (
                    <td key={role.id} className="px-2 text-center">
                      <input
                        type="checkbox"
                        aria-label={`${role.name}: ${permission.label}`}
                        checked={state.grants[role.id]?.includes(permission.id) ?? false}
                        onChange={() => dispatch({ type: "grant.toggle", role: role.id, permission: permission.id })}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <label className="mt-3 flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={state.adminSeparate} onChange={(event) => dispatch({ type: "admin.separate", value: event.target.checked })} />
          <span>IT Administrators use a separate admin account for admin work, and a normal account for email and browsing</span>
        </label>
      </div>
      <div>
        <h3 className="text-sm font-semibold">2. Replace the shared account {SHARED_ACCOUNT}</h3>
        <p className="mt-1 text-xs text-muted">Four people use it today. Give each a named account in the role their job needs, then disable the shared account.</p>
        <ul className="mt-2 space-y-2">
          {PEOPLE.map((person) => (
            <li key={person.id} className="grid items-center gap-2 sm:grid-cols-[1fr_14rem]">
              <span className="text-sm">
                {person.name} <span className="text-muted">({person.job})</span>
              </span>
              <label>
                <span className="sr-only">Role for {person.name}</span>
                <select className={field} value={state.assignments[person.id] ?? "shared"} onChange={(event) => dispatch({ type: "assign.set", person: person.id, role: event.target.value })}>
                  <option value="shared">Still on {SHARED_ACCOUNT}</option>
                  {ROLES.map((role) => (
                    <option key={role.id} value={role.id}>
                      Named account: {role.name}
                    </option>
                  ))}
                </select>
              </label>
            </li>
          ))}
        </ul>
        <label className="mt-3 flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={state.sharedDisabled} onChange={(event) => dispatch({ type: "shared.disable", value: event.target.checked })} />
          <span>Disable the {SHARED_ACCOUNT} account and change its password</span>
        </label>
      </div>
    </section>
  );
}

function Sso({ state, dispatch }: { state: AccessState; dispatch: Dispatch }) {
  return (
    <section aria-label="SSO and proposal" className="space-y-6">
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">Single sign-on for the new design</legend>
        <p className="text-xs text-muted">Tick the statements that are true.</p>
        {SSO_STATEMENTS.map((item) => (
          <label key={item.id} className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={state.ssoStatements.includes(item.id)} onChange={() => dispatch({ type: "sso.toggle", id: item.id })} />
            <span>{item.label}</span>
          </label>
        ))}
      </fieldset>
      <label className="block text-sm">
        <span className="mb-1 block text-sm font-semibold">Change proposal</span>
        <span className="mb-1 block text-xs text-muted">Summarise the changes for the auditor: the shared account, MFA, roles with least privilege and SSO.</span>
        <textarea className={`${field} h-40`} value={state.note} onChange={(event) => dispatch({ type: "note.set", value: event.target.value })} />
      </label>
    </section>
  );
}
