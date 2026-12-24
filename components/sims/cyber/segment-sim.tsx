"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Circle, RotateCcw } from "lucide-react";
import { lessonHref } from "@/lib/path/data";
import { applyAction, flowVerdict, HELP, ruleText } from "@/lib/sims/cyber/segment/engine";
import { createBrowserStore } from "@/lib/sims/cyber/segment/persistence";
import { COMPANY, DEVICES, FLOWS, REMOTE_APPS, SERVICES, ZONES } from "@/lib/sims/cyber/segment/scenario";
import { SEGMENT_TABS } from "@/lib/sims/cyber/segment/types";
import type { SegmentAction, SegmentProject, SegmentState, SegmentTab } from "@/lib/sims/cyber/segment/types";
import { Mascot } from "@/components/brand/mascot";
import { whenProgressReady } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

const store = createBrowserStore();

const TAB_LABELS: Record<SegmentTab, string> = { console: "Console", zones: "Zones", firewall: "Firewall policy", remote: "Remote access" };

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";

type Dispatch = (action: SegmentAction) => void;

export function SegmentWorkbench({ definition, title, eyebrow, backHref }: { definition: SegmentProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<SegmentState>(() => definition.initial());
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
    (action: SegmentAction) => {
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
    const next = SEGMENT_TABS[(index + move + SEGMENT_TABS.length) % SEGMENT_TABS.length];
    dispatch({ type: "tab.open", tab: next });
    document.getElementById(`segment-tab-${next}`)?.focus();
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
          <div role="tablist" aria-label="Network segmentation workspace" className="flex flex-wrap gap-1 border-b border-line px-3 pt-2">
            {SEGMENT_TABS.map((tab, index) => (
              <button
                key={tab}
                id={`segment-tab-${tab}`}
                type="button"
                role="tab"
                aria-selected={state.tab === tab}
                aria-controls="segment-panel"
                tabIndex={state.tab === tab ? 0 : -1}
                onClick={() => dispatch({ type: "tab.open", tab })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tab === tab ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {TAB_LABELS[tab]}
              </button>
            ))}
          </div>
          <div id="segment-panel" role="tabpanel" aria-labelledby={`segment-tab-${state.tab}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded ? <RecordTasks project={definition.slug} done={definition.tasks.filter((task) => task.check(state)).length} total={definition.tasks.length} complete={state.completedAt !== null} /> : null}
            {loaded && state.tab === "console" ? <Console state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "zones" ? <Zones state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "firewall" ? <Firewall state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "remote" ? <Remote state={state} dispatch={dispatch} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Ticket({ definition, state, dispatch }: { definition: SegmentProject; state: SegmentState; dispatch: Dispatch }) {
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

function Console({ state, dispatch }: { state: SegmentState; dispatch: Dispatch }) {
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "end" });
  }, [state.console.length]);
  return (
    <section aria-label="Console">
      <p className="text-sm text-muted">
        You are on LT-ACC-12, a user laptop at {COMPANY}. Type <code>help</code> to see the commands. Sort the devices into zones and write the policy in the other tabs; the scan and the tests here show what the network now allows.
      </p>
      <div role="log" aria-label="Console output" className="mt-3 h-72 overflow-y-auto rounded border border-line bg-background p-3 font-mono text-xs">
        {state.console.length === 0 ? <pre className="whitespace-pre-wrap text-muted">{HELP.join("\n")}</pre> : null}
        {state.console.map((line, index) => (
          <pre key={index} className={`whitespace-pre-wrap ${line.kind === "input" ? "text-accent" : line.kind === "error" ? "text-danger" : "text-foreground"}`}>
            {line.kind === "input" ? `$ ${line.text}` : line.text}
          </pre>
        ))}
        <div ref={endRef} />
      </div>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          dispatch({ type: "console.run", input: text });
          setText("");
        }}
      >
        <label className="min-w-0 flex-1 text-sm">
          <span className="sr-only">Command</span>
          <input className={`${field} font-mono`} value={text} onChange={(event) => setText(event.target.value)} autoComplete="off" spellCheck={false} placeholder="nmap -Pn -p 22,135,445,1433,3389 fileserver" />
        </label>
        <button type="submit" className={primary}>
          Run
        </button>
      </form>
    </section>
  );
}

function Zones({ state, dispatch }: { state: SegmentState; dispatch: Dispatch }) {
  return (
    <section aria-label="Zones">
      <h2 className="text-sm font-semibold">Zones</h2>
      <p className="mt-1 text-sm text-muted">
        Today every device is on one flat network. Give each group its own zone (a VLAN and a subnet). Devices in the same zone talk freely; traffic between zones is what the firewall policy controls. The website belongs in a DMZ, and its database somewhere the internet and the DMZ cannot browse.
      </p>
      <ul className="mt-3 space-y-3">
        {DEVICES.map((item) => (
          <li key={item.id} className="rounded border border-line bg-background p-3">
            <p className="text-sm font-semibold">{item.label}</p>
            <p className="text-xs text-muted">{item.address}</p>
            <label className="mt-2 block text-sm">
              <span className="mb-1 block text-xs text-muted">Zone for {item.label}</span>
              <select className={`${field} sm:max-w-xs`} value={state.zones[item.id] ?? ""} onChange={(event) => dispatch({ type: "zone.set", device: item.id, zone: event.target.value })}>
                <option value="">Still on the flat network</option>
                {ZONES.map((zone) => (
                  <option key={zone.id} value={zone.id}>
                    {zone.label}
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

function Firewall({ state, dispatch }: { state: SegmentState; dispatch: Dispatch }) {
  const [draft, setDraft] = useState({ action: "allow" as "allow" | "deny", src: "users", dst: "servers", service: "smb", log: false });
  const endpoints = [{ id: "any", label: "Any" }, { id: "internet", label: "The internet" }, ...ZONES];
  return (
    <section aria-label="Firewall policy">
      <h2 className="text-sm font-semibold">Firewall policy between zones</h2>
      <p className="mt-1 text-sm text-muted">Rules are checked from the top and the first match wins. If nothing matches, the policy ends in an implicit deny. Traffic inside one zone never reaches the firewall.</p>
      <ol className="mt-3 space-y-2">
        {state.rules.map((rule, index) => (
          <li key={rule.id} className="flex flex-wrap items-center gap-2 rounded border border-line bg-background p-2 text-sm">
            <span className="w-6 text-xs text-muted">{index + 1}.</span>
            <span className={`min-w-0 flex-1 ${rule.action === "allow" ? "" : "text-danger"}`}>{ruleText(rule)}</span>
            <label className="flex items-center gap-1 text-xs">
              <input type="checkbox" checked={rule.log} onChange={(event) => dispatch({ type: "rule.log", id: rule.id, value: event.target.checked })} />
              <span>Log<span className="sr-only"> rule {index + 1}</span></span>
            </label>
            <button type="button" className={button} disabled={index === 0} onClick={() => dispatch({ type: "rule.move", id: rule.id, by: -1 })} aria-label={`Move rule ${index + 1} up`}>
              Up
            </button>
            <button type="button" className={button} disabled={index === state.rules.length - 1} onClick={() => dispatch({ type: "rule.move", id: rule.id, by: 1 })} aria-label={`Move rule ${index + 1} down`}>
              Down
            </button>
            <button type="button" className={button} onClick={() => dispatch({ type: "rule.remove", id: rule.id })} aria-label={`Remove rule ${index + 1}`}>
              Remove
            </button>
          </li>
        ))}
        <li className="rounded border border-dashed border-line p-2 text-xs text-muted">End of policy: implicit deny (nothing is logged by it)</li>
      </ol>
      <div className="mt-4 grid gap-2 rounded border border-line bg-background p-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block text-xs text-muted">Action</span>
          <select className={field} value={draft.action} onChange={(event) => setDraft({ ...draft, action: event.target.value as "allow" | "deny" })}>
            <option value="allow">Allow</option>
            <option value="deny">Deny</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs text-muted">Service</span>
          <select className={field} value={draft.service} onChange={(event) => setDraft({ ...draft, service: event.target.value })}>
            <option value="any">Any service</option>
            {SERVICES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs text-muted">From zone</span>
          <select className={field} value={draft.src} onChange={(event) => setDraft({ ...draft, src: event.target.value })}>
            {endpoints.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs text-muted">To zone</span>
          <select className={field} value={draft.dst} onChange={(event) => setDraft({ ...draft, dst: event.target.value })}>
            {endpoints.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" checked={draft.log} onChange={(event) => setDraft({ ...draft, log: event.target.checked })} />
          <span>Log matches</span>
        </label>
        <div className="sm:col-span-2">
          <button type="button" className={primary} onClick={() => dispatch({ type: "rule.add", rule: draft })}>
            Add rule at the end
          </button>
        </div>
      </div>
      <h3 className="mt-6 text-sm font-semibold">What the policy does now</h3>
      <p className="text-xs text-muted">Every flow the ticket cares about, judged by the policy as it stands.</p>
      <table className="mt-2 w-full border-collapse text-left text-xs">
        <caption className="sr-only">Flow results</caption>
        <thead>
          <tr className="border-b border-line text-muted">
            <th scope="col" className="py-1 pr-2">Flow</th>
            <th scope="col" className="py-1 pr-2">Needed</th>
            <th scope="col" className="py-1 pr-2">Result</th>
          </tr>
        </thead>
        <tbody>
          {FLOWS.map((flow) => {
            const verdict = flowVerdict(state, flow);
            const ok = verdict.allowed === (flow.want === "allow");
            return (
              <tr key={flow.id} className="border-b border-line">
                <td className="py-1 pr-2">{flow.src} to {flow.dst}, {flow.service}</td>
                <td className="py-1 pr-2">{flow.want === "allow" ? "Allowed" : "Blocked"}</td>
                <td className={`py-1 pr-2 ${ok ? "text-success" : "text-danger"}`}>{ok ? "OK" : `Wrong: ${verdict.allowed ? "allowed" : "blocked"}`}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function Remote({ state, dispatch }: { state: SegmentState; dispatch: Dispatch }) {
  const { remote } = state;
  return (
    <section aria-label="Remote access">
      <h2 className="text-sm font-semibold">Remote access for staff working from home</h2>
      <p className="mt-1 text-sm text-muted">Today: VPN users reach 198.51.100.0/24 on any port, with a password only, a session that lasts until they disconnect, and no device checks. Change it so each remote user reaches one application, decided by who they are and the state of their device.</p>
      <label className="mt-3 block text-sm">
        <span className="mb-1 block text-xs text-muted">Access model</span>
        <select className={`${field} sm:max-w-sm`} value={remote.model} onChange={(event) => dispatch({ type: "remote.set", settings: { model: event.target.value as "vpn" | "ztna" } })}>
          <option value="vpn">VPN onto the server network</option>
          <option value="ztna">Zero trust: one application at a time</option>
        </select>
      </label>
      <label className="mt-3 flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={remote.mfa} onChange={(event) => dispatch({ type: "remote.set", settings: { mfa: event.target.checked } })} />
        <span>Require multi-factor authentication</span>
      </label>
      <label className="mt-2 flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={remote.deviceCheck} onChange={(event) => dispatch({ type: "remote.set", settings: { deviceCheck: event.target.checked } })} />
        <span>Require a managed, healthy device (disk encrypted, patched, EDR running)</span>
      </label>
      <label className="mt-3 block text-sm">
        <span className="mb-1 block text-xs text-muted">Session length</span>
        <select className={`${field} sm:max-w-sm`} value={remote.session} onChange={(event) => dispatch({ type: "remote.set", settings: { session: event.target.value as "until-disconnect" | "eight-hours" | "hourly" } })}>
          <option value="until-disconnect">Until the user disconnects</option>
          <option value="eight-hours">One sign-in for eight hours</option>
          <option value="hourly">Re-verify identity and device every hour</option>
        </select>
      </label>
      <fieldset className="mt-3" disabled={remote.model !== "ztna"}>
        <legend className="text-xs text-muted">Applications remote staff may reach (finance only needs the shared files)</legend>
        <ul className="mt-1 space-y-2">
          {REMOTE_APPS.map((item) => (
            <li key={item.id}>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={remote.apps.includes(item.id)} onChange={(event) => dispatch({ type: "remote.app", device: item.id, value: event.target.checked })} />
                <span>{item.label}</span>
              </label>
            </li>
          ))}
        </ul>
        {remote.model !== "ztna" ? <p className="mt-1 text-xs text-muted">Choose the zero trust model to publish individual applications.</p> : null}
      </fieldset>
    </section>
  );
}
