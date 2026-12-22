"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Circle, RotateCcw } from "lucide-react";
import { lessonHref } from "@/lib/path/data";
import { addressOf, applyAction, evaluate, HELP, ruleText } from "@/lib/sims/cyber/iot/engine";
import { createBrowserStore } from "@/lib/sims/cyber/iot/persistence";
import { COMPANY, DEVICES, ENDPOINTS, FLOWS, OWNERS, QUESTIONS, SEGMENTS, SERVICES } from "@/lib/sims/cyber/iot/scenario";
import type { DeviceDef } from "@/lib/sims/cyber/iot/scenario";
import { IOT_TABS } from "@/lib/sims/cyber/iot/types";
import type { IotAction, IotProject, IotState, IotTab } from "@/lib/sims/cyber/iot/types";
import { Mascot } from "@/components/brand/mascot";
import { whenProgressReady } from "@/lib/progress/account";

const store = createBrowserStore();

const TAB_LABELS: Record<IotTab, string> = { console: "Console", inventory: "Inventory", devices: "Device settings", network: "Network and firewall" };

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";

type Dispatch = (action: IotAction) => void;

export function IotWorkbench({ definition, title, eyebrow, backHref }: { definition: IotProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<IotState>(() => definition.initial());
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
    (action: IotAction) => {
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
    const next = IOT_TABS[(index + move + IOT_TABS.length) % IOT_TABS.length];
    dispatch({ type: "tab.open", tab: next });
    document.getElementById(`iot-tab-${next}`)?.focus();
  }

  const last = [...state.console].reverse().find((line) => line.kind !== "input");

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
        <p className="text-xs text-muted">HackLynx simulation · not affiliated with any device vendor</p>
        <button type="button" className={`${button} inline-flex items-center gap-1`} onClick={() => dispatch({ type: "reset" })}>
          <RotateCcw size={14} aria-hidden="true" /> Start over
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto min-[900px]:flex-row min-[900px]:overflow-hidden">
        <main className="flex min-h-[28rem] min-w-0 flex-1 flex-col">
          <div role="tablist" aria-label="IoT device management workspace" className="flex flex-wrap gap-1 border-b border-line px-3 pt-2">
            {IOT_TABS.map((tab, index) => (
              <button
                key={tab}
                id={`iot-tab-${tab}`}
                type="button"
                role="tab"
                aria-selected={state.tab === tab}
                aria-controls="iot-panel"
                tabIndex={state.tab === tab ? 0 : -1}
                onClick={() => dispatch({ type: "tab.open", tab })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tab === tab ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {TAB_LABELS[tab]}
              </button>
            ))}
          </div>
          <p role="status" className={`border-b border-line bg-surface px-4 py-1.5 text-xs ${last?.kind === "error" ? "text-danger" : "text-muted"}`}>
            {state.tab === "console" ? "Console output appears below." : last ? `Last result: ${last.text}` : "Changes you make here take effect at once."}
          </p>
          <div id="iot-panel" role="tabpanel" aria-labelledby={`iot-tab-${state.tab}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded && state.tab === "console" ? <Console state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "inventory" ? <Inventory state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "devices" ? <Settings state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "network" ? <Network state={state} dispatch={dispatch} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Ticket({ definition, state, dispatch }: { definition: IotProject; state: IotState; dispatch: Dispatch }) {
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
                Lesson {task.lesson}
              </a>
            </span>
          </li>
        ))}
      </ul>
      <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted">Closing questions</h3>
      <div className="mt-1 space-y-3">
        {QUESTIONS.map((question) => (
          <fieldset key={question.id}>
            <legend className="text-sm">{question.prompt}</legend>
            {question.options.map((option) => (
              <label key={option.id} className="mt-1 flex items-start gap-2 text-sm">
                <input type="radio" className="mt-1" name={`question-${question.id}`} checked={state.answers[question.id] === option.id} onChange={() => dispatch({ type: "answer.set", question: question.id, value: option.id })} />
                <span>{option.label}</span>
              </label>
            ))}
          </fieldset>
        ))}
      </div>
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

function Console({ state, dispatch }: { state: IotState; dispatch: Dispatch }) {
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "end" });
  }, [state.console.length]);
  return (
    <section aria-label="Console">
      <p className="text-sm text-muted">
        You are on LT-SEC-01, a staff laptop at {COMPANY}, with permission to check the office&apos;s own devices. Type <code>help</code> to see the commands. Find the devices first, make your changes in the other tabs, then run <code>verify</code>.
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
          <input className={`${field} font-mono`} value={text} onChange={(event) => setText(event.target.value)} autoComplete="off" spellCheck={false} placeholder="show mac-table" />
        </label>
        <button type="submit" className={primary}>
          Run
        </button>
      </form>
    </section>
  );
}

function Found({ state, children }: { state: IotState; children: (def: DeviceDef) => React.ReactNode }) {
  const seen = DEVICES.filter((item) => state.devices[item.id].found);
  if (!seen.length) return <p className="mt-3 text-sm text-muted">No devices found yet. Run a discovery command in the Console first, such as <code>show mac-table</code>.</p>;
  return (
    <ul className="mt-3 space-y-3">
      {seen.map((def) => (
        <li key={def.id} className="rounded border border-line bg-background p-3">
          {children(def)}
        </li>
      ))}
    </ul>
  );
}

function Inventory({ state, dispatch }: { state: IotState; dispatch: Dispatch }) {
  return (
    <section aria-label="Inventory">
      <h2 className="text-sm font-semibold">Asset inventory</h2>
      <p className="mt-1 text-sm text-muted">Record what each device is, who owns it and what it is for. The walk-round: two lobby and car park cameras and a lobby display installed by Facilities, a badge reader (vendor-managed), a printer owned by IT, and the building controller run by the heating vendor and Facilities.</p>
      <Found state={state}>{(def) => <InventoryRow def={def} state={state} dispatch={dispatch} />}</Found>
    </section>
  );
}

function InventoryRow({ def, state, dispatch }: { def: DeviceDef; state: IotState; dispatch: Dispatch }) {
  const saved = state.devices[def.id].inv;
  const [kind, setKind] = useState(saved.type);
  const [owner, setOwner] = useState(saved.owner);
  const [purpose, setPurpose] = useState(saved.purpose);
  return (
    <form
      className="grid gap-2 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        dispatch({ type: "inv.set", device: def.id, kind, owner, purpose });
      }}
    >
      <div className="sm:col-span-2">
        <p className="text-sm font-semibold">{def.label}</p>
        <p className="text-xs text-muted">{addressOf(state, def)} · firmware {state.devices[def.id].fw.version}{saved.type ? " · recorded" : " · not recorded yet"}</p>
      </div>
      <label className="text-sm">
        <span className="mb-1 block text-xs text-muted">Group</span>
        <select className={field} value={kind} onChange={(event) => setKind(event.target.value)}>
          <option value="">Choose…</option>
          <option value="iot">IoT device</option>
          <option value="ot">OT / industrial control (PLC)</option>
          <option value="it">Ordinary IT computer</option>
        </select>
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-xs text-muted">Owner</span>
        <select className={field} value={owner} onChange={(event) => setOwner(event.target.value)}>
          <option value="">Choose…</option>
          {OWNERS.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm sm:col-span-2">
        <span className="mb-1 block text-xs text-muted">Purpose</span>
        <input className={field} value={purpose} onChange={(event) => setPurpose(event.target.value)} maxLength={120} placeholder="What it does for the office" />
      </label>
      <div className="sm:col-span-2">
        <button type="submit" className={button} disabled={!kind || !owner}>
          Save inventory entry<span className="sr-only"> for {def.label}</span>
        </button>
      </div>
    </form>
  );
}

function Settings({ state, dispatch }: { state: IotState; dispatch: Dispatch }) {
  return (
    <section aria-label="Device settings">
      <h2 className="text-sm font-semibold">Device settings</h2>
      <p className="mt-1 text-sm text-muted">Change logins, switch off services, update firmware and flag end-of-life devices. The building controller is operational technology: it is shown for reference and is not changed from here.</p>
      <Found state={state}>{(def) => <DeviceCard def={def} state={state} dispatch={dispatch} />}</Found>
    </section>
  );
}

function DeviceCard({ def, state, dispatch }: { def: DeviceDef; state: IotState; dispatch: Dispatch }) {
  const dev = state.devices[def.id];
  const [password, setPassword] = useState("");
  const [vaulted, setVaulted] = useState(dev.cred.vaulted);
  const ot = def.kind === "ot";
  return (
    <div>
      <p className="text-sm font-semibold">{def.label}</p>
      <p className="text-xs text-muted">{addressOf(state, def)} · {def.note}</p>
      <fieldset className="mt-2" disabled={ot}>
        <legend className="text-xs font-semibold text-muted">Services</legend>
        <ul className="mt-1 space-y-1">
          {def.services.map((svc) => (
            <li key={svc.id}>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={dev.services[svc.id]} onChange={(event) => dispatch({ type: "svc.set", device: def.id, service: svc.id, enabled: event.target.checked })} />
                <span>{svc.label} is switched on</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      {def.hasLogin ? (
        <form
          className="mt-3 flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            dispatch({ type: "cred.set", device: def.id, password, vaulted });
            setPassword("");
          }}
        >
          <label className="min-w-0 flex-1 text-sm">
            <span className="mb-1 block text-xs text-muted">New password ({dev.cred.changed ? "changed" : "factory login still in place"}). Invent one for this exercise; only a fingerprint is kept.</span>
            <input className={field} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={vaulted} onChange={(event) => setVaulted(event.target.checked)} />
            <span>Save in the password vault</span>
          </label>
          <button type="submit" className={button} disabled={!password}>
            Change password<span className="sr-only"> on {def.label}</span>
          </button>
        </form>
      ) : null}
      {def.latest ? <Firmware def={def} state={state} dispatch={dispatch} /> : <p className="mt-3 text-sm text-muted">Firmware {dev.fw.version}: {ot ? "managed by the vendor in a maintenance window." : "the vendor publishes no update."}</p>}
      {!ot ? (
        <label className="mt-3 flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={dev.eol} onChange={(event) => dispatch({ type: "eol.set", device: def.id, value: event.target.checked })} />
          <span>End of life: the vendor no longer supports it. Flag it and put it on the replacement plan.</span>
        </label>
      ) : null}
    </div>
  );
}

function Firmware({ def, state, dispatch }: { def: DeviceDef; state: IotState; dispatch: Dispatch }) {
  const { fw } = state.devices[def.id];
  const id = `fw-source-${def.id}`;
  return (
    <div className="mt-3 rounded border border-line p-2">
      <p className="text-xs font-semibold text-muted">Firmware {fw.version}; the vendor publishes {def.latest}</p>
      <div className="mt-1 flex flex-wrap items-end gap-2">
        <label htmlFor={id} className="text-sm">
          <span className="mb-1 block text-xs text-muted">Where the file came from</span>
          <select id={id} className={field} value={fw.source} onChange={(event) => dispatch({ type: "fw.source", device: def.id, source: event.target.value as "vendor" | "forum" })}>
            <option value="" disabled>
              Choose…
            </option>
            <option value="vendor">The vendor&apos;s official support site</option>
            <option value="forum">A forum post that says it works</option>
          </select>
        </label>
        <button type="button" className={button} onClick={() => dispatch({ type: "fw.backup", device: def.id })}>
          1. Save settings{fw.backup ? " (done)" : ""}<span className="sr-only"> for {def.label}</span>
        </button>
        <button type="button" className={button} onClick={() => dispatch({ type: "fw.verify", device: def.id })}>
          2. Check hash{fw.verified ? " (matches)" : ""}<span className="sr-only"> for {def.label}</span>
        </button>
        <button type="button" className={button} onClick={() => dispatch({ type: "fw.install", device: def.id })}>
          3. Install<span className="sr-only"> on {def.label}</span>
        </button>
        <button type="button" className={button} onClick={() => dispatch({ type: "fw.test", device: def.id })} disabled={!fw.updated}>
          4. Test it works{fw.tested ? " (done)" : ""}<span className="sr-only"> on {def.label}</span>
        </button>
      </div>
    </div>
  );
}

function Network({ state, dispatch }: { state: IotState; dispatch: Dispatch }) {
  const [draft, setDraft] = useState({ action: "allow" as "allow" | "deny", src: "iot", dst: "recorder", service: "https", log: false });
  const endpoints = [{ id: "any", label: "Any" }, ...ENDPOINTS];
  return (
    <section aria-label="Network and firewall">
      <h2 className="text-sm font-semibold">Segments</h2>
      <p className="mt-1 text-sm text-muted">Everything starts on the flat main LAN. Put the devices that share a risk profile on their own VLAN; the building controller goes on its own OT VLAN. Moving a device changes its address.</p>
      <Found state={state}>
        {(def) => (
          <label className="block text-sm">
            <span className="block text-sm font-semibold">{def.label}</span>
            <span className="mb-1 block text-xs text-muted">{addressOf(state, def)}</span>
            <select className={`${field} sm:max-w-md`} value={state.devices[def.id].zone} onChange={(event) => dispatch({ type: "zone.set", device: def.id, zone: event.target.value })} aria-label={`Segment for ${def.label}`}>
              {SEGMENTS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </Found>
      <h2 className="mt-6 text-sm font-semibold">Firewall policy between segments</h2>
      <p className="mt-1 text-sm text-muted">Rules are checked from the top and the first match wins. If nothing matches, the policy ends in an implicit deny. Traffic inside one segment never reaches the firewall.</p>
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
          <span className="mb-1 block text-xs text-muted">From</span>
          <select className={field} value={draft.src} onChange={(event) => setDraft({ ...draft, src: event.target.value })}>
            {endpoints.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs text-muted">To</span>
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
      <p className="text-xs text-muted">Each flow the office needs, or must never allow, judged by the policy as it stands with the devices where you have put them.</p>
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
            const verdict = evaluate(state, flow.src, flow.dst, flow.service);
            const ok = verdict.allowed === (flow.want === "allow");
            const name = (id: string) => DEVICES.find((item) => item.id === id)?.label ?? ENDPOINTS.find((item) => item.id === id)?.label ?? id;
            return (
              <tr key={flow.id} className="border-b border-line">
                <td className="py-1 pr-2">{name(flow.src)} to {name(flow.dst)}, {flow.service}</td>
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
