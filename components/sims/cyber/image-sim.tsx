"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Circle, RotateCcw } from "lucide-react";
import { lessonHref } from "@/lib/path/data";
import { applyAction } from "@/lib/sims/cyber/image/engine";
import { createBrowserStore } from "@/lib/sims/cyber/image/persistence";
import { ACCOUNTS, ACCOUNT_CHOICES, ACL_ENTRIES, COMPANY, IMAGE_NAME, PATCH_CHOICES, PATCH_ITEMS, REVIEW_DATE, RIGHT_CHOICES, SERVICES, SHARED_FOLDER, STARTUP_CHOICES, UPDATE_SETTING } from "@/lib/sims/cyber/image/scenario";
import type { ImageAction, ImageProject, ImageState, ImageTool } from "@/lib/sims/cyber/image/types";
import { whenProgressReady } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

const store = createBrowserStore();

const TOOLS: { id: ImageTool; label: string }[] = [
  { id: "accounts", label: "Accounts" },
  { id: "files", label: "Folder permissions" },
  { id: "services", label: "Services" },
  { id: "patches", label: "Patch state" },
  { id: "report", label: "Image review" },
];

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";

type Dispatch = (action: ImageAction) => void;

export function ImageWorkbench({ definition, title, eyebrow, backHref }: { definition: ImageProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<ImageState>(() => definition.initial());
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
    (action: ImageAction) => {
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
    document.getElementById(`image-tab-${next}`)?.focus();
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
          <div role="tablist" aria-label="Image review tools" className="flex flex-wrap gap-1 border-b border-line px-3 pt-2">
            {TOOLS.map((tool, index) => (
              <button
                key={tool.id}
                id={`image-tab-${tool.id}`}
                type="button"
                role="tab"
                aria-selected={state.tool === tool.id}
                aria-controls="image-panel"
                tabIndex={state.tool === tool.id ? 0 : -1}
                onClick={() => dispatch({ type: "tool.open", tool: tool.id })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tool === tool.id ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {tool.label}
              </button>
            ))}
          </div>
          <div id="image-panel" role="tabpanel" aria-labelledby={`image-tab-${state.tool}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded ? <RecordTasks project={definition.slug} done={definition.tasks.filter((task) => task.check(state)).length} total={definition.tasks.length} complete={state.completedAt !== null} /> : null}
            {loaded && state.tool === "accounts" ? <Accounts state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "files" ? <Files state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "services" ? <Services state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "patches" ? <Patches state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "report" ? <Report state={state} dispatch={dispatch} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Ticket({ definition, state, dispatch }: { definition: ImageProject; state: ImageState; dispatch: Dispatch }) {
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

function Accounts({ state, dispatch }: { state: ImageState; dispatch: Dispatch }) {
  return (
    <section aria-label="Accounts">
      <p className="text-sm text-muted">
        Local accounts on image {IMAGE_NAME} for {COMPANY}, as <span className="font-mono">Get-LocalUser</span> and <span className="font-mono">Get-LocalGroupMember -Group &quot;Administrators&quot;</span> list them. Decide what each account needs.
      </p>
      <ul className="mt-3 space-y-3">
        {ACCOUNTS.map((account) => (
          <li key={account.id} className="rounded border border-line bg-background p-3">
            <h3 className="font-mono text-sm font-semibold">{account.name}</h3>
            <p className="mt-1 text-sm text-muted">{account.purpose}</p>
            <p className="mt-1 text-xs text-muted">
              Groups: {account.groups.join(", ")} · {account.enabled ? "Enabled" : "Disabled"}
            </p>
            <label className="mt-2 block max-w-xs text-sm">
              <span className="mb-1 block text-xs text-muted">Decision</span>
              <select className={field} value={state.accounts[account.id] ?? ""} onChange={(event) => dispatch({ type: "account.set", account: account.id, value: event.target.value as never })}>
                <option value="">Choose…</option>
                {ACCOUNT_CHOICES.map((choice) => (
                  <option key={choice.value} value={choice.value}>
                    {choice.label}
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

function Files({ state, dispatch }: { state: ImageState; dispatch: Dispatch }) {
  return (
    <section aria-label="Folder permissions">
      <p className="text-sm text-muted">
        Access control list of <span className="font-mono">{SHARED_FOLDER}</span>, as <span className="font-mono">icacls</span> shows it. The Finance team works in this folder; auditors review it. Set the right each entry should have after your review.
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="min-w-full border-collapse text-sm">
          <caption className="sr-only">Entries in the folder&apos;s access control list</caption>
          <thead>
            <tr className="text-left text-xs text-muted">
              <th scope="col" className="py-1 pr-4 font-normal">Who</th>
              <th scope="col" className="pr-4 font-normal">Now</th>
              <th scope="col" className="pr-4 font-normal">After the review</th>
              <th scope="col" className="font-normal">Note</th>
            </tr>
          </thead>
          <tbody>
            {ACL_ENTRIES.map((entry) => (
              <tr key={entry.id} className="border-t border-line align-top">
                <th scope="row" className="py-2 pr-4 text-left font-mono text-xs font-normal">{entry.who}</th>
                <td className="py-2 pr-4">{RIGHT_CHOICES.find((choice) => choice.value === entry.right)?.label}</td>
                <td className="py-2 pr-4">
                  <label>
                    <span className="sr-only">Right for {entry.who}</span>
                    <select className={field} value={state.acl[entry.id] ?? entry.right} onChange={(event) => dispatch({ type: "acl.set", entry: entry.id, value: event.target.value as never })}>
                      {RIGHT_CHOICES.map((choice) => (
                        <option key={choice.value} value={choice.value}>
                          {choice.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </td>
                <td className="py-2 text-muted">{entry.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Services({ state, dispatch }: { state: ImageState; dispatch: Dispatch }) {
  return (
    <section aria-label="Services">
      <p className="text-sm text-muted">
        Services on the image, from <span className="font-mono">Get-Service</span> and <span className="font-mono">Get-NetTCPConnection -State Listen</span>. Set the startup type each should have. Disabling a service another application needs causes an outage, so read what each one does.
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="min-w-full border-collapse text-sm">
          <caption className="sr-only">Services on the laptop image</caption>
          <thead>
            <tr className="text-left text-xs text-muted">
              <th scope="col" className="py-1 pr-4 font-normal">Service</th>
              <th scope="col" className="pr-4 font-normal">Status</th>
              <th scope="col" className="pr-4 font-normal">Runs as</th>
              <th scope="col" className="pr-4 font-normal">Listening</th>
              <th scope="col" className="pr-4 font-normal">Startup type</th>
              <th scope="col" className="font-normal">What it does here</th>
            </tr>
          </thead>
          <tbody>
            {SERVICES.map((service) => (
              <tr key={service.id} className="border-t border-line align-top">
                <th scope="row" className="py-2 pr-4 text-left font-normal">
                  {service.display}
                  <span className="block font-mono text-xs text-muted">{service.name}</span>
                </th>
                <td className="py-2 pr-4">{state.services[service.id] === "disabled" ? "Stopped" : service.status}</td>
                <td className="py-2 pr-4 font-mono text-xs">{service.account}</td>
                <td className="py-2 pr-4 font-mono text-xs">{service.listening}</td>
                <td className="py-2 pr-4">
                  <label>
                    <span className="sr-only">Startup type for {service.display}</span>
                    <select className={field} value={state.services[service.id] ?? service.startup} onChange={(event) => dispatch({ type: "service.set", service: service.id, value: event.target.value as never })}>
                      {STARTUP_CHOICES.map((choice) => (
                        <option key={choice.value} value={choice.value}>
                          {choice.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </td>
                <td className="py-2 text-muted">{service.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Patches({ state, dispatch }: { state: ImageState; dispatch: Dispatch }) {
  return (
    <section aria-label="Patch state" className="space-y-4">
      <p className="text-sm text-muted">
        Patch state of the image on {REVIEW_DATE}, from <span className="font-mono">Get-HotFix</span>, the installed software list and the update history. Microsoft&apos;s December security updates came out on Tuesday 2026-12-08. Decide the state of each item.
      </p>
      <ul className="space-y-3">
        {PATCH_ITEMS.map((item) => (
          <li key={item.id} className="rounded border border-line bg-background p-3">
            <h3 className="text-sm font-semibold">{item.name}</h3>
            <dl className="mt-1 grid gap-x-3 text-sm sm:grid-cols-[7rem_1fr]">
              <dt className="text-muted">Installed</dt>
              <dd>{item.installed}</dd>
              <dt className="text-muted">Available</dt>
              <dd>{item.available}</dd>
            </dl>
            <p className="mt-1 text-sm text-muted">{item.note}</p>
            <label className="mt-2 block max-w-xs text-sm">
              <span className="mb-1 block text-xs text-muted">State</span>
              <select className={field} value={state.patches[item.id] ?? ""} onChange={(event) => dispatch({ type: "patch.set", item: item.id, value: event.target.value as never })}>
                <option value="">Choose…</option>
                {PATCH_CHOICES.map((choice) => (
                  <option key={choice.value} value={choice.value}>
                    {choice.label}
                  </option>
                ))}
              </select>
            </label>
          </li>
        ))}
      </ul>
      <div className="rounded border border-line bg-background p-3">
        <h3 className="text-sm font-semibold">Update setting</h3>
        <p className="mt-1 text-sm text-muted">{UPDATE_SETTING} Automatic updates suit workstations.</p>
        <label className="mt-2 flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={state.updatesResumed} onChange={(event) => dispatch({ type: "updates.resume", value: event.target.checked })} />
          <span>Resume automatic updates in the image</span>
        </label>
      </div>
    </section>
  );
}

function Report({ state, dispatch }: { state: ImageState; dispatch: Dispatch }) {
  return (
    <section aria-label="Image review">
      <label className="block text-sm">
        <span className="mb-1 block text-sm font-semibold">Image review</span>
        <span className="mb-1 block text-xs text-muted">
          List each finding and its fix for Omar. Give the date you checked the patch state ({REVIEW_DATE}), name the principle behind the account and permission fixes, and name the specific permission entry and service you would remove first.
        </span>
        <textarea className={`${field} h-48`} value={state.note} onChange={(event) => dispatch({ type: "note.set", value: event.target.value })} />
      </label>
    </section>
  );
}
