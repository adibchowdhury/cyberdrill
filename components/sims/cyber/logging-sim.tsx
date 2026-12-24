"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Circle, RotateCcw } from "lucide-react";
import { lessonHref } from "@/lib/path/data";
import { applyAction } from "@/lib/sims/cyber/logging/engine";
import { createBrowserStore } from "@/lib/sims/cyber/logging/persistence";
import { AUDIT_CHOICES, AUDIT_SUBCATEGORIES, CATEGORIES, COLLECTOR, COLLECTOR_ADDRESS, COLLECTOR_ADMIN_CHOICES, COMPANY, EXCLUSION_CHOICES, JOURNAL_CHOICES, LINUX_HOST, LINUX_RULES, LOG_SIZE_CHOICES, PERSISTENCE_CHOICES, SYSLOG_CHOICES, SYSMON_CHOICES, SYSMON_EVENTS, WINDOWS_FORWARD_CHOICES, WINDOWS_HOST } from "@/lib/sims/cyber/logging/scenario";
import { rulesAfterReboot, sampleEvents, sysmonConfig } from "@/lib/sims/cyber/logging/engine";
import type { LoggingAction, LoggingProject, LoggingState, LoggingTool } from "@/lib/sims/cyber/logging/types";
import { whenProgressReady } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

const store = createBrowserStore();

const TOOLS: { id: LoggingTool; label: string }[] = [
  { id: "events", label: "What to log" },
  { id: "windows", label: "Windows audit policy" },
  { id: "sysmon", label: "Sysmon" },
  { id: "linux", label: "auditd and journald" },
  { id: "forward", label: "Forwarding" },
  { id: "report", label: "Summary" },
];

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";

type Dispatch = (action: LoggingAction) => void;

export function LoggingWorkbench({ definition, title, eyebrow, backHref }: { definition: LoggingProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<LoggingState>(() => definition.initial());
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
    (action: LoggingAction) => {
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
    document.getElementById(`logging-tab-${next}`)?.focus();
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
          <div role="tablist" aria-label="Logging tools" className="flex flex-wrap gap-1 border-b border-line px-3 pt-2">
            {TOOLS.map((tool, index) => (
              <button
                key={tool.id}
                id={`logging-tab-${tool.id}`}
                type="button"
                role="tab"
                aria-selected={state.tool === tool.id}
                aria-controls="logging-panel"
                tabIndex={state.tool === tool.id ? 0 : -1}
                onClick={() => dispatch({ type: "tool.open", tool: tool.id })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tool === tool.id ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {tool.label}
              </button>
            ))}
          </div>
          <div id="logging-panel" role="tabpanel" aria-labelledby={`logging-tab-${state.tool}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded ? <RecordTasks project={definition.slug} done={definition.tasks.filter((task) => task.check(state)).length} total={definition.tasks.length} complete={state.completedAt !== null} /> : null}
            {loaded && state.tool === "events" ? <Events state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "windows" ? <Windows state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "sysmon" ? <Sysmon state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "linux" ? <Linux state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "forward" ? <Forward state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "report" ? <Report state={state} dispatch={dispatch} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Ticket({ definition, state, dispatch }: { definition: LoggingProject; state: LoggingState; dispatch: Dispatch }) {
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


function Explain({ children }: { children: React.ReactNode }) {
  return <p className="mt-1 text-xs text-muted">{children}</p>;
}

function Events({ state, dispatch }: { state: LoggingState; dispatch: Dispatch }) {
  return (
    <section aria-label="What to log" className="space-y-4">
      <p className="text-sm text-muted">
        {COMPANY} had no process or logon logs in the last incident. Tick the categories an investigator needs from every server, and no more: too much logging costs storage and buries the useful events.
      </p>
      <fieldset>
        <legend className="text-sm font-semibold">Events to capture</legend>
        <ul className="mt-2 space-y-2">
          {CATEGORIES.map((item) => (
            <li key={item.id} className="rounded border border-line bg-background p-3">
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={state.categories.includes(item.id)} onChange={(event) => dispatch({ type: "category.set", category: item.id, value: event.target.checked })} />
                <span>
                  {item.label}
                  <span className="block text-xs text-muted">{item.detail}</span>
                </span>
              </label>
              {state.categories.includes(item.id) ? <Explain>{item.needed ? "Keep: " : "Reconsider: "}{item.why}</Explain> : null}
            </li>
          ))}
        </ul>
      </fieldset>
      <div className="rounded border border-line bg-background p-3">
        <h3 className="text-sm font-semibold">Time source</h3>
        <p className="mt-1 text-sm text-muted">
          Both hosts show their clock source with <span className="font-mono">w32tm /query /status</span> and <span className="font-mono">timedatectl status</span>. Events from different machines can only be put in order if the clocks are right.
        </p>
        <label className="mt-2 flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={state.ntp} onChange={(event) => dispatch({ type: "ntp.set", value: event.target.checked })} />
          <span>{WINDOWS_HOST} and {LINUX_HOST} both sync their clocks from a trusted NTP source</span>
        </label>
      </div>
    </section>
  );
}

function Windows({ state, dispatch }: { state: LoggingState; dispatch: Dispatch }) {
  return (
    <section aria-label="Windows audit policy" className="space-y-4">
      <p className="text-sm text-muted">
        {WINDOWS_HOST} is the Windows file server. The table is what <span className="font-mono">auditpol /get /category:*</span> shows; each change is what <span className="font-mono">auditpol /set /subcategory:&quot;...&quot;</span> would make.
      </p>
      <div className="overflow-x-auto">
        <table className="min-w-full border-collapse text-sm">
          <caption className="sr-only">Advanced audit policy subcategories on the file server</caption>
          <thead>
            <tr className="text-left text-xs text-muted">
              <th scope="col" className="py-1 pr-4 font-normal">Subcategory</th>
              <th scope="col" className="pr-4 font-normal">Setting</th>
              <th scope="col" className="font-normal">Events and note</th>
            </tr>
          </thead>
          <tbody>
            {AUDIT_SUBCATEGORIES.map((item) => (
              <tr key={item.id} className="border-t border-line align-top">
                <th scope="row" className="py-2 pr-4 text-left font-normal">{item.name}</th>
                <td className="py-2 pr-4">
                  <label>
                    <span className="sr-only">Audit setting for {item.name}</span>
                    <select className={field} value={state.audit[item.id] ?? item.current} onChange={(event) => dispatch({ type: "audit.set", subcategory: item.id, value: event.target.value as never })}>
                      {AUDIT_CHOICES.map((choice) => (
                        <option key={choice.value} value={choice.value}>{choice.label}</option>
                      ))}
                    </select>
                  </label>
                </td>
                <td className="py-2 text-muted">
                  <span className="font-mono text-xs">{item.events}</span>
                  <span className="block">{item.note}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="rounded border border-line bg-background p-3">
        <h3 className="text-sm font-semibold">Command line in event 4688</h3>
        <p className="mt-1 text-sm text-muted">Without this setting, event 4688 records the program but not its arguments.</p>
        <label className="mt-2 flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={state.cmdLine} onChange={(event) => dispatch({ type: "cmdline.set", value: event.target.checked })} />
          <span>Include command line in process creation events (<span className="font-mono">ProcessCreationIncludeCmdLine_Enabled = 1</span>)</span>
        </label>
      </div>
      <div className="rounded border border-line bg-background p-3">
        <h3 className="text-sm font-semibold">Security log size</h3>
        <p className="mt-1 text-sm text-muted">When the log is full, old events are overwritten. <span className="font-mono">wevtutil sl Security /ms:&lt;bytes&gt;</span> sets the maximum.</p>
        <label className="mt-2 block max-w-xs text-sm">
          <span className="mb-1 block text-xs text-muted">Maximum size</span>
          <select className={field} value={state.securityLogBytes} onChange={(event) => dispatch({ type: "logsize.set", bytes: Number(event.target.value) })}>
            {LOG_SIZE_CHOICES.map((choice) => (
              <option key={choice.value} value={choice.value}>{choice.label}</option>
            ))}
          </select>
        </label>
      </div>
    </section>
  );
}

function Sysmon({ state, dispatch }: { state: LoggingState; dispatch: Dispatch }) {
  return (
    <section aria-label="Sysmon" className="space-y-4">
      <p className="text-sm text-muted">
        Sysmon is not installed on {WINDOWS_HOST} yet. Choose what its configuration records, then install it. Sysmon writes to <span className="font-mono">Microsoft-Windows-Sysmon/Operational</span>.
      </p>
      <div className="overflow-x-auto">
        <table className="min-w-full border-collapse text-sm">
          <caption className="sr-only">Sysmon event types</caption>
          <thead>
            <tr className="text-left text-xs text-muted">
              <th scope="col" className="py-1 pr-4 font-normal">Event</th>
              <th scope="col" className="pr-4 font-normal">In the configuration</th>
              <th scope="col" className="font-normal">About</th>
            </tr>
          </thead>
          <tbody>
            {SYSMON_EVENTS.map((item) => (
              <tr key={item.id} className="border-t border-line align-top">
                <th scope="row" className="py-2 pr-4 text-left font-normal">
                  {item.number}: {item.name}
                </th>
                <td className="py-2 pr-4">
                  <label>
                    <span className="sr-only">Setting for Sysmon event {item.number}</span>
                    <select className={field} value={state.sysmon[item.id] ?? "off"} onChange={(event) => dispatch({ type: "sysmon.event", event: item.id, value: event.target.value as never })}>
                      {SYSMON_CHOICES.map((choice) => (
                        <option key={choice.value} value={choice.value}>{choice.label}</option>
                      ))}
                    </select>
                  </label>
                </td>
                <td className="py-2 text-muted">
                  {item.note}
                  {state.sysmon[item.id] && state.sysmon[item.id] !== "off" ? <span className="block">{item.why}</span> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <fieldset className="rounded border border-line bg-background p-3">
        <legend className="px-1 text-sm font-semibold">Exclusions</legend>
        <p className="text-xs text-muted">The vendor update agent produces a lot of events. You may choose one way to cut the noise.</p>
        <div className="mt-2 space-y-2">
          {EXCLUSION_CHOICES.map((choice) => (
            <label key={choice.value} className="flex items-start gap-2 text-sm">
              <input type="radio" name="sysmon-exclusion" className="mt-1" checked={state.sysmonExclusion === choice.value} onChange={() => dispatch({ type: "sysmon.exclusion", value: choice.value })} />
              <span>
                {choice.label}
                {choice.detail ? <span className="block text-xs text-muted">{choice.detail}</span> : null}
                {state.sysmonExclusion === choice.value ? <span className="block text-xs text-muted">{choice.why}</span> : null}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="rounded border border-line bg-background p-3">
        <h3 className="text-sm font-semibold">Configuration file</h3>
        <pre className="mt-2 overflow-x-auto rounded bg-raised p-2 font-mono text-xs">{sysmonConfig(state)}</pre>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" className={primary} disabled={state.sysmonInstalled} onClick={() => dispatch({ type: "sysmon.install" })}>
            {state.sysmonInstalled ? "Installed" : "Install with this configuration"}
          </button>
          <span className="font-mono text-xs text-muted">sysmon64.exe -accepteula -i sysmonconfig.xml</span>
        </div>
        <p className="mt-2 text-xs text-muted" role="status">
          {state.sysmonInstalled ? "Sysmon is running. Changes you make above are applied with sysmon64.exe -c sysmonconfig.xml." : "Not installed."}
        </p>
      </div>
    </section>
  );
}

function Linux({ state, dispatch }: { state: LoggingState; dispatch: Dispatch }) {
  const surviving = rulesAfterReboot(state);
  const active = LINUX_RULES.filter((rule) => state.rules[rule.id] === "on");
  return (
    <section aria-label="auditd and journald" className="space-y-4">
      <p className="text-sm text-muted">
        {LINUX_HOST} is a quiet Linux application server with no audit rules and a memory-only journal. Choose the rules to add, how to keep them, and where journald stores its logs.
      </p>
      <fieldset className="rounded border border-line bg-background p-3">
        <legend className="px-1 text-sm font-semibold">auditd rules</legend>
        <ul className="space-y-2">
          {LINUX_RULES.map((rule) => (
            <li key={rule.id}>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={state.rules[rule.id] === "on"} onChange={(event) => dispatch({ type: "rule.set", rule: rule.id, value: event.target.checked ? "on" : "off" })} />
                <span>
                  <span className="font-mono text-xs">{rule.text}</span>
                  <span className="block text-xs text-muted">{rule.why}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <fieldset className="rounded border border-line bg-background p-3">
        <legend className="px-1 text-sm font-semibold">How the rules are kept</legend>
        <div className="space-y-2">
          {PERSISTENCE_CHOICES.map((choice) => (
            <label key={choice.value} className="flex items-start gap-2 text-sm">
              <input type="radio" name="audit-persistence" className="mt-1" checked={state.linuxPersistence === choice.value} onChange={() => dispatch({ type: "linux.persistence", value: choice.value })} />
              <span>
                {choice.label}
                <span className="block text-xs text-muted">{choice.detail}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="rounded border border-line bg-background p-3">
        <legend className="px-1 text-sm font-semibold">journald storage</legend>
        <div className="space-y-2">
          {JOURNAL_CHOICES.map((choice) => (
            <label key={choice.value} className="flex items-start gap-2 text-sm">
              <input type="radio" name="journal-storage" className="mt-1" checked={state.journal === choice.value} onChange={() => dispatch({ type: "journal.set", value: choice.value })} />
              <span>
                {choice.label}
                <span className="block text-xs text-muted">{choice.detail}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="rounded border border-line bg-background p-3" role="status">
        <h3 className="text-sm font-semibold">After the next reboot of {LINUX_HOST}</h3>
        <p className="mt-1 text-sm text-muted">
          <span className="font-mono">auditctl -l</span> would list {surviving.length} of your {active.length} rules{state.linuxPersistence === "" ? " (choose how the rules are kept)" : ""}. The journal would {state.journal === "persistent" ? "still hold earlier entries" : "be empty"}.
        </p>
      </div>
    </section>
  );
}

function Forward({ state, dispatch }: { state: LoggingState; dispatch: Dispatch }) {
  const results = {
    arrived: "Arrived at the collector.",
    lost: "Did not arrive at the collector.",
    "no-event": "Nothing was sent: the server recorded no logon event, because Logon success auditing is off.",
  } as const;
  return (
    <section aria-label="Forwarding" className="space-y-4">
      <p className="text-sm text-muted">
        The central collector is {COLLECTOR} ({COLLECTOR_ADDRESS}). Logs kept only on a server can be cleared by whoever controls it, so both hosts send copies to the collector.
      </p>
      <fieldset className="rounded border border-line bg-background p-3">
        <legend className="px-1 text-sm font-semibold">{WINDOWS_HOST}: how Windows events are forwarded</legend>
        <div className="space-y-2">
          {WINDOWS_FORWARD_CHOICES.map((choice) => (
            <label key={choice.value} className="flex items-start gap-2 text-sm">
              <input type="radio" name="windows-forward" className="mt-1" checked={state.windowsForward === choice.value} onChange={() => dispatch({ type: "forward.windows", value: choice.value })} />
              <span>
                {choice.label}
                <span className="block text-xs text-muted">{choice.detail}</span>
              </span>
            </label>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" className={button} onClick={() => dispatch({ type: "test.send", host: "windows" })}>Send a test logon event</button>
          <span role="status" className="text-xs text-muted">{state.tests.windows ? results[state.tests.windows] : "No test sent."}</span>
        </div>
      </fieldset>
      <fieldset className="rounded border border-line bg-background p-3">
        <legend className="px-1 text-sm font-semibold">{LINUX_HOST}: how syslog messages are sent</legend>
        <p className="text-xs text-muted">The rsyslog action in <span className="font-mono">/etc/rsyslog.d/90-forward.conf</span> sends to {COLLECTOR}. In this lab, the link drops some UDP datagrams during the test.</p>
        <div className="mt-2 space-y-2">
          {SYSLOG_CHOICES.map((choice) => (
            <label key={choice.value} className="flex items-start gap-2 text-sm">
              <input type="radio" name="syslog-protocol" className="mt-1" checked={state.syslog === choice.value} onChange={() => dispatch({ type: "forward.syslog", value: choice.value })} />
              <span>
                {choice.label}
                <span className="block font-mono text-xs text-muted">{choice.detail}</span>
              </span>
            </label>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" className={button} onClick={() => dispatch({ type: "test.send", host: "linux" })}>Send a test message (logger)</button>
          <span role="status" className="text-xs text-muted">{state.tests.linux ? results[state.tests.linux] : "No test sent."}</span>
        </div>
      </fieldset>
      <fieldset className="rounded border border-line bg-background p-3">
        <legend className="px-1 text-sm font-semibold">Who runs the collector</legend>
        <div className="space-y-2">
          {COLLECTOR_ADMIN_CHOICES.map((choice) => (
            <label key={choice.value} className="flex items-start gap-2 text-sm">
              <input type="radio" name="collector-admin" className="mt-1" checked={state.collectorAdmin === choice.value} onChange={() => dispatch({ type: "collector.admin", value: choice.value })} />
              <span>
                {choice.label}
                <span className="block text-xs text-muted">{choice.detail}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="rounded border border-line bg-background p-3">
        <h3 className="text-sm font-semibold">Alert on silence</h3>
        <label className="mt-2 flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={state.silenceAlert} onChange={(event) => dispatch({ type: "alert.silence", value: event.target.checked })} />
          <span>Raise an alert when a host stops sending logs, when the Security log is cleared (1102) or when the Sysmon service stops</span>
        </label>
      </div>
    </section>
  );
}

function Report({ state, dispatch }: { state: LoggingState; dispatch: Dispatch }) {
  const samples = sampleEvents(state);
  return (
    <section aria-label="Logging summary" className="space-y-4">
      <div className="rounded border border-line bg-background p-3">
        <h3 className="text-sm font-semibold">Example events your configuration would record</h3>
        {samples.length === 0 ? (
          <p className="mt-1 text-sm text-muted">Nothing yet. Turn on logging in the other tabs and example events appear here.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {samples.map((item) => (
              <li key={item.text} className="text-xs">
                <span className="block text-muted">{item.source}</span>
                <span className="font-mono">{item.text}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <label className="block text-sm">
        <span className="mb-1 block text-sm font-semibold">Logging configuration summary</span>
        <span className="mb-1 block text-xs text-muted">
          For Ben: what each host now logs and where it goes. Name the Windows event IDs you enabled, Sysmon, auditd and the forwarding method, and quote at least one example event.
        </span>
        <textarea className={`${field} h-48`} value={state.note} onChange={(event) => dispatch({ type: "note.set", value: event.target.value })} />
      </label>
    </section>
  );
}
