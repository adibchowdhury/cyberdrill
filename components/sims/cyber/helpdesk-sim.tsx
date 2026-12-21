"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Circle, RotateCcw } from "lucide-react";
import { Mascot } from "@/components/brand/mascot";
import { lessonHref } from "@/lib/path/data";
import { applyAction, hasEvent, searchCallLog } from "@/lib/sims/cyber/helpdesk/engine";
import { createBrowserStore } from "@/lib/sims/cyber/helpdesk/persistence";
import { ACCOUNTS, AUDIENCES, CALL_LOG, CALL_NOTES, CHAT_REPLIES, COMPANY, INSIDER_OPTIONS, NOTIFY_TARGETS, PEOPLE, PRESSURES, RECENT_NUMBERS, REPLIES, TECHNIQUES } from "@/lib/sims/cyber/helpdesk/scenario";
import type { HelpdeskAction, HelpdeskProject, HelpdeskState, HelpdeskTool, NoteField } from "@/lib/sims/cyber/helpdesk/types";
import { whenProgressReady } from "@/lib/progress/account";

const store = createBrowserStore();

const TOOLS: { id: HelpdeskTool; label: string }[] = [
  { id: "notes", label: "Call notes" },
  { id: "directory", label: "Staff directory" },
  { id: "phone", label: "Phone" },
  { id: "chat", label: "Company chat" },
  { id: "accounts", label: "Account console" },
  { id: "calllog", label: "Phone system log" },
  { id: "report", label: "Report and notify" },
  { id: "findings", label: "Findings" },
];

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";
const card = "rounded border border-line bg-surface p-3";

type Dispatch = (action: HelpdeskAction) => void;

export function HelpdeskWorkbench({ definition, title, eyebrow, backHref }: { definition: HelpdeskProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<HelpdeskState>(() => definition.initial());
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
    (action: HelpdeskAction) => {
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
    document.getElementById(`helpdesk-tab-${next}`)?.focus();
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
        <p className="text-xs text-muted">HackLynx simulation · invented company and people · not affiliated with any vendor</p>
        <button type="button" className={`${button} inline-flex items-center gap-1`} onClick={() => dispatch({ type: "reset" })}>
          <RotateCcw size={14} aria-hidden="true" /> Start over
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto min-[900px]:flex-row min-[900px]:overflow-hidden">
        <main className="flex min-h-[28rem] min-w-0 flex-1 flex-col">
          <div role="tablist" aria-label="Help desk tools" className="flex flex-wrap gap-1 border-b border-line px-3 pt-2">
            {TOOLS.map((tool, index) => (
              <button
                key={tool.id}
                id={`helpdesk-tab-${tool.id}`}
                type="button"
                role="tab"
                aria-selected={state.tool === tool.id}
                aria-controls="helpdesk-panel"
                tabIndex={state.tool === tool.id ? 0 : -1}
                onClick={() => dispatch({ type: "tool.open", tool: tool.id })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tool === tool.id ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {tool.label}
              </button>
            ))}
          </div>
          <div id="helpdesk-panel" role="tabpanel" aria-labelledby={`helpdesk-tab-${state.tool}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded && state.tool === "notes" ? <Notes state={state} /> : null}
            {loaded && state.tool === "directory" ? <Directory state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "phone" ? <Phone state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "chat" ? <Chat state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "accounts" ? <Accounts state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "calllog" ? <CallLog state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "report" ? <Report state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "findings" ? <Findings state={state} dispatch={dispatch} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Ticket({ definition, state, dispatch }: { definition: HelpdeskProject; state: HelpdeskState; dispatch: Dispatch }) {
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
      {state.completedAt ? (
        <div className="mt-4 flex items-center gap-3 rounded border border-line bg-raised p-3">
          <Mascot mood="celebrate" size={56} />
          <p className="text-sm font-medium">Ticket submitted. The attacker is out, the real Maria is safe, and the team is warned.</p>
        </div>
      ) : null}
      <p className="mt-4 text-xs text-muted" role="status">
        {state.completedAt ? "Every task passed." : ready ? "All tasks are done. Submit the ticket." : `${results.filter(Boolean).length} of ${results.length} tasks done. Progress is saved in this browser.`}
      </p>
      <button type="button" className={`${primary} mt-2`} disabled={!ready || state.completedAt !== null} onClick={() => dispatch({ type: "ticket.submit", at: new Date().toISOString() })}>
        {state.completedAt ? "Submitted" : "Submit ticket"}
      </button>
    </aside>
  );
}

function Notes({ state }: { state: HelpdeskState }) {
  const checklist: { label: string; done: boolean }[] = [
    { label: "Caller ID and the caller's own number not used as proof", done: (hasEvent(state, "dir:maria") || state.events.length > 0) && !hasEvent(state, "dial:caller-id") && !hasEvent(state, "dial:caller-supplied") && state.events.length > 0 },
    { label: "Called back on a number on record", done: hasEvent(state, "dial:mobile-record") || hasEvent(state, "dial:desk-record") },
    { label: "Manager approval (high-risk accounts)", done: hasEvent(state, "chat:peter") || hasEvent(state, "dial:peter-desk") },
    { label: "Attacker's MFA device removed", done: state.accounts.maria.removed.includes("android") },
    { label: "Account owner notified at a registered contact", done: hasEvent(state, "notify:maria-work") || hasEvent(state, "notify:maria-mobile") },
    { label: "Verifier name and time recorded", done: state.note.verifier.trim().length > 0 },
  ];
  return (
    <div className="space-y-5">
      <section aria-label="Call notes" className={card}>
        <h2 className="text-sm font-semibold">Help desk call notes, 10:42</h2>
        <p className="mt-1 text-xs text-muted">Written by Tom Reyes. It is now about 11:00 at {COMPANY}. Tom has already reset the account. Your job is to find out whether the caller was really Maria and to put it right.</p>
        <ul className="mt-2 space-y-1 text-sm">
          {CALL_NOTES.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>
      <section aria-label="Reset request checklist" className={card}>
        <h2 className="text-sm font-semibold">Reset request checklist (team template)</h2>
        <p className="mt-1 text-xs text-muted">This list fills in from what you do in the other tabs. Nothing here can be ticked by hand.</p>
        <ul className="mt-2 space-y-1">
          {checklist.map((item) => (
            <li key={item.label} className="flex items-start gap-2 text-sm">
              {item.done ? <Check size={16} className="mt-0.5 shrink-0 text-success" aria-hidden="true" /> : <Circle size={16} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />}
              <span>
                <span className="sr-only">{item.done ? "Done: " : "Not done: "}</span>
                {item.label}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Directory({ state, dispatch }: { state: HelpdeskState; dispatch: Dispatch }) {
  const person = PEOPLE.find((item) => item.id === state.directory);
  return (
    <div className="grid gap-4 min-[700px]:grid-cols-[14rem_1fr]">
      <section aria-label="Staff list">
        <h2 className="text-sm font-semibold">Staff directory</h2>
        <ul className="mt-2 space-y-1">
          {PEOPLE.map((item) => (
            <li key={item.id}>
              <button type="button" className={`${button} w-full text-left ${state.directory === item.id ? "border-accent" : ""}`} aria-pressed={state.directory === item.id} onClick={() => dispatch({ type: "directory.view", id: item.id })}>
                {item.name}
                <span className="block text-xs text-muted">{item.role}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section aria-label="Directory entry" className={card}>
        {person ? (
          <dl className="grid grid-cols-[9rem_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-muted">Name</dt>
            <dd>{person.name}</dd>
            <dt className="text-muted">Role</dt>
            <dd>{person.role}, {person.department}</dd>
            <dt className="text-muted">Account risk</dt>
            <dd>
              {person.risk}: {person.riskNote}
            </dd>
            <dt className="text-muted">Desk phone (on record)</dt>
            <dd>Ext {person.desk}</dd>
            <dt className="text-muted">Mobile (on record)</dt>
            <dd>{person.mobile}</dd>
            <dt className="text-muted">Work email</dt>
            <dd>{person.email}</dd>
            <dt className="text-muted">Manager</dt>
            <dd>{person.manager}</dd>
            <dt className="text-muted">Shared calendar</dt>
            <dd>{person.calendar}</dd>
          </dl>
        ) : (
          <p className="text-sm text-muted">Choose a person to see their entry. Numbers shown here are the numbers on record. Dial them from the Phone tab.</p>
        )}
      </section>
    </div>
  );
}

function Phone({ state, dispatch }: { state: HelpdeskState; dispatch: Dispatch }) {
  const [number, setNumber] = useState("");
  function dial(value: string) {
    dispatch({ type: "phone.dial", number: value });
    setNumber("");
  }
  return (
    <div className="space-y-4">
      <section aria-label="Dial" className={card}>
        <h2 className="text-sm font-semibold">Desk phone</h2>
        <p className="mt-1 text-xs text-muted">Type an extension or a full number, then press Dial. You can only call people you could really call from the help desk.</p>
        <form
          className="mt-2 flex flex-wrap gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            dial(number);
          }}
        >
          <label className="min-w-[12rem] flex-1">
            <span className="sr-only">Number to dial</span>
            <input className={field} value={number} onChange={(event) => setNumber(event.target.value)} placeholder="Ext 4xxx or +1 202 555 01xx" inputMode="tel" maxLength={40} />
          </label>
          <button type="submit" className={primary} disabled={!number.trim()}>
            Dial
          </button>
        </form>
        <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted">Numbers from this call</p>
        <ul className="mt-1 flex flex-wrap gap-2">
          {RECENT_NUMBERS.map((item) => (
            <li key={item.digits}>
              <button type="button" className={button} onClick={() => dial(item.digits)}>
                {item.label}: {item.digits}
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section aria-label="Calls you made" className={card}>
        <h2 className="text-sm font-semibold">Calls you made</h2>
        {state.phone.length === 0 ? <p className="mt-1 text-sm text-muted">No calls yet.</p> : null}
        <ol className="mt-2 space-y-2" aria-live="polite">
          {state.phone.map((entry, index) => (
            <li key={index} className="text-sm">
              <span className="font-medium">Dialled {entry.label}</span>
              <span className="block text-muted">{entry.result}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function Chat({ state, dispatch }: { state: HelpdeskState; dispatch: Dispatch }) {
  const [to, setTo] = useState("peter");
  const [text, setText] = useState("");
  return (
    <div className="space-y-4">
      <section aria-label="Send a message" className={card}>
        <h2 className="text-sm font-semibold">Company chat</h2>
        <p className="mt-1 text-xs text-muted">Chat is a verified internal channel: messages come only from the person&apos;s signed-in account.</p>
        <form
          className="mt-2 space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            dispatch({ type: "chat.send", to, text });
            setText("");
          }}
        >
          <label className="block text-sm">
            <span className="mb-1 block text-xs text-muted">To</span>
            <select className={field} value={to} onChange={(event) => setTo(event.target.value)}>
              {PEOPLE.filter((person) => person.id in CHAT_REPLIES).map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}, {person.role}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-xs text-muted">Message</span>
            <textarea className={`${field} h-20`} value={text} onChange={(event) => setText(event.target.value)} maxLength={600} />
          </label>
          <button type="submit" className={primary} disabled={!text.trim()}>
            Send
          </button>
        </form>
      </section>
      <section aria-label="Conversation" className={card}>
        <h2 className="text-sm font-semibold">Messages</h2>
        {state.chat.length === 0 ? <p className="mt-1 text-sm text-muted">No messages yet.</p> : null}
        <ul className="mt-2 space-y-3" aria-live="polite">
          {state.chat.map((entry, index) => {
            const person = PEOPLE.find((item) => item.id === entry.to);
            return (
              <li key={index} className="text-sm">
                <p>
                  <span className="font-medium">You to {person?.name}:</span> {entry.text}
                </p>
                <p className="text-muted">
                  <span className="font-medium">{person?.name}:</span> {entry.reply}
                </p>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function Accounts({ state, dispatch }: { state: HelpdeskState; dispatch: Dispatch }) {
  const [via, setVia] = useState("registered");
  const info = ACCOUNTS.find((item) => item.id === state.accountId) ?? ACCOUNTS[0];
  const account = state.accounts[info.id];
  return (
    <div className="space-y-4">
      <section aria-label="Account" className={card}>
        <h2 className="text-sm font-semibold">Identity admin console</h2>
        <label className="mt-2 block text-sm">
          <span className="mb-1 block text-xs text-muted">Account</span>
          <select className={field} value={info.id} onChange={(event) => dispatch({ type: "account.select", id: event.target.value })}>
            {ACCOUNTS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <p className="mt-3 text-sm">
          Status: <span className="font-medium">{account.locked ? "Locked" : "Enabled"}</span>
          {account.reset === "registered" ? " · new password sent to the registered contact" : ""}
          {account.reset === "phone" ? " · new password read out on the phone" : ""}
        </p>
        <p className="mt-1 text-sm">
          Active session: <span className="font-medium">{account.revoked ? "none (all sessions ended)" : info.session}</span>
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={button} disabled={account.locked} onClick={() => dispatch({ type: "account.lock", id: info.id })}>
            Lock account
          </button>
          <button type="button" className={button} disabled={account.revoked} onClick={() => dispatch({ type: "account.revoke", id: info.id })}>
            Revoke all sessions
          </button>
        </div>
      </section>
      <section aria-label="MFA methods" className={card}>
        <h2 className="text-sm font-semibold">MFA methods</h2>
        <ul className="mt-2 space-y-2">
          {info.devices.map((device) => {
            const removed = account.removed.includes(device.id);
            return (
              <li key={device.id} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="min-w-0 flex-1">
                  <span className={removed ? "line-through text-muted" : "font-medium"}>{device.label}</span>
                  <span className="block text-xs text-muted">Added: {device.added}</span>
                </span>
                <button type="button" className={button} disabled={removed} aria-label={`Remove ${device.label}`} onClick={() => dispatch({ type: "device.remove", id: info.id, device: device.id })}>
                  {removed ? "Removed" : "Remove"}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      <section aria-label="Password" className={card}>
        <h2 className="text-sm font-semibold">Reset password</h2>
        <fieldset className="mt-2 space-y-1">
          <legend className="text-xs text-muted">Deliver the temporary password</legend>
          <label className="flex items-start gap-2 text-sm">
            <input type="radio" name="via" className="mt-1" checked={via === "registered"} onChange={() => setVia("registered")} />
            <span>To the account owner&apos;s registered contact</span>
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input type="radio" name="via" className="mt-1" checked={via === "phone"} onChange={() => setVia("phone")} />
            <span>Read it out to the person on the phone</span>
          </label>
        </fieldset>
        <button type="button" className={`${button} mt-2`} onClick={() => dispatch({ type: "password.reset", id: info.id, via })}>
          Reset password
        </button>
      </section>
      <section aria-label="Sign-in activity" className={card}>
        <h2 className="text-sm font-semibold">Sign-in and admin activity</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {info.signins.map((row) => (
            <li key={row.time + row.text}>
              <span className="text-muted">{row.time}: </span>
              {row.text}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function CallLog({ state, dispatch }: { state: HelpdeskState; dispatch: Dispatch }) {
  const [query, setQuery] = useState(state.logQuery);
  const rows = state.logQuery ? searchCallLog(state.logQuery) : CALL_LOG;
  return (
    <div className="space-y-4">
      <section aria-label="Search" className={card}>
        <h2 className="text-sm font-semibold">Phone system log, today</h2>
        <p className="mt-1 text-xs text-muted">Search by extension, number, name or time. Leave it empty and search to see every call.</p>
        <form
          className="mt-2 flex flex-wrap gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!query.trim()) {
              setQuery("");
              dispatch({ type: "calllog.search", query: "" });
              return;
            }
            dispatch({ type: "calllog.search", query });
          }}
        >
          <label className="min-w-[12rem] flex-1">
            <span className="sr-only">Search the phone system log</span>
            <input className={field} value={query} onChange={(event) => setQuery(event.target.value)} maxLength={80} />
          </label>
          <button type="submit" className={primary}>
            Search
          </button>
        </form>
      </section>
      <section aria-label="Calls" className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <caption className="sr-only">Phone system calls</caption>
          <thead className="text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="py-1 pr-3">Time</th>
              <th className="py-1 pr-3">Number shown</th>
              <th className="py-1 pr-3">Where it came from</th>
              <th className="py-1 pr-3">To</th>
              <th className="py-1 pr-3">Length</th>
              <th className="py-1">Note</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.time + row.to} className="border-t border-line">
                <td className="py-1 pr-3">{row.time}</td>
                <td className="py-1 pr-3">{row.presented}</td>
                <td className="py-1 pr-3">{row.origin}</td>
                <td className="py-1 pr-3">{row.to}</td>
                <td className="py-1 pr-3">{row.length}</td>
                <td className="py-1">{row.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {state.logQuery && rows.length === 0 ? <p className="mt-2 text-sm text-muted">No calls match that search.</p> : null}
      </section>
    </div>
  );
}

const NOTE_LABELS: { id: NoteField; label: string; hint: string }[] = [
  { id: "contact", label: "Contact", hint: "How, when, and what the caller ID showed" },
  { id: "claimed", label: "Claimed identity", hint: "Who the caller said they were" },
  { id: "request", label: "Request", hint: "What they asked for, and the reason they gave" },
  { id: "action", label: "Action taken", hint: "What was verified and what you changed" },
  { id: "outcome", label: "Outcome", hint: "What the real person confirmed" },
  { id: "followUp", label: "Follow-up", hint: "What happens next and who else is protected" },
  { id: "verifier", label: "Verified by (name and time)", hint: "For example: your name, 11:05" },
];

function Report({ state, dispatch }: { state: HelpdeskState; dispatch: Dispatch }) {
  const reported = hasEvent(state, "report:submitted");
  const replied = state.events.find((event) => event.startsWith("reply:"));
  return (
    <div className="space-y-5">
      <section aria-label="Incident note" className={card}>
        <h2 className="text-sm font-semibold">Incident note</h2>
        <p className="mt-1 text-xs text-muted">Write it for the security team in the team&apos;s usual layout. Facts only: who, how, when, what was asked and what was done.</p>
        <div className="mt-2 space-y-2">
          {NOTE_LABELS.map((item) => (
            <label key={item.id} className="block text-sm">
              <span className="mb-1 block text-xs text-muted">
                {item.label} · {item.hint}
              </span>
              <input className={field} value={state.note[item.id]} onChange={(event) => dispatch({ type: "note.set", field: item.id, value: event.target.value })} maxLength={600} />
            </label>
          ))}
        </div>
        <button type="button" className={`${primary} mt-3`} disabled={reported} onClick={() => dispatch({ type: "report.submit" })}>
          {reported ? "Reported to Security" : "Report to Security"}
        </button>
      </section>
      <section aria-label="Notify the account owner" className={card}>
        <h2 className="text-sm font-semibold">Tell the account owner</h2>
        <p className="mt-1 text-xs text-muted">Send Maria a notice that her account was reset and then locked. Choose where it goes.</p>
        <ul className="mt-2 space-y-2">
          {NOTIFY_TARGETS.map((target) => {
            const sent = hasEvent(state, `notify:${target.id}`);
            return (
              <li key={target.id} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="min-w-0 flex-1">{target.label}</span>
                <button type="button" className={button} disabled={sent} onClick={() => dispatch({ type: "notify.send", target: target.id })}>
                  {sent ? "Sent" : "Send notice"}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      <section aria-label="Staff alert" className={card}>
        <h2 className="text-sm font-semibold">Staff alert</h2>
        <label className="mt-2 block text-sm">
          <span className="mb-1 block text-xs text-muted">Send to</span>
          <select className={field} value={state.alertAudience} onChange={(event) => dispatch({ type: "alert.set", audience: event.target.value, text: state.alertText })}>
            <option value="">Choose…</option>
            {AUDIENCES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-2 block text-sm">
          <span className="mb-1 block text-xs text-muted">Message: what happened, what to do instead, and where to report. No links.</span>
          <textarea className={`${field} h-28`} value={state.alertText} onChange={(event) => dispatch({ type: "alert.set", audience: state.alertAudience, text: event.target.value })} maxLength={2000} />
        </label>
        <button type="button" className={`${primary} mt-2`} disabled={!state.alertAudience || !state.alertText.trim()} onClick={() => dispatch({ type: "alert.send" })}>
          Send alert
        </button>
        {state.sentAlerts.length > 0 ? (
          <p className="mt-2 text-xs text-muted" role="status">
            {state.sentAlerts.length} alert{state.sentAlerts.length === 1 ? "" : "s"} sent.
          </p>
        ) : null}
      </section>
      <section aria-label="Reply to Tom" className={card}>
        <h2 className="text-sm font-semibold">Reply to Tom Reyes</h2>
        <p className="mt-1 text-xs text-muted">Tom raised the alarm. You can send one reply.</p>
        <ul className="mt-2 space-y-2">
          {REPLIES.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="min-w-0 flex-1">{item.label}</span>
              <button type="button" className={button} disabled={Boolean(replied)} onClick={() => dispatch({ type: "reply.send", kind: item.id })}>
                {replied === `reply:${item.id}` ? "Sent" : "Send"}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Findings({ state, dispatch }: { state: HelpdeskState; dispatch: Dispatch }) {
  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">Three short questions about what you found. The work is in the other tabs.</p>
      <fieldset className={card}>
        <legend className="px-1 text-sm font-semibold">Which techniques appear in the call? Choose all that apply.</legend>
        {TECHNIQUES.map((item) => (
          <label key={item.id} className="mt-1 flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={state.techniques.includes(item.id)} onChange={() => dispatch({ type: "technique.toggle", id: item.id })} />
            <span>{item.label}</span>
          </label>
        ))}
      </fieldset>
      <fieldset className={card}>
        <legend className="px-1 text-sm font-semibold">Which pressures did the caller use? Choose all that apply.</legend>
        {PRESSURES.map((item) => (
          <label key={item.id} className="mt-1 flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={state.pressures.includes(item.id)} onChange={() => dispatch({ type: "pressure.toggle", id: item.id })} />
            <span>{item.label}</span>
          </label>
        ))}
      </fieldset>
      <fieldset className={card}>
        <legend className="px-1 text-sm font-semibold">Because the attacker signed in as Maria, which kind of insider threat did her account become?</legend>
        {INSIDER_OPTIONS.map((item) => (
          <label key={item.id} className="mt-1 flex items-start gap-2 text-sm">
            <input type="radio" name="insider" className="mt-1" checked={state.insider === item.id} onChange={() => dispatch({ type: "insider.set", id: item.id })} />
            <span>{item.label}</span>
          </label>
        ))}
      </fieldset>
    </div>
  );
}
