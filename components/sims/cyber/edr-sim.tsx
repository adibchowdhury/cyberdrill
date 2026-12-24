"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Circle, RotateCcw } from "lucide-react";
import { Mascot } from "@/components/brand/mascot";
import { lessonHref } from "@/lib/path/data";
import { applyAction, coveragePercent, HEALTH_LABEL, inventory } from "@/lib/sims/cyber/edr/engine";
import { createBrowserStore } from "@/lib/sims/cyber/edr/persistence";
import { CHECKS, SUSPECT_HOST, VENDOR_EXCLUSIONS } from "@/lib/sims/cyber/edr/scenario";
import type { EdrAction, EdrProject, EdrState, EdrTab } from "@/lib/sims/cyber/edr/types";
import { whenProgressReady } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

const store = createBrowserStore();

const TABS: { id: EdrTab; label: string }[] = [
  { id: "fleet", label: "Fleet" },
  { id: "hunt", label: "Advanced hunting" },
  { id: "exclusions", label: "Exclusions" },
  { id: "response", label: "Live response" },
  { id: "roles", label: "Roles" },
  { id: "check", label: "Final check" },
];

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-2 py-1 text-xs text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";

type Dispatch = (action: EdrAction) => void;

export function EdrWorkbench({ definition, title, eyebrow, backHref }: { definition: EdrProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<EdrState>(() => definition.initial());
  const [loaded, setLoaded] = useState(false);
  const stateRef = useRef(state);

  useEffect(() => {
    let cancelled = false;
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
    (action: EdrAction) => {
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
    document.getElementById(`edr-tab-${next}`)?.focus();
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
        <p className="text-xs text-muted">HackLynx simulation · not affiliated with any EDR vendor</p>
        <button type="button" className={`${button} inline-flex items-center gap-1 text-sm`} onClick={() => dispatch({ type: "reset" })}>
          <RotateCcw size={14} aria-hidden="true" /> Start over
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto min-[900px]:flex-row min-[900px]:overflow-hidden">
        <main className="flex min-h-[28rem] min-w-0 flex-1 flex-col">
          <div role="tablist" aria-label="EDR console" className="flex flex-wrap gap-1 border-b border-line px-3 pt-2">
            {TABS.map((tab, index) => (
              <button
                key={tab.id}
                id={`edr-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={state.tab === tab.id}
                aria-controls="edr-panel"
                tabIndex={state.tab === tab.id ? 0 : -1}
                onClick={() => dispatch({ type: "tab.open", tab: tab.id })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tab === tab.id ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div id="edr-panel" role="tabpanel" aria-labelledby={`edr-tab-${state.tab}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded ? <RecordTasks project={definition.slug} done={definition.tasks.filter((task) => task.check(state)).length} total={definition.tasks.length} complete={state.completedAt !== null} /> : null}
            {loaded && state.message ? (
              <p role="status" className="mb-3 rounded border border-line bg-background px-3 py-2 text-sm">
                {state.message}
              </p>
            ) : null}
            {loaded && state.tab === "fleet" ? <Fleet state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "hunt" ? <Hunt state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "exclusions" ? <Exclusions state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "response" ? <Response state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "roles" ? <Roles state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "check" ? <Final state={state} dispatch={dispatch} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Ticket({ definition, state, dispatch }: { definition: EdrProject; state: EdrState; dispatch: Dispatch }) {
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

function Fleet({ state, dispatch }: { state: EdrState; dispatch: Dispatch }) {
  const [owner, setOwner] = useState("");
  const [review, setReview] = useState("");
  const [compensating, setCompensating] = useState(false);
  const shown = inventory(state);
  return (
    <section aria-label="Fleet">
      <p className="text-sm text-muted">
        Servers from the Active Directory computer list, joined with what the EDR console knows. Coverage: <strong className="text-foreground">{coveragePercent(state)}%</strong> ({shown.filter((host) => host.health === "active").length} of {shown.length} servers with an Active sensor).
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
          <caption className="sr-only">Servers and their sensor status</caption>
          <thead>
            <tr className="border-b border-line text-xs text-muted">
              <th scope="col" className="py-1 pr-3">Server</th>
              <th scope="col" className="py-1 pr-3">Role / OS</th>
              <th scope="col" className="py-1 pr-3">Sensor health</th>
              <th scope="col" className="py-1 pr-3">Last seen</th>
              <th scope="col" className="py-1 pr-3">Tamper</th>
              <th scope="col" className="py-1">Actions</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((host) => (
              <tr key={host.name} className="border-b border-line align-top">
                <th scope="row" className="py-2 pr-3 font-mono font-semibold">{host.name}{host.isolated ? " (isolated)" : ""}</th>
                <td className="py-2 pr-3">{host.role}<span className="block text-xs text-muted">{host.os}</span></td>
                <td className={`py-2 pr-3 ${host.health === "active" ? "" : "font-semibold text-danger"}`}>
                  {HEALTH_LABEL[host.health]}
                  {host.exception ? <span className="block text-xs font-normal text-muted">Accepted risk: {host.exception.owner}, review {host.exception.review}</span> : null}
                </td>
                <td className="py-2 pr-3">{host.lastSeenDays === null ? "never" : host.lastSeenDays === 0 ? "today" : `${host.lastSeenDays} days ago`}</td>
                <td className="py-2 pr-3">{host.tamper ? "On" : <span className="font-semibold text-danger">Off</span>}</td>
                <td className="py-2">
                  <div className="flex flex-wrap gap-1">
                    <button type="button" className={button} onClick={() => dispatch({ type: "host.diagnose", host: host.name })}>Diagnose<span className="sr-only"> {host.name}</span></button>
                    {host.health === "never" ? <button type="button" className={button} onClick={() => dispatch({ type: "host.onboard", host: host.name })}>Onboard<span className="sr-only"> {host.name}</span></button> : null}
                    {host.health === "inactive" || host.health === "impaired" ? <button type="button" className={button} onClick={() => dispatch({ type: "host.restart", host: host.name })}>Restart sensor<span className="sr-only"> on {host.name}</span></button> : null}
                    {!host.tamper ? <button type="button" className={button} onClick={() => dispatch({ type: "host.tamper", host: host.name })}>Turn on tamper protection<span className="sr-only"> for {host.name}</span></button> : null}
                    {host.health !== "active" ? <button type="button" className={button} onClick={() => dispatch({ type: "host.retire", host: host.name })}>Retire record<span className="sr-only"> of {host.name}</span></button> : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="rounded border border-line bg-background p-3">
          <h3 className="text-sm font-semibold">Network and build fixes</h3>
          <label className="mt-2 flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={state.proxyAllowsEdr} onChange={(event) => dispatch({ type: "proxy.set", allowed: event.target.checked })} />
            <span>Web proxy: allow the EDR cloud service endpoints (edr-cloud.example.net, port 443)</span>
          </label>
          <label className="mt-2 flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={state.imageOnboarding} onChange={(event) => dispatch({ type: "image.set", on: event.target.checked })} />
            <span>Server build image: include the EDR onboarding package</span>
          </label>
        </div>
        <form
          className="rounded border border-line bg-background p-3"
          onSubmit={(event) => {
            event.preventDefault();
            dispatch({ type: "host.exception", host: "FS-OLD01", owner, review, compensating });
          }}
        >
          <h3 className="text-sm font-semibold">Accepted risk for FS-OLD01 (no sensor possible)</h3>
          <label className="mt-2 block text-sm">
            <span className="mb-1 block text-xs text-muted">Risk owner</span>
            <input className={field} value={owner} maxLength={40} onChange={(event) => setOwner(event.target.value)} />
          </label>
          <label className="mt-2 block text-sm">
            <span className="mb-1 block text-xs text-muted">Review date (YYYY-MM-DD)</span>
            <input className={field} value={review} placeholder="2027-03-31" maxLength={10} onChange={(event) => setReview(event.target.value)} />
          </label>
          <label className="mt-2 flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={compensating} onChange={(event) => setCompensating(event.target.checked)} />
            <span>Protected instead by network monitoring, network isolation and extra logging</span>
          </label>
          <button type="submit" className={`${primary} mt-3`}>Record accepted risk</button>
        </form>
      </div>
    </section>
  );
}

function Hunt({ state, dispatch }: { state: EdrState; dispatch: Dispatch }) {
  const [query, setQuery] = useState("DeviceInfo\n| where Timestamp > ago(30d)\n| summarize arg_max(Timestamp, *) by DeviceId\n| project DeviceName, OSPlatform, OnboardingStatus, SensorHealthState, Timestamp\n");
  return (
    <section aria-label="Advanced hunting">
      <p className="text-sm text-muted">Query the telemetry the console holds (30 days). Table: <span className="font-mono">DeviceInfo</span>. Operators: where, summarize arg_max(Timestamp, *) by DeviceId, project, order by, take, count. Edit the query so it lists only the servers whose sensor is not Active. A query only covers machines that are reporting.</p>
      <form
        className="mt-3"
        onSubmit={(event) => {
          event.preventDefault();
          dispatch({ type: "hunt.run", query: query.replace(/\n\s*\|/g, " |").replace(/\n/g, " ") });
        }}
      >
        <label className="block text-sm">
          <span className="mb-1 block text-xs text-muted">Query</span>
          <textarea className={`${field} min-h-28 font-mono`} value={query} spellCheck={false} maxLength={600} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <button type="submit" className={`${primary} mt-2`}>Run query</button>
      </form>
      {state.hunt ? (
        <div className="mt-3" role="region" aria-label="Query results">
          {state.hunt.error ? (
            <p className="text-sm text-danger">{state.hunt.error}</p>
          ) : (
            <>
              <p className="text-xs text-muted">{state.hunt.rows.length} row(s)</p>
              <div className="overflow-x-auto">
                <table className="mt-1 w-full border-collapse text-left text-sm">
                  <caption className="sr-only">Query results</caption>
                  <thead>
                    <tr className="border-b border-line text-xs text-muted">
                      {state.hunt.columns.map((column) => (
                        <th key={column} scope="col" className="py-1 pr-3">{column}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {state.hunt.rows.map((row, index) => (
                      <tr key={index} className="border-b border-line">
                        {row.map((cell, cellIndex) => (
                          <td key={cellIndex} className="py-1 pr-3 font-mono text-xs">{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      ) : null}
    </section>
  );
}

function Exclusions({ state, dispatch }: { state: EdrState; dispatch: Dispatch }) {
  const [host, setHost] = useState("FS01");
  const [path, setPath] = useState("");
  const [owner, setOwner] = useState("");
  const [reason, setReason] = useState("");
  const [ticket, setTicket] = useState("");
  const [review, setReview] = useState("");
  return (
    <section aria-label="Exclusions">
      <p className="text-sm text-muted">Antivirus exclusions reported by the servers. Anything under an excluded path is not scanned.</p>
      <ul className="mt-3 space-y-2">
        {state.exclusions.length === 0 ? <li className="text-sm text-muted">No exclusions.</li> : null}
        {state.exclusions.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center gap-3 rounded border border-line bg-background px-3 py-2 text-sm">
            <span className="font-mono font-semibold">{item.host}</span>
            <span className="font-mono">{item.path}</span>
            <span className="text-xs text-muted">Owner: {item.owner || "none"} · Reason: {item.reason || "none"} · Ticket: {item.ticket || "none"} · Review: {item.review || "none"}</span>
            <button type="button" className={`${button} ml-auto`} onClick={() => dispatch({ type: "exclusion.remove", id: item.id })}>Remove<span className="sr-only"> exclusion {item.path} on {item.host}</span></button>
          </li>
        ))}
      </ul>
      <div className="mt-3 rounded border border-line bg-background p-3 text-sm">
        <h3 className="font-semibold">Vendor documentation</h3>
        <p className="mt-1 text-xs text-muted">Backup agent on FS01: exclude only <span className="font-mono">{VENDOR_EXCLUSIONS.FS01[0].path}</span>. D: also holds the department shares (D:\Shares). The documentation lists nothing for other servers.</p>
      </div>
      <form
        className="mt-3 grid max-w-2xl gap-3 rounded border border-line bg-background p-3 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          dispatch({ type: "exclusion.add", host, path, owner, reason, ticket, review });
        }}
      >
        <h3 className="text-sm font-semibold sm:col-span-2">Add an exclusion</h3>
        <label className="text-sm">
          <span className="mb-1 block text-xs text-muted">Server</span>
          <select className={field} value={host} onChange={(event) => setHost(event.target.value)}>
            {state.hosts.filter((item) => !item.retired).map((item) => (
              <option key={item.name} value={item.name}>{item.name}</option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs text-muted">Path</span>
          <input className={`${field} font-mono`} value={path} maxLength={200} onChange={(event) => setPath(event.target.value)} />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs text-muted">Owner</span>
          <input className={field} value={owner} maxLength={40} onChange={(event) => setOwner(event.target.value)} />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs text-muted">Ticket</span>
          <input className={field} value={ticket} maxLength={20} onChange={(event) => setTicket(event.target.value)} />
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="mb-1 block text-xs text-muted">Reason</span>
          <input className={field} value={reason} maxLength={120} onChange={(event) => setReason(event.target.value)} />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs text-muted">Review date (YYYY-MM-DD)</span>
          <input className={field} value={review} maxLength={10} onChange={(event) => setReview(event.target.value)} />
        </label>
        <div className="flex items-end">
          <button type="submit" className={primary}>Add exclusion</button>
        </div>
      </form>
    </section>
  );
}

function Response({ state, dispatch }: { state: EdrState; dispatch: Dispatch }) {
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = endRef.current?.parentElement;
    if (box) box.scrollTop = box.scrollHeight;
  }, [state.console]);
  return (
    <section aria-label="Live response">
      <p className="text-sm text-muted">
        {SUSPECT_HOST} (finance application server) shows an unknown process, svc_update.exe, started from C:\ProgramData with a connection to an external address. Dana cannot walk to the data centre. Use live response, and type <span className="font-mono">help</span> to see what it can do.
      </p>
      <div role="log" aria-label="Live response output" className="mt-3 h-64 overflow-y-auto rounded border border-line bg-background p-3 font-mono text-xs">
        {state.console.length === 0 ? <p className="text-muted">Session open on {SUSPECT_HOST}. Every action is logged.</p> : null}
        {state.console.map((line, index) => (
          <p key={index} className={`whitespace-pre-wrap break-words ${line.kind === "error" ? "text-danger" : line.kind === "input" ? "font-semibold" : ""}`}>
            {line.kind === "input" ? `${SUSPECT_HOST}> ${line.text}` : line.text}
          </p>
        ))}
        <div ref={endRef} />
      </div>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          dispatch({ type: "lr.run", input });
          setInput("");
        }}
      >
        <label className="flex-1">
          <span className="sr-only">Live response action for {SUSPECT_HOST}</span>
          <input className={`${field} font-mono`} value={input} autoComplete="off" spellCheck={false} maxLength={200} onChange={(event) => setInput(event.target.value)} />
        </label>
        <button type="submit" className={primary}>Run</button>
      </form>
      <label className="mt-4 block text-sm">
        <span className="mb-1 block text-xs text-muted">Evidence note: who, what you ran, what you collected (with its hash), and the state you left the host in</span>
        <textarea className={`${field} min-h-28`} value={state.evidenceNote} maxLength={2000} onChange={(event) => dispatch({ type: "note.set", value: event.target.value })} />
      </label>
    </section>
  );
}

function Roles({ state, dispatch }: { state: EdrState; dispatch: Dispatch }) {
  return (
    <section aria-label="Roles">
      <p className="text-sm text-muted">Eight analysts currently hold the Responder role, which can isolate hosts and run live response on every server. One stolen account would be a remote shell everywhere. Keep Responder for the people who need it and make everyone else a Viewer.</p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {state.analysts.map((analyst) => (
          <li key={analyst.name} className="flex items-center gap-3 rounded border border-line bg-background px-3 py-2 text-sm">
            <span className="flex-1 font-semibold">{analyst.name}</span>
            <label>
              <span className="sr-only">Role of {analyst.name}</span>
              <select className={`${field} w-auto`} value={analyst.role} onChange={(event) => dispatch({ type: "role.set", name: analyst.name, role: event.target.value as "viewer" | "responder" })}>
                <option value="viewer">Viewer (alerts and queries only)</option>
                <option value="responder">Responder (isolate, live response)</option>
              </select>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Final({ state, dispatch }: { state: EdrState; dispatch: Dispatch }) {
  return (
    <section aria-label="Final check">
      <p className="text-sm text-muted">Three short questions to finish. Your work is checked on the other tabs; this is only the last step.</p>
      <div className="mt-3 space-y-4">
        {CHECKS.map((item) => {
          const chosen = state.checks[item.id];
          return (
            <fieldset key={item.id} className="rounded border border-line bg-background p-3">
              <legend className="px-1 text-sm font-semibold">{item.prompt}</legend>
              {item.options.map((option) => (
                <label key={option.id} className="mt-1 flex items-start gap-2 text-sm">
                  <input type="radio" name={`check-${item.id}`} className="mt-1" checked={chosen === option.id} onChange={() => dispatch({ type: "check.answer", id: item.id, choice: option.id })} />
                  <span>{option.label}</span>
                </label>
              ))}
              {chosen ? (
                <p role="status" className={`mt-2 text-sm ${chosen === item.answer ? "text-success" : "text-danger"}`}>
                  {chosen === item.answer ? `Correct. ${item.explanation}` : "Not quite. Think about it again and pick another answer."}
                </p>
              ) : null}
            </fieldset>
          );
        })}
      </div>
    </section>
  );
}
