"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Check, Circle, RotateCcw } from "lucide-react";
import { lessonHref } from "@/lib/path/data";
import { applyAction, probeResults } from "@/lib/sims/cyber/soc/engine";
import { followStream, filterPackets } from "@/lib/sims/cyber/soc/packets";
import { createBrowserStore } from "@/lib/sims/cyber/soc/persistence";
import { FIELDS, runQuery } from "@/lib/sims/cyber/soc/query";
import { IdsPanel } from "./ids-panel";
import { Mascot } from "@/components/brand/mascot";
import { VERDICTS } from "@/lib/sims/cyber/soc/types";
import type { FindingsForm, SocAction, SocProject, SocState, SocTab, Verdict } from "@/lib/sims/cyber/soc/types";
import { whenProgressReady } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

const store = createBrowserStore();

const TAB_LABELS: Record<SocTab, string> = { siem: "SIEM search", alerts: "Alert queue", packets: "Packet capture", endpoint: "Endpoint", firewall: "Firewall rules", ids: "Sensors and rules", findings: "Findings" };
const MAX_ROWS = 200;

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";
const mono = "overflow-x-auto rounded border border-line bg-background p-2 font-mono text-xs leading-5";

type Dispatch = (action: SocAction) => void;

export function SocWorkbench({ definition, title, eyebrow, backHref }: { definition: SocProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<SocState>(() => definition.initial());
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
    (action: SocAction) => {
      const next = applyAction(definition, stateRef.current, action);
      stateRef.current = next;
      setState(next);
      if (action.type === "reset") store.clear(definition.slug);
      else store.save(definition.slug, next);
    },
    [definition],
  );

  const tabs = definition.tabs;
  function onTabKey(event: React.KeyboardEvent, index: number) {
    const move = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!move) return;
    event.preventDefault();
    const next = tabs[(index + move + tabs.length) % tabs.length];
    dispatch({ type: "tab.open", tab: next });
    document.getElementById(`soc-tab-${next}`)?.focus();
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
          <div role="tablist" aria-label="Analyst tools" className="flex flex-wrap gap-1 border-b border-line px-3 pt-2">
            {tabs.map((tab, index) => (
              <button
                key={tab}
                id={`soc-tab-${tab}`}
                type="button"
                role="tab"
                aria-selected={state.tab === tab}
                aria-controls="soc-panel"
                tabIndex={state.tab === tab ? 0 : -1}
                onClick={() => dispatch({ type: "tab.open", tab })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tab === tab ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {TAB_LABELS[tab]}
              </button>
            ))}
          </div>
          <div id="soc-panel" role="tabpanel" aria-labelledby={`soc-tab-${state.tab}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded ? <RecordTasks project={definition.slug} done={definition.tasks.filter((task) => task.check(state, definition.scenario)).length} total={definition.tasks.length} complete={state.completedAt !== null} /> : null}
            {loaded && state.tab === "siem" ? <Siem definition={definition} state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "alerts" ? <Alerts definition={definition} state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "packets" ? <Packets definition={definition} state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "endpoint" ? <Endpoint definition={definition} state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "firewall" ? <Firewall definition={definition} state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "ids" && definition.scenario.ids ? <IdsPanel definition={definition} state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "findings" ? <Findings definition={definition} state={state} dispatch={dispatch} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Ticket({ definition, state, dispatch }: { definition: SocProject; state: SocState; dispatch: Dispatch }) {
  const results = definition.tasks.map((task) => task.check(state, definition.scenario));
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

function Siem({ definition, state, dispatch }: { definition: SocProject; state: SocState; dispatch: Dispatch }) {
  const [draft, setDraft] = useState(state.lastQuery);
  const result = useMemo(() => (state.lastQuery.trim() ? runQuery(definition.scenario, state.lastQuery) : null), [definition, state.lastQuery]);
  return (
    <div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          dispatch({ type: "search.run", query: draft });
        }}
      >
        <label htmlFor="soc-query" className="text-sm font-medium">
          {definition.siem?.label ?? `Search logs on ${definition.scenario.host}`}
        </label>
        <div className="mt-1 flex gap-2">
          <input id="soc-query" className={`${field} font-mono`} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={definition.siem?.placeholder ?? "source=linux_auth action=failed | stats count by src_ip"} spellCheck={false} autoComplete="off" />
          <button type="submit" className={primary}>
            Search
          </button>
        </div>
      </form>
      <details className="mt-2 text-xs text-muted">
        <summary className="cursor-pointer">Search help</summary>
        <p className="mt-1">
          Terms are combined with AND: <code>field=value</code>, <code>field!=value</code> (wildcards with *), or a bare word that searches the whole line. Then pipe: <code>stats count by field</code>, <code>sort -count</code>, <code>head 5</code>, <code>table time,user,src_ip</code>, <code>dedup field</code>.
        </p>
        <ul className="mt-1 space-y-0.5">
          {(Object.keys(FIELDS) as (keyof typeof FIELDS)[])
            .filter((source) => definition.scenario.events.some((event) => event.source === source))
            .map((source) => (
              <li key={source}>
                <code>source={source}</code>: {FIELDS[source].join(", ")}
              </li>
            ))}
        </ul>
      </details>
      <div className="mt-3" aria-live="polite">
        {result === null ? <p className="text-sm text-muted">Run a search to see events.</p> : null}
        {result && !result.ok ? (
          <p role="alert" className="rounded border border-line bg-surface p-2 text-sm text-danger">
            {result.error}
          </p>
        ) : null}
        {result && result.ok && result.kind === "events" ? (
          <>
            <p className="text-xs text-muted">
              {result.matched} matching events{result.events.length < result.matched ? `, showing ${Math.min(result.events.length, MAX_ROWS)}` : ""}.
            </p>
            <ol className={`${mono} mt-1 max-h-[26rem] overflow-y-auto`} aria-label="Search results">
              {result.events.slice(0, MAX_ROWS).map((event) => (
                <li key={event.id} className="whitespace-pre">
                  {event.raw}
                </li>
              ))}
            </ol>
          </>
        ) : null}
        {result && result.ok && result.kind === "table" ? (
          <div className="overflow-x-auto">
            <p className="text-xs text-muted">{result.matched} matching events.</p>
            <table className="mt-1 w-full max-w-xl border-collapse text-sm">
              <thead>
                <tr>
                  {result.columns.map((column) => (
                    <th key={column} scope="col" className="border-b border-line px-2 py-1 text-left font-medium">
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.rows.slice(0, MAX_ROWS).map((row, index) => (
                  <tr key={index}>
                    {row.map((cell, cellIndex) => (
                      <td key={cellIndex} className="border-b border-line px-2 py-1 font-mono text-xs">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
      {definition.scenario.assets.length ? (
        <section className="mt-4" aria-label="Asset inventory">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Asset inventory</h3>
          <ul className="mt-1 space-y-1 text-sm">
            {definition.scenario.assets.map((asset) => (
              <li key={asset.ip}>
                <span className="font-mono text-xs">{asset.ip}</span> {asset.name}: {asset.note}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function Alerts({ definition, state, dispatch }: { definition: SocProject; state: SocState; dispatch: Dispatch }) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  if (definition.scenario.alerts.length === 0) return <p className="text-sm text-muted">The alert queue is empty.</p>;
  return (
    <ul className="space-y-3">
      {definition.scenario.alerts.map((alert) => {
        const closed = state.verdicts[alert.id];
        return (
          <li key={alert.id} className="rounded border border-line bg-surface p-3">
            <p className="text-sm font-medium">
              {alert.id} · {alert.title} <span className="text-xs text-muted">({alert.severity}, {alert.time})</span>
            </p>
            <ul className="mt-1 list-disc pl-5 text-sm">
              {alert.detail.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            {closed ? (
              <p className="mt-2 text-sm">
                Closed: {VERDICTS.find((item) => item.id === closed.verdict)?.label}. {closed.note}{" "}
                <button type="button" className={button} onClick={() => dispatch({ type: "alert.reopen", id: alert.id })}>
                  Reopen
                </button>
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap items-end gap-2">
                <label className="text-xs">
                  Note
                  <input className={`${field} mt-0.5 w-64`} value={notes[alert.id] ?? ""} onChange={(event) => setNotes({ ...notes, [alert.id]: event.target.value })} />
                </label>
                {VERDICTS.map((verdict) => (
                  <button key={verdict.id} type="button" className={button} onClick={() => dispatch({ type: "alert.close", id: alert.id, verdict: verdict.id as Verdict, note: notes[alert.id] ?? "" })}>
                    {verdict.label}
                  </button>
                ))}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Packets({ definition, state, dispatch }: { definition: SocProject; state: SocState; dispatch: Dispatch }) {
  const [draft, setDraft] = useState(state.pcapFilter);
  const filtered = filterPackets(definition.scenario.packets, state.pcapFilter);
  const streams = [...new Set(definition.scenario.packets.map((packet) => packet.stream))];
  const followed = state.followed === null ? null : followStream(definition.scenario.packets, state.followed);
  if (definition.scenario.packets.length === 0) return <p className="text-sm text-muted">There is no capture for this ticket.</p>;
  return (
    <div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          dispatch({ type: "pcap.filter", value: draft });
        }}
        className="flex gap-2"
      >
        <label htmlFor="soc-filter" className="sr-only">
          Display filter
        </label>
        <input id="soc-filter" className={`${field} font-mono`} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder='ip.addr == 10.20.30.15 && tcp.port == 80' spellCheck={false} autoComplete="off" />
        <button type="submit" className={primary}>
          Apply
        </button>
      </form>
      {!filtered.ok ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {filtered.error}
        </p>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <caption className="sr-only">Captured packets</caption>
            <thead>
              <tr>
                {["No.", "Time", "Source", "Destination", "Protocol", "Info"].map((heading) => (
                  <th key={heading} scope="col" className="border-b border-line px-2 py-1 text-left font-medium">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="font-mono">
              {filtered.packets.map((packet) => (
                <tr key={packet.no}>
                  <td className="px-2 py-0.5">{packet.no}</td>
                  <td className="px-2 py-0.5">{packet.time}</td>
                  <td className="px-2 py-0.5">{packet.src}:{packet.sport}</td>
                  <td className="px-2 py-0.5">{packet.dst}:{packet.dport}</td>
                  <td className="px-2 py-0.5">{packet.app === "none" ? packet.proto : packet.app.toUpperCase()}</td>
                  <td className="px-2 py-0.5">{packet.info}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-sm">Follow stream:</span>
        {streams.map((stream) => (
          <button key={stream} type="button" className={button} aria-pressed={state.followed === stream} onClick={() => dispatch({ type: "pcap.follow", stream: state.followed === stream ? null : stream })}>
            Stream {stream}
          </button>
        ))}
      </div>
      {followed ? (
        <pre className={`${mono} mt-2`} aria-label={`Stream ${state.followed} contents`}>
          {followed.lines.map((line, index) => `${line.fromClient ? "→ " : "← "}${line.text}${index < followed.lines.length - 1 ? "\n" : ""}`).join("")}
        </pre>
      ) : null}
    </div>
  );
}

function Endpoint({ definition, state, dispatch }: { definition: SocProject; state: SocState; dispatch: Dispatch }) {
  const { processes, connections } = definition.scenario;
  const depth = (pid: number): number => {
    const proc = processes.find((item) => item.pid === pid);
    return proc && proc.ppid ? 1 + depth(proc.ppid) : 0;
  };
  const ordered: typeof processes = [];
  const visit = (ppid: number) => {
    for (const proc of processes.filter((item) => item.ppid === ppid)) {
      ordered.push(proc);
      visit(proc.pid);
    }
  };
  visit(0);
  const selected = processes.find((proc) => proc.pid === state.selectedProc) ?? null;
  return (
    <div>
      <h2 className="text-sm font-semibold">Process tree on {definition.scenario.host}</h2>
      <ul className={`${mono} mt-1`} aria-label="Process tree">
        {ordered.map((proc) => (
          <li key={proc.pid} style={{ paddingLeft: `${depth(proc.pid) * 1.25}rem` }}>
            <button type="button" aria-pressed={state.selectedProc === proc.pid} onClick={() => dispatch({ type: "proc.select", pid: state.selectedProc === proc.pid ? null : proc.pid })} className="w-full whitespace-pre text-left outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent aria-pressed:bg-hover">
              {proc.pid} {proc.user} {proc.cmd}
            </button>
          </li>
        ))}
      </ul>
      {selected ? (
        <p className="mt-2 text-sm" role="status">
          PID {selected.pid}: parent {selected.ppid}, user {selected.user}, started {selected.started}. Connections: {connections.filter((conn) => conn.pid === selected.pid).map((conn) => `${conn.local} → ${conn.remote} ${conn.state}`).join("; ") || "none"}.
        </p>
      ) : null}
      <h2 className="mt-4 text-sm font-semibold">Network connections</h2>
      <div className="mt-1 overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr>
              {["Proto", "Local", "Remote", "State", "PID"].map((heading) => (
                <th key={heading} scope="col" className="border-b border-line px-2 py-1 text-left font-medium">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="font-mono">
            {connections.map((conn) => (
              <tr key={`${conn.local}-${conn.remote}`}>
                <td className="px-2 py-0.5">{conn.proto}</td>
                <td className="px-2 py-0.5">{conn.local}</td>
                <td className="px-2 py-0.5">{conn.remote}</td>
                <td className="px-2 py-0.5">{conn.state}</td>
                <td className="px-2 py-0.5">{conn.pid}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Firewall({ definition, state, dispatch }: { definition: SocProject; state: SocState; dispatch: Dispatch }) {
  const [draft, setDraft] = useState({ action: "deny", proto: "tcp", src: "", dst: definition.scenario.hostIp, port: "22", comment: "", position: "1" });
  const results = probeResults(definition, state);
  const set = (key: keyof typeof draft, value: string) => setDraft({ ...draft, [key]: value });
  return (
    <div>
      <p className="text-sm">Rules are read from the top; the first match wins, and a packet that matches nothing is dropped.</p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <caption className="sr-only">Firewall rules</caption>
          <thead>
            <tr>
              {["#", "Action", "Proto", "Source", "Destination", "Port", "Comment", "Edit"].map((heading) => (
                <th key={heading} scope="col" className="border-b border-line px-2 py-1 text-left font-medium">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="font-mono">
            {state.rules.map((rule, index) => (
              <tr key={rule.id}>
                <td className="px-2 py-1">{index + 1}</td>
                <td className="px-2 py-1">{rule.action}</td>
                <td className="px-2 py-1">{rule.proto}</td>
                <td className="px-2 py-1">{rule.src}</td>
                <td className="px-2 py-1">{rule.dst}</td>
                <td className="px-2 py-1">{rule.port}</td>
                <td className="px-2 py-1 font-sans">{rule.comment}</td>
                <td className="whitespace-nowrap px-2 py-1 font-sans">
                  <button type="button" className={`${button} px-2 py-0.5 text-xs`} aria-label={`Move rule ${index + 1} up`} onClick={() => dispatch({ type: "rule.move", id: rule.id, direction: "up" })} disabled={index === 0}>
                    Up
                  </button>{" "}
                  <button type="button" className={`${button} px-2 py-0.5 text-xs`} aria-label={`Move rule ${index + 1} down`} onClick={() => dispatch({ type: "rule.move", id: rule.id, direction: "down" })} disabled={index === state.rules.length - 1}>
                    Down
                  </button>{" "}
                  <button type="button" className={`${button} px-2 py-0.5 text-xs`} aria-label={`Delete rule ${index + 1}`} onClick={() => dispatch({ type: "rule.delete", id: rule.id })}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            <tr>
              <td className="px-2 py-1 text-muted">end</td>
              <td className="px-2 py-1">deny</td>
              <td colSpan={6} className="px-2 py-1 font-sans text-muted">
                Implicit rule: anything not matched above is dropped.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <form
        className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4"
        onSubmit={(event) => {
          event.preventDefault();
          dispatch({ type: "rule.add", rule: { action: draft.action as "allow" | "deny", proto: draft.proto as "tcp" | "udp" | "any", src: draft.src.trim(), dst: draft.dst.trim(), port: draft.port.trim(), comment: draft.comment, position: Number(draft.position) - 1 } });
        }}
      >
        <label className="text-xs">
          Action
          <select className={`${field} mt-0.5`} value={draft.action} onChange={(event) => set("action", event.target.value)}>
            <option value="deny">deny</option>
            <option value="allow">allow</option>
          </select>
        </label>
        <label className="text-xs">
          Protocol
          <select className={`${field} mt-0.5`} value={draft.proto} onChange={(event) => set("proto", event.target.value)}>
            <option value="tcp">tcp</option>
            <option value="udp">udp</option>
            <option value="any">any</option>
          </select>
        </label>
        <label className="text-xs">
          Source (address, CIDR or any)
          <input className={`${field} mt-0.5 font-mono`} value={draft.src} onChange={(event) => set("src", event.target.value)} required />
        </label>
        <label className="text-xs">
          Destination
          <input className={`${field} mt-0.5 font-mono`} value={draft.dst} onChange={(event) => set("dst", event.target.value)} required />
        </label>
        <label className="text-xs">
          Port (number, range or any)
          <input className={`${field} mt-0.5 font-mono`} value={draft.port} onChange={(event) => set("port", event.target.value)} required />
        </label>
        <label className="text-xs">
          Insert at position
          <input type="number" min={1} max={state.rules.length + 1} className={`${field} mt-0.5`} value={draft.position} onChange={(event) => set("position", event.target.value)} />
        </label>
        <label className="col-span-2 text-xs">
          Comment
          <input className={`${field} mt-0.5`} value={draft.comment} onChange={(event) => set("comment", event.target.value)} maxLength={80} />
        </label>
        <div className="col-span-2 sm:col-span-4">
          <button type="submit" className={primary}>
            Add rule
          </button>
        </div>
      </form>
      <p className="mt-1 text-sm" role="status">
        {state.ruleMessage}
      </p>
      <h3 className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted">Test the rules</h3>
      <ul className="mt-1 space-y-1 text-sm">
        {results.map(({ probe, action, rule }) => (
          <li key={probe.id}>
            {probe.label} ({probe.src} → {probe.dst}:{probe.port}): <strong>{action === "allow" ? "allowed" : "dropped"}</strong> {rule ? `by rule ${rule}` : "by the implicit rule"}
          </li>
        ))}
      </ul>
    </div>
  );
}

const SSH_FORM: FindingsForm = {
  intro: "Record what the logs show. Read the values from your searches.",
  ip: "Source address that logged in successfully after repeated failures",
  account: "Account it logged in as",
  failures: "Failed attempts from that address before the success",
  controlLegend: "Which control do you recommend?",
};

function Findings({ definition, state, dispatch }: { definition: SocProject; state: SocState; dispatch: Dispatch }) {
  const set = (key: keyof SocState["findings"], value: string) => dispatch({ type: "finding.set", field: key, value });
  const form = definition.findingsForm ?? SSH_FORM;
  return (
    <div className="max-w-xl space-y-3">
      <p className="text-sm">{form.intro}</p>
      {form.zero ? (
        <label className="block text-sm">
          {form.zero}
          <input className={`${field} mt-1 font-mono`} value={state.findings.zero ?? ""} onChange={(event) => set("zero", event.target.value)} spellCheck={false} />
        </label>
      ) : null}
      {form.ip ? (
        <label className="block text-sm">
          {form.ip}
          <input className={`${field} mt-1 font-mono`} value={state.findings.ip} onChange={(event) => set("ip", event.target.value)} spellCheck={false} />
        </label>
      ) : null}
      {form.account ? (
        <label className="block text-sm">
          {form.account}
          <input className={`${field} mt-1 font-mono`} value={state.findings.account} onChange={(event) => set("account", event.target.value)} spellCheck={false} />
        </label>
      ) : null}
      {form.failures ? (
        <label className="block text-sm">
          {form.failures}
          <input inputMode="numeric" className={`${field} mt-1 w-32 font-mono`} value={state.findings.failures} onChange={(event) => set("failures", event.target.value)} />
        </label>
      ) : null}
      {(form.choices ?? []).map((choice) => (
        <label key={choice.id} className="block text-sm">
          {choice.label}
          <select className={`${field} mt-1`} value={state.choices?.[choice.id] ?? ""} onChange={(event) => dispatch({ type: "choice.set", id: choice.id, value: event.target.value })}>
            <option value="">Choose…</option>
            {choice.options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      ))}
      <fieldset>
        <legend className="text-sm">{form.controlLegend}</legend>
        {definition.controls.map((control) => (
          <label key={control.id} className="mt-1 flex items-start gap-2 text-sm">
            <input type="radio" name="control" className="mt-1" checked={state.findings.control === control.id} onChange={() => set("control", control.id)} />
            {control.label}
          </label>
        ))}
      </fieldset>
      <label className="block text-sm">
        Notes for the ticket (optional)
        <textarea className={`${field} mt-1 h-24`} value={state.note} onChange={(event) => dispatch({ type: "note.set", value: event.target.value })} />
      </label>
      <p className="text-xs text-muted">Searches run so far: {state.searches.length}.</p>
    </div>
  );
}
