"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Check, Circle, Flag, RotateCcw } from "lucide-react";
import { lessonHref } from "@/lib/path/data";
import { applyAction } from "@/lib/sims/cyber/engine";
import { createBrowserStore } from "@/lib/sims/cyber/persistence";
import { findAccessProject, findAttackMapProject, findBriefingProject, findOfficeProject, findByodProject, findCyberProject, findDownloadProject, findDriftProject, findEdrProject, findFirewallProject, findHardenProject, findImageProject, findLabProject, findLogReviewProject, findLinuxHardenProject, findLoggingProject, findPhishProject, findPhysicalProject, findProgrammeProject, findProtocolsProject, findSegmentProject, findSocProject, findWifiProject } from "@/lib/sims/cyber/projects";
import { ProgrammeWorkbench } from "./programme-sim";
import { DriftWorkbench } from "./drift-sim";
import { SegmentWorkbench } from "./segment-sim";
import { ByodWorkbench } from "./byod-sim";
import { WifiWorkbench } from "./wifi-sim";
import { LogReviewWorkbench } from "./logreview-sim";
import { ProtocolsWorkbench } from "./protocols-sim";
import { SocWorkbench } from "./soc-sim";
import { LabWorkbench } from "./lab-sim";
import { EdrWorkbench } from "./edr-sim";
import { PhysicalWorkbench } from "./physical-sim";
import { AccessWorkbench } from "./access-sim";
import { BriefingWorkbench } from "./briefing-sim";
import { OfficeWorkbench } from "./office-sim";
import { AttackMapWorkbench } from "./attack-map-sim";
import { ImageWorkbench } from "./image-sim";
import { LoggingWorkbench } from "./logging-sim";
import { DownloadWorkbench } from "./download-sim";
import { HardenWorkbench } from "./harden-sim";
import { LinuxHardenWorkbench } from "./linuxharden-sim";
import { FirewallWorkbench } from "./firewall-review-sim";
import { PhishWorkbench } from "./phish-sim";
import type { CyberAction, CyberProject, CyberState, ToolId } from "@/lib/sims/cyber/types";
import type { SimulatorProps } from "@/lib/sims/registry";
import { whenProgressReady } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

const store = createBrowserStore();
const MAX_ROWS = 150;

const TOOLS: { id: ToolId; label: string }[] = [
  { id: "firewall", label: "Firewall log" },
  { id: "dns", label: "DNS log" },
  { id: "liveresponse", label: "Live response" },
  { id: "lookup", label: "Lookup" },
  { id: "note", label: "Findings and note" },
];

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";

export function CyberSimulator({ path, phase, module, project, title, eyebrow, backHref, next }: SimulatorProps) {
  const phish = findPhishProject(path, phase, module, project);
  if (phish) return <PhishWorkbench definition={phish} title={title} eyebrow={eyebrow} backHref={backHref} />;
  const download = findDownloadProject(path, phase, module, project);
  if (download) return <DownloadWorkbench definition={download} title={title} eyebrow={eyebrow} backHref={backHref} />;
  const access = findAccessProject(path, phase, module, project);
  if (access) return <AccessWorkbench definition={access} title={title} eyebrow={eyebrow} backHref={backHref} />;
  const office = findOfficeProject(path, phase, module, project);
  if (office) return <OfficeWorkbench definition={office} title={title} eyebrow={eyebrow} backHref={backHref} next={next} />;
  const briefing = findBriefingProject(path, phase, module, project);
  if (briefing) return <BriefingWorkbench definition={briefing} title={title} eyebrow={eyebrow} backHref={backHref} />;
  const attackMap = findAttackMapProject(path, phase, module, project);
  if (attackMap) return <AttackMapWorkbench definition={attackMap} title={title} eyebrow={eyebrow} backHref={backHref} />;
  const image = findImageProject(path, phase, module, project);
  if (image) return <ImageWorkbench definition={image} title={title} eyebrow={eyebrow} backHref={backHref} />;
  const harden = findHardenProject(path, phase, module, project);
  if (harden) return <HardenWorkbench definition={harden} title={title} eyebrow={eyebrow} backHref={backHref} />;
  const linuxHarden = findLinuxHardenProject(path, phase, module, project);
  if (linuxHarden) return <LinuxHardenWorkbench definition={linuxHarden} title={title} eyebrow={eyebrow} backHref={backHref} />;
  const firewall = findFirewallProject(path, phase, module, project);
  if (firewall) return <FirewallWorkbench definition={firewall} title={title} eyebrow={eyebrow} backHref={backHref} />;
  const logging = findLoggingProject(path, phase, module, project);
  if (logging) return <LoggingWorkbench definition={logging} title={title} eyebrow={eyebrow} backHref={backHref} />;
  const soc = findSocProject(path, phase, module, project);
  if (soc) return <SocWorkbench definition={soc} title={title} eyebrow={eyebrow} backHref={backHref} />;
  const physical = findPhysicalProject(path, phase, module, project);
  if (physical) return <PhysicalWorkbench definition={physical} title={title} eyebrow={eyebrow} backHref={backHref} />;
  const lab = findLabProject(path, phase, module, project);
  if (lab) return <LabWorkbench definition={lab} title={title} eyebrow={eyebrow} backHref={backHref} />;
  const drift = findDriftProject(path, phase, module, project);
  if (drift) return <DriftWorkbench definition={drift} title={title} eyebrow={eyebrow} backHref={backHref} />;
  const segment = findSegmentProject(path, phase, module, project);
  if (segment) return <SegmentWorkbench definition={segment} title={title} eyebrow={eyebrow} backHref={backHref} />;
  const byod = findByodProject(path, phase, module, project);
  const logReview = findLogReviewProject(path, phase, module, project);
  if (logReview) return <LogReviewWorkbench definition={logReview} title={title} eyebrow={eyebrow} backHref={backHref} />;
  const protocols = findProtocolsProject(path, phase, module, project);
  if (protocols) return <ProtocolsWorkbench definition={protocols} title={title} eyebrow={eyebrow} backHref={backHref} />;
  const wifi = findWifiProject(path, phase, module, project);
  if (wifi) return <WifiWorkbench definition={wifi} title={title} eyebrow={eyebrow} backHref={backHref} />;
  if (byod) return <ByodWorkbench definition={byod} title={title} eyebrow={eyebrow} backHref={backHref} />;
  const programme = findProgrammeProject(path, phase, module, project);
  if (programme) return <ProgrammeWorkbench definition={programme} title={title} eyebrow={eyebrow} backHref={backHref} />;
  const edr = findEdrProject(path, phase, module, project);
  if (edr) return <EdrWorkbench definition={edr} title={title} eyebrow={eyebrow} backHref={backHref} />;
  const definition = findCyberProject(path, phase, module, project);
  if (!definition) return null;
  return <Workbench definition={definition} title={title} eyebrow={eyebrow} backHref={backHref} />;
}

function Workbench({ definition, title, eyebrow, backHref }: { definition: CyberProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<CyberState>(() => definition.initial());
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
    (action: CyberAction) => {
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
    document.getElementById(`cyber-tab-${next}`)?.focus();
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
            {TOOLS.map((tool, index) => (
              <button
                key={tool.id}
                id={`cyber-tab-${tool.id}`}
                type="button"
                role="tab"
                aria-selected={state.tool === tool.id}
                aria-controls="cyber-panel"
                tabIndex={state.tool === tool.id ? 0 : -1}
                onClick={() => dispatch({ type: "tool.open", tool: tool.id })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tool === tool.id ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {tool.label}
              </button>
            ))}
          </div>
          <div id="cyber-panel" role="tabpanel" aria-labelledby={`cyber-tab-${state.tool}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded ? <RecordTasks project={definition.slug} done={definition.tasks.filter((task) => task.check(state)).length} total={definition.tasks.length} complete={state.completedAt !== null} /> : null}
            {loaded && state.tool === "firewall" ? <FirewallLog definition={definition} state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "dns" ? <DnsLog definition={definition} /> : null}
            {loaded && state.tool === "liveresponse" ? <LiveResponse definition={definition} state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "lookup" ? <Lookup state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "note" ? <Findings definition={definition} state={state} dispatch={dispatch} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Ticket({ definition, state, dispatch }: { definition: CyberProject; state: CyberState; dispatch: (action: CyberAction) => void }) {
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

function FirewallLog({ definition, state, dispatch }: { definition: CyberProject; state: CyberState; dispatch: (action: CyberAction) => void }) {
  const [filter, setFilter] = useState("");
  const rows = definition.scenario.firewall;
  const matches = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((row) => `${row.time} ${row.action} ${row.protocol} ${row.src}:${row.sport} ${row.dst}:${row.dport}`.toLowerCase().includes(needle));
  }, [rows, filter]);
  return (
    <section aria-label="Firewall log">
      <p className="text-sm text-muted">Perimeter firewall, 15 December 2026, 08:00 to 10:00. One line per connection. Flag the connection you think is suspicious.</p>
      <label className="mt-3 block text-sm">
        <span className="mb-1 block text-xs text-muted">Filter (matches any part of a line, such as an address, a port or ALLOW)</span>
        <input className={field} value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="for example 10.0.4.23 or :443" />
      </label>
      <p className="mt-2 text-xs text-muted" role="status">
        {matches.length} of {rows.length} lines{matches.length > MAX_ROWS ? `, showing the first ${MAX_ROWS}. Narrow the filter to see the rest.` : "."}
        {state.flaggedRow !== null ? ` Flagged line ${state.flaggedRow}.` : ""}
      </p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full border-collapse font-mono text-xs">
          <caption className="sr-only">Firewall connection log</caption>
          <thead>
            <tr className="text-left text-muted">
              <th className="px-2 py-1 font-normal">Time</th>
              <th className="px-2 py-1 font-normal">Action</th>
              <th className="px-2 py-1 font-normal">Proto</th>
              <th className="px-2 py-1 font-normal">Source</th>
              <th className="px-2 py-1 font-normal">Destination</th>
              <th className="px-2 py-1 text-right font-normal">Bytes out</th>
              <th className="px-2 py-1 text-right font-normal">Bytes in</th>
              <th className="px-2 py-1 font-normal">
                <span className="sr-only">Flag</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {matches.slice(0, MAX_ROWS).map((row) => {
              const flagged = state.flaggedRow === row.id;
              return (
                <tr key={row.id} className={flagged ? "bg-selected" : "border-t border-line"}>
                  <td className="whitespace-nowrap px-2 py-1">{row.time}</td>
                  <td className="px-2 py-1">{row.action}</td>
                  <td className="px-2 py-1">{row.protocol}</td>
                  <td className="whitespace-nowrap px-2 py-1">{row.src}:{row.sport}</td>
                  <td className="whitespace-nowrap px-2 py-1">{row.dst}:{row.dport}</td>
                  <td className="px-2 py-1 text-right">{row.bytesOut}</td>
                  <td className="px-2 py-1 text-right">{row.bytesIn}</td>
                  <td className="px-2 py-1">
                    <button
                      type="button"
                      aria-pressed={flagged}
                      aria-label={`${flagged ? "Remove flag from" : "Flag"} line ${row.id}: ${row.src} to ${row.dst} port ${row.dport}`}
                      onClick={() => dispatch({ type: "row.flag", id: flagged ? null : row.id })}
                      className="rounded p-1 text-muted outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent aria-pressed:text-warning"
                    >
                      <Flag size={14} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function DnsLog({ definition }: { definition: CyberProject }) {
  const [filter, setFilter] = useState("");
  const rows = definition.scenario.dns;
  const matches = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((row) => `${row.time} ${row.client} ${row.type} ${row.name} ${row.rcode} ${row.answer}`.toLowerCase().includes(needle));
  }, [rows, filter]);
  return (
    <section aria-label="DNS log">
      <p className="text-sm text-muted">Resolver {definition.scenario.resolverName} ({definition.scenario.resolverAddress}), same period. One line per query.</p>
      <label className="mt-3 block text-sm">
        <span className="mb-1 block text-xs text-muted">Filter</span>
        <input className={field} value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="for example 10.0.4.23 or NXDOMAIN" />
      </label>
      <p className="mt-2 text-xs text-muted" role="status">
        {matches.length} of {rows.length} lines{matches.length > MAX_ROWS ? `, showing the first ${MAX_ROWS}.` : "."}
      </p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full border-collapse font-mono text-xs">
          <caption className="sr-only">DNS query log</caption>
          <thead>
            <tr className="text-left text-muted">
              {["Time", "Client", "Type", "Name", "Result", "Answer", "TTL"].map((heading) => (
                <th key={heading} className="px-2 py-1 font-normal">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matches.slice(0, MAX_ROWS).map((row) => (
              <tr key={row.id} className="border-t border-line">
                <td className="whitespace-nowrap px-2 py-1">{row.time}</td>
                <td className="px-2 py-1">{row.client}</td>
                <td className="px-2 py-1">{row.type}</td>
                <td className="px-2 py-1">{row.name}</td>
                <td className="px-2 py-1">{row.rcode}</td>
                <td className="px-2 py-1">{row.answer}</td>
                <td className="px-2 py-1">{row.ttl}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function LiveResponse({ definition, state, dispatch }: { definition: CyberProject; state: CyberState; dispatch: (action: CyberAction) => void }) {
  const [input, setInput] = useState("");
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [state.console.length]);
  return (
    <section aria-label="Live response session">
      <p className="text-sm text-muted">
        Live response session on {definition.scenario.hostName} ({definition.scenario.host}), opened with the user&apos;s permission. Type <code>help</code> to see the commands.
      </p>
      <div ref={log} role="log" aria-label="Session output" className="mt-3 h-72 overflow-y-auto rounded border border-line bg-terminal p-3 font-mono text-xs text-terminal-foreground">
        {state.console.length === 0 ? <p className="text-terminal-muted">No commands run yet.</p> : null}
        {state.console.map((line, index) => (
          <pre key={index} className={`whitespace-pre-wrap ${line.kind === "input" ? "text-terminal-prompt" : line.kind === "error" ? "text-warning" : ""}`}>
            {line.kind === "input" ? `PS C:\\Users\\jlee> ${line.text}` : line.text}
          </pre>
        ))}
      </div>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          dispatch({ type: "console.run", input });
          setInput("");
        }}
      >
        <label className="flex-1">
          <span className="sr-only">Command</span>
          <input className={`${field} font-mono`} value={input} onChange={(event) => setInput(event.target.value)} spellCheck={false} autoComplete="off" placeholder="Get-NetTCPConnection -State Established" />
        </label>
        <button type="submit" className={primary}>
          Run
        </button>
      </form>
    </section>
  );
}

function Lookup({ state, dispatch }: { state: CyberState; dispatch: (action: CyberAction) => void }) {
  const [query, setQuery] = useState("");
  return (
    <section aria-label="Domain and address lookup">
      <p className="text-sm text-muted">Look up who registered a domain, or who owns an address, and whether this network has seen it before.</p>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          dispatch({ type: "lookup.run", query });
        }}
      >
        <label className="flex-1">
          <span className="sr-only">Domain name or IP address</span>
          <input className={field} value={query} onChange={(event) => setQuery(event.target.value)} spellCheck={false} autoComplete="off" placeholder="a domain name or an IP address" />
        </label>
        <button type="submit" className={primary}>
          Look up
        </button>
      </form>
      <div className="mt-4 space-y-3" aria-live="polite">
        {state.lookups.length === 0 ? <p className="text-sm text-muted">No lookups yet.</p> : null}
        {[...state.lookups].reverse().map((entry) => (
          <div key={entry.query} className="rounded border border-line bg-background p-3">
            <h3 className="text-sm font-semibold">{entry.query}</h3>
            <pre className="mt-1 whitespace-pre-wrap font-mono text-xs">{entry.lines.join("\n")}</pre>
          </div>
        ))}
      </div>
    </section>
  );
}

function Findings({ definition, state, dispatch }: { definition: CyberProject; state: CyberState; dispatch: (action: CyberAction) => void }) {
  const flagged = definition.scenario.firewall.find((row) => row.id === state.flaggedRow);
  return (
    <div className="space-y-6">
      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">1. The connection</legend>
        <p className="text-xs text-muted">
          {flagged ? `Flagged: line ${flagged.id}, ${flagged.src} to ${flagged.dst}:${flagged.dport}.` : "Nothing flagged yet. Flag a line in the Firewall log first."}
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            <span className="mb-1 block text-xs text-muted">Protocol</span>
            <select className={field} value={state.answers.protocol} onChange={(event) => dispatch({ type: "answer.set", field: "protocol", value: event.target.value })}>
              <option value="">Choose…</option>
              <option>TCP</option>
              <option>UDP</option>
              <option>ICMP</option>
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-xs text-muted">Destination port</span>
            <input className={field} inputMode="numeric" value={state.answers.port} onChange={(event) => dispatch({ type: "answer.set", field: "port", value: event.target.value })} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-xs text-muted">Service the port usually means</span>
            <select className={field} value={state.answers.service} onChange={(event) => dispatch({ type: "answer.set", field: "service", value: event.target.value })}>
              <option value="">Choose…</option>
              {definition.services.map((service) => (
                <option key={service}>{service}</option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-xs text-muted">Direction</span>
            <select className={field} value={state.answers.direction} onChange={(event) => dispatch({ type: "answer.set", field: "direction", value: event.target.value })}>
              <option value="">Choose…</option>
              <option value="outbound">Outbound (internal host to outside)</option>
              <option value="inbound">Inbound (outside to internal host)</option>
            </select>
          </label>
        </div>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">2. The DNS lookup behind it</legend>
        <label className="block text-sm">
          <span className="mb-1 block text-xs text-muted">Name the laptop looked up just before connecting</span>
          <input className={field} value={state.dnsName} spellCheck={false} onChange={(event) => dispatch({ type: "dns.name", value: event.target.value })} />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-xs text-muted">After checking the domain, is this destination expected for this host?</span>
          <select className={field} value={state.expected} onChange={(event) => dispatch({ type: "expected.set", value: event.target.value as CyberState["expected"] })}>
            <option value="">Choose…</option>
            <option value="expected">Expected</option>
            <option value="unexpected">Not expected</option>
          </select>
        </label>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">3. Decision</legend>
        <p className="text-xs text-muted">Tick only the statements that are true and that support your decision.</p>
        {definition.evidence.map((option) => (
          <label key={option.id} className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={state.evidence.includes(option.id)} onChange={() => dispatch({ type: "evidence.toggle", id: option.id })} />
            <span>{option.label}</span>
          </label>
        ))}
        <label className="block text-sm">
          <span className="mb-1 block text-xs text-muted">Decision</span>
          <select className={field} value={state.decision} onChange={(event) => dispatch({ type: "decision.set", value: event.target.value as CyberState["decision"] })}>
            <option value="">Choose…</option>
            <option value="escalate">Escalate to incident response</option>
            <option value="close">Close as normal traffic</option>
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-xs text-muted">Analyst note: the host, the destination, what you saw and what you decided</span>
          <textarea className={`${field} h-28`} value={state.note} onChange={(event) => dispatch({ type: "note.set", value: event.target.value })} />
        </label>
      </fieldset>
    </div>
  );
}
