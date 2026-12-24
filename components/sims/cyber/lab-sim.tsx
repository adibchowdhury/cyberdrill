"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Circle, RotateCcw } from "lucide-react";
import { Mascot } from "@/components/brand/mascot";
import { lessonHref } from "@/lib/path/data";
import { applyAction, vmAddresses } from "@/lib/sims/cyber/lab/engine";
import { createBrowserStore } from "@/lib/sims/cyber/lab/persistence";
import { OFFICE_SUBNET, OS_LABEL, RULE_CHOICES } from "@/lib/sims/cyber/lab/scenario";
import { CLIPBOARDS, NET_MODES, OSES } from "@/lib/sims/cyber/lab/types";
import type { Clipboard, LabAction, LabProject, LabState, LabTab, NetMode, Os } from "@/lib/sims/cyber/lab/types";
import { whenProgressReady } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

const store = createBrowserStore();

const TABS: { id: LabTab; label: string }[] = [
  { id: "networks", label: "Virtual networks" },
  { id: "machines", label: "Virtual machines" },
  { id: "console", label: "Consoles" },
  { id: "rules", label: "Lab rules" },
  { id: "journal", label: "Lab journal" },
];

const MODE_HELP: Record<NetMode, string> = {
  nat: "NAT: the machine reaches the internet through your laptop but is hidden from outside.",
  bridged: "Bridged: the machine sits directly on your real (office) network.",
  hostonly: "Host-only: machines talk to each other and your laptop, and nothing else.",
  internal: "Internal: machines talk only to each other, not even to your laptop.",
};

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";

type Dispatch = (action: LabAction) => void;

export function LabWorkbench({ definition, title, eyebrow, backHref }: { definition: LabProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<LabState>(() => definition.initial());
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
    (action: LabAction) => {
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
    document.getElementById(`lab-tab-${next}`)?.focus();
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
        <p className="text-xs text-muted">HackLynx simulation · not affiliated with any virtualization or security vendor</p>
        <button type="button" className={`${button} inline-flex items-center gap-1`} onClick={() => dispatch({ type: "reset" })}>
          <RotateCcw size={14} aria-hidden="true" /> Start over
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto min-[900px]:flex-row min-[900px]:overflow-hidden">
        <main className="flex min-h-[28rem] min-w-0 flex-1 flex-col">
          <div role="tablist" aria-label="Lab tools" className="flex flex-wrap gap-1 border-b border-line px-3 pt-2">
            {TABS.map((tab, index) => (
              <button
                key={tab.id}
                id={`lab-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={state.tab === tab.id}
                aria-controls="lab-panel"
                tabIndex={state.tab === tab.id ? 0 : -1}
                onClick={() => dispatch({ type: "tab.open", tab: tab.id })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tab === tab.id ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div id="lab-panel" role="tabpanel" aria-labelledby={`lab-tab-${state.tab}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded ? <RecordTasks project={definition.slug} done={definition.tasks.filter((task) => task.check(state)).length} total={definition.tasks.length} complete={state.completedAt !== null} /> : null}
            {loaded && state.message && (state.tab === "networks" || state.tab === "machines") ? (
              <p role="status" className="mb-3 rounded border border-line bg-background px-3 py-2 text-sm">
                {state.message}
              </p>
            ) : null}
            {loaded && state.tab === "networks" ? <Networks state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "machines" ? <Machines state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "console" ? <Consoles state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "rules" ? <Rules state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "journal" ? <Journal state={state} dispatch={dispatch} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Ticket({ definition, state, dispatch }: { definition: LabProject; state: LabState; dispatch: Dispatch }) {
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

function Networks({ state, dispatch }: { state: LabState; dispatch: Dispatch }) {
  const [name, setName] = useState("");
  const [mode, setMode] = useState<NetMode>("internal");
  const [subnet, setSubnet] = useState("");
  return (
    <section aria-label="Virtual networks">
      <p className="text-sm text-muted">
        The virtual network manager on Priya&apos;s laptop. The office network is <span className="font-mono">{OFFICE_SUBNET}</span> and is production: nothing in the lab may touch it.
      </p>
      <form
        className="mt-3 grid max-w-xl gap-3 rounded border border-line bg-background p-3 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          dispatch({ type: "net.create", name, mode, subnet });
        }}
      >
        <label className="text-sm">
          <span className="mb-1 block text-xs text-muted">Name</span>
          <input className={field} value={name} maxLength={24} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs text-muted">Mode</span>
          <select className={field} value={mode} onChange={(event) => setMode(event.target.value as NetMode)}>
            {NET_MODES.map((item) => (
              <option key={item} value={item}>
                {item === "hostonly" ? "Host-only" : item === "nat" ? "NAT" : item[0].toUpperCase() + item.slice(1)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="mb-1 block text-xs text-muted">Subnet (a bridged network uses the office range)</span>
          <input className={field} value={subnet} placeholder="192.168.56.0/24" disabled={mode === "bridged"} onChange={(event) => setSubnet(event.target.value)} />
        </label>
        <p className="text-xs text-muted sm:col-span-2">{MODE_HELP[mode]}</p>
        <div className="sm:col-span-2">
          <button type="submit" className={primary}>
            Create network
          </button>
        </div>
      </form>
      <h3 className="mt-4 text-sm font-semibold">Networks</h3>
      {state.networks.length === 0 ? <p className="mt-1 text-sm text-muted">No networks yet.</p> : null}
      <ul className="mt-1 space-y-2">
        {state.networks.map((network) => (
          <li key={network.id} className="flex flex-wrap items-center gap-3 rounded border border-line bg-background px-3 py-2 text-sm">
            <span className="font-mono font-semibold">{network.name}</span>
            <span>{network.mode === "hostonly" ? "Host-only" : network.mode === "nat" ? "NAT" : network.mode}</span>
            <span className="font-mono text-muted">{network.subnet}</span>
            <button type="button" className={`${button} ml-auto`} onClick={() => dispatch({ type: "net.delete", id: network.id })}>
              Delete<span className="sr-only"> {network.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Machines({ state, dispatch }: { state: LabState; dispatch: Dispatch }) {
  const [name, setName] = useState("");
  const [os, setOs] = useState<Os>("windows");
  return (
    <section aria-label="Virtual machines">
      <p className="text-sm text-muted">The hypervisor on Priya&apos;s laptop. New machines start from the old template: shared folders and clipboard sharing on, no network adapter attached.</p>
      <form
        className="mt-3 flex max-w-xl flex-wrap items-end gap-3 rounded border border-line bg-background p-3"
        onSubmit={(event) => {
          event.preventDefault();
          dispatch({ type: "vm.create", name, os });
        }}
      >
        <label className="min-w-40 flex-1 text-sm">
          <span className="mb-1 block text-xs text-muted">Name</span>
          <input className={field} value={name} maxLength={24} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs text-muted">Machine</span>
          <select className={field} value={os} onChange={(event) => setOs(event.target.value as Os)}>
            {OSES.map((item) => (
              <option key={item} value={item}>
                {OS_LABEL[item]}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={primary}>
          Create machine
        </button>
      </form>
      {state.vms.length === 0 ? <p className="mt-3 text-sm text-muted">No machines yet.</p> : null}
      <ul className="mt-3 space-y-3">
        {state.vms.map((vm) => (
          <li key={vm.name} className="rounded border border-line bg-background p-3">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="font-mono text-sm font-semibold">{vm.name}</h3>
              <span className="text-xs text-muted">{OS_LABEL[vm.os]}</span>
              <button type="button" className={`${button} ml-auto`} onClick={() => dispatch({ type: "vm.delete", name: vm.name })}>
                Delete<span className="sr-only"> {vm.name}</span>
              </button>
            </div>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {([0, 1] as const).map((slot) => (
                <label key={slot} className="text-sm">
                  <span className="mb-1 block text-xs text-muted">
                    Adapter {slot + 1}
                    <span className="sr-only"> of {vm.name}</span>
                  </span>
                  <select className={field} value={vm.adapters[slot]} onChange={(event) => dispatch({ type: "vm.adapter", name: vm.name, slot, network: event.target.value })}>
                    <option value="">Not attached</option>
                    {state.networks.map((network) => (
                      <option key={network.id} value={network.id}>
                        {network.name} ({network.mode === "hostonly" ? "host-only" : network.mode})
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">
              Addresses: {vmAddresses(state, vm).length ? vmAddresses(state, vm).map((item) => item.ip).join(", ") : "none (no adapter attached)"}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={vm.sharedFolders} onChange={(event) => dispatch({ type: "vm.sharing", name: vm.name, sharedFolders: event.target.checked, clipboard: vm.clipboard })} />
                Shared folders<span className="sr-only"> on {vm.name}</span>
              </label>
              <label className="flex items-center gap-2 text-sm">
                <span>Shared clipboard</span>
                <select className={`${field} w-auto`} value={vm.clipboard} onChange={(event) => dispatch({ type: "vm.sharing", name: vm.name, sharedFolders: vm.sharedFolders, clipboard: event.target.value as Clipboard })}>
                  {CLIPBOARDS.map((item) => (
                    <option key={item} value={item}>
                      {item === "off" ? "Disabled" : item === "host-to-guest" ? "Host to guest" : item === "guest-to-host" ? "Guest to host" : "Bidirectional"}
                    </option>
                  ))}
                </select>
                <span className="sr-only"> on {vm.name}</span>
              </label>
            </div>
            <p className="mt-2 text-xs text-muted">Snapshots: {vm.snapshots.length ? vm.snapshots.join(", ") : "none"}. Take one with VBoxManage in the Consoles tab.</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Consoles({ state, dispatch }: { state: LabState; dispatch: Dispatch }) {
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = endRef.current?.parentElement;
    if (box) box.scrollTop = box.scrollHeight;
  }, [state.console]);
  return (
    <section aria-label="Consoles">
      <label className="block max-w-xs text-sm">
        <span className="mb-1 block text-xs text-muted">Open a console on</span>
        <select className={field} value={state.target} onChange={(event) => dispatch({ type: "console.target", target: event.target.value })}>
          <option value="host">Priya&apos;s laptop (host)</option>
          {state.vms.map((vm) => (
            <option key={vm.name} value={vm.name}>
              {vm.name} ({OS_LABEL[vm.os]})
            </option>
          ))}
        </select>
      </label>
      <div role="log" aria-label="Console output" className="mt-3 h-72 overflow-y-auto rounded border border-line bg-background p-3 font-mono text-xs">
        {state.console.length === 0 ? <p className="text-muted">Type help to see what this console can run.</p> : null}
        {state.console.map((line, index) => (
          <p key={index} className={`whitespace-pre-wrap break-words ${line.kind === "error" ? "text-danger" : line.kind === "input" ? "font-semibold" : ""}`}>
            {line.kind === "input" ? `${line.target}> ${line.text}` : line.text}
          </p>
        ))}
        <div ref={endRef} />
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
          <span className="sr-only">Command for {state.target}</span>
          <input className={`${field} font-mono`} value={input} autoComplete="off" spellCheck={false} maxLength={200} onChange={(event) => setInput(event.target.value)} />
        </label>
        <button type="submit" className={primary}>
          Run
        </button>
      </form>
    </section>
  );
}

function Rules({ state, dispatch }: { state: LabState; dispatch: Dispatch }) {
  return (
    <section aria-label="Lab rules">
      <p className="text-sm text-muted">Priya will keep these rules next to her setup. Tick the ones the lab should live by, and leave the unsafe ones unticked.</p>
      <ul className="mt-3 space-y-2">
        {RULE_CHOICES.map((rule) => (
          <li key={rule.id}>
            <label className="flex items-start gap-2 rounded border border-line bg-background p-3 text-sm">
              <input type="checkbox" className="mt-1" checked={state.rules.includes(rule.id)} onChange={() => dispatch({ type: "rule.toggle", id: rule.id })} />
              <span>{rule.text}</span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Journal({ state, dispatch }: { state: LabState; dispatch: Dispatch }) {
  return (
    <section aria-label="Lab journal">
      <p className="text-sm text-muted">Write Priya&apos;s first lab journal entry: the goal, what you built, how you confirmed it is isolated and what you did before the risky exercises. Name your lab network and mention your snapshots.</p>
      <label className="mt-3 block text-sm">
        <span className="mb-1 block text-xs text-muted">Entry</span>
        <textarea className={`${field} min-h-48`} value={state.journal} maxLength={4000} onChange={(event) => dispatch({ type: "journal.set", value: event.target.value })} />
      </label>
    </section>
  );
}
