"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Circle, RotateCcw } from "lucide-react";
import { lessonHref } from "@/lib/path/data";
import { applyAction } from "@/lib/sims/cyber/phish/engine";
import { createBrowserStore } from "@/lib/sims/cyber/phish/persistence";
import {
  BODY_LINES,
  COMPANY,
  ENVELOPE_DOMAIN,
  FORGED_IP,
  KNOWN_NAMES,
  LINK_DOMAIN,
  MAILBOX_RULES,
  OWN_DOMAIN,
  PEOPLE,
  PROXY_LOG,
  RAW_HEADER,
  REAL_URL,
  REPLY_DOMAIN,
  SEARCHES,
  SENDER_IP,
  SHOWN_URL,
  SIGN_IN_LOG,
  SUBJECT,
} from "@/lib/sims/cyber/phish/scenario";
import type { AuthAnswers, HeaderAnswers, PhishAction, PhishProject, PhishState, PhishTool } from "@/lib/sims/cyber/phish/types";
import { whenProgressReady } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

const store = createBrowserStore();

const TOOLS: { id: PhishTool; label: string }[] = [
  { id: "mail", label: "Reported email" },
  { id: "header", label: "Message source" },
  { id: "dns", label: "DNS lookup" },
  { id: "logs", label: "Proxy and account logs" },
  { id: "gateway", label: "Mail gateway" },
  { id: "note", label: "Findings and notice" },
];

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";

type Dispatch = (action: PhishAction) => void;

export function PhishWorkbench({ definition, title, eyebrow, backHref }: { definition: PhishProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<PhishState>(() => definition.initial());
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
    (action: PhishAction) => {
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
    document.getElementById(`phish-tab-${next}`)?.focus();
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
        <p className="text-xs text-muted">HackLynx simulation · not affiliated with any email or security vendor</p>
        <button type="button" className={`${button} inline-flex items-center gap-1`} onClick={() => dispatch({ type: "reset" })}>
          <RotateCcw size={14} aria-hidden="true" /> Start over
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto min-[900px]:flex-row min-[900px]:overflow-hidden">
        <main className="flex min-h-[28rem] min-w-0 flex-1 flex-col">
          <div role="tablist" aria-label="Investigation tools" className="flex flex-wrap gap-1 border-b border-line px-3 pt-2">
            {TOOLS.map((tool, index) => (
              <button
                key={tool.id}
                id={`phish-tab-${tool.id}`}
                type="button"
                role="tab"
                aria-selected={state.tool === tool.id}
                aria-controls="phish-panel"
                tabIndex={state.tool === tool.id ? 0 : -1}
                onClick={() => dispatch({ type: "tool.open", tool: tool.id })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tool === tool.id ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {tool.label}
              </button>
            ))}
          </div>
          <div id="phish-panel" role="tabpanel" aria-labelledby={`phish-tab-${state.tool}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded ? <RecordTasks project={definition.slug} done={definition.tasks.filter((task) => task.check(state)).length} total={definition.tasks.length} complete={state.completedAt !== null} /> : null}
            {loaded && state.tool === "mail" ? <ReportedEmail definition={definition} state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "header" ? <MessageSource state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "dns" ? <DnsLookup state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "logs" ? <Logs definition={definition} state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "gateway" ? <Gateway state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "note" ? <Notice state={state} dispatch={dispatch} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Ticket({ definition, state, dispatch }: { definition: PhishProject; state: PhishState; dispatch: Dispatch }) {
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

function ReportedEmail({ definition, state, dispatch }: { definition: PhishProject; state: PhishState; dispatch: Dispatch }) {
  const [hover, setHover] = useState(false);
  return (
    <div className="space-y-5">
      <section aria-label="Reported email">
        <p className="text-sm text-muted">
          Reported by three {COMPANY} staff. This is the copy in the shared inbox, shown the way a mail client shows it. Nothing here can be opened or run.
        </p>
        <div className="mt-3 rounded border border-line bg-background p-3 text-sm">
          <p>
            <span className="text-muted">From: </span>Payroll Team &lt;payroll@{OWN_DOMAIN}&gt;
          </p>
          <p>
            <span className="text-muted">To: </span>ntaylor@{OWN_DOMAIN}
          </p>
          <p>
            <span className="text-muted">Subject: </span>
            {SUBJECT}
          </p>
          <div className="mt-3 border-t border-line pt-3">
            {BODY_LINES.map((line, index) =>
              line === "[Verify your bank details]" ? (
                <p key={index} className="my-2">
                  <button
                    type="button"
                    className="rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    onClick={() => setHover((value) => !value)}
                    aria-expanded={hover}
                  >
                    Verify your bank details
                  </button>
                </p>
              ) : (
                <p key={index} className="min-h-[1rem]">
                  {line}
                </p>
              ),
            )}
          </div>
        </div>
        <p className="mt-2 text-xs text-muted">The button is safe to inspect here: choosing it shows where it points. It never opens the page.</p>
        {hover ? (
          <dl className="mt-2 grid gap-x-3 gap-y-1 rounded border border-line bg-background p-3 font-mono text-xs sm:grid-cols-[8rem_1fr]" aria-live="polite">
            <dt className="text-muted">Text shown</dt>
            <dd className="break-all">{SHOWN_URL}</dd>
            <dt className="text-muted">Real target</dt>
            <dd className="break-all">{REAL_URL}</dd>
          </dl>
        ) : null}
      </section>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">Signs of phishing</legend>
        <p className="text-xs text-muted">Tick only the signs this message really shows.</p>
        {definition.signs.map((option) => (
          <label key={option.id} className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={state.signs.includes(option.id)} onChange={() => dispatch({ type: "sign.toggle", id: option.id })} />
            <span>{option.label}</span>
          </label>
        ))}
      </fieldset>
    </div>
  );
}

function MessageSource({ state, dispatch }: { state: PhishState; dispatch: Dispatch }) {
  const ips = [SENDER_IP, FORGED_IP, "203.0.113.25"];
  const domains = [ENVELOPE_DOMAIN, OWN_DOMAIN, REPLY_DOMAIN, "example.net", "mailprovider.example"];
  const links = [LINK_DOMAIN, OWN_DOMAIN, "payroll.example.com", ENVELOPE_DOMAIN, "example.net"];
  const pick = (name: keyof HeaderAnswers, label: string, options: string[]) => (
    <label className="text-sm">
      <span className="mb-1 block text-xs text-muted">{label}</span>
      <select className={field} value={state.header[name]} onChange={(event) => dispatch({ type: "header.set", field: name, value: event.target.value })}>
        <option value="">Choose…</option>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
  return (
    <section aria-label="Message source">
      <p className="text-sm text-muted">The full header, as &quot;Show original&quot; displays it. Lines added by your own server are facts; everything else is a claim.</p>
      <pre className="mt-3 overflow-x-auto whitespace-pre rounded border border-line bg-background p-3 font-mono text-xs" tabIndex={0} aria-label="Raw message header">
        {RAW_HEADER}
      </pre>
      <h3 className="mt-5 text-sm font-semibold">What the header shows</h3>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        {pick("connectingIp", "IP address that connected to mail.example.com (your own server's Received line)", ips)}
        {pick("envelopeDomain", "Domain of the Return-Path (envelope sender)", domains)}
        {pick("replyDomain", "Domain replies would go to", domains)}
        {pick("linkDomain", "Domain the button really points to (see the reported email)", links)}
      </div>
    </section>
  );
}

function DnsLookup({ state, dispatch }: { state: PhishState; dispatch: Dispatch }) {
  const [input, setInput] = useState("");
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [state.console.length]);
  const result = (name: keyof AuthAnswers, label: string, options: string[]) => (
    <label className="text-sm">
      <span className="mb-1 block text-xs text-muted">{label}</span>
      <select className={field} value={state.auth[name]} onChange={(event) => dispatch({ type: "auth.set", field: name, value: event.target.value })}>
        <option value="">Choose…</option>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
  return (
    <section aria-label="DNS lookup">
      <p className="text-sm text-muted">
        An isolated analysis workstation. Look up the sender&apos;s records and your own domain&apos;s DMARC policy. Type <code>help</code> for the commands. Names that exist here: {KNOWN_NAMES.join(", ")}.
      </p>
      <div ref={log} role="log" aria-label="Session output" className="mt-3 h-64 overflow-y-auto rounded border border-line bg-terminal p-3 font-mono text-xs text-terminal-foreground">
        {state.console.length === 0 ? <p className="text-terminal-muted">No commands run yet.</p> : null}
        {state.console.map((line, index) => (
          <pre key={index} className={`whitespace-pre-wrap break-all ${line.kind === "input" ? "text-terminal-prompt" : line.kind === "error" ? "text-warning" : ""}`}>
            {line.kind === "input" ? `analyst@lab:~$ ${line.text}` : line.text}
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
          <input className={`${field} font-mono`} value={input} onChange={(event) => setInput(event.target.value)} spellCheck={false} autoComplete="off" placeholder="dig +short TXT example.com" />
        </label>
        <button type="submit" className={primary}>
          Run
        </button>
      </form>
      <h3 className="mt-5 text-sm font-semibold">Authentication results</h3>
      <p className="text-xs text-muted">Read the Authentication-Results line in the source, and the policy from DNS.</p>
      <div className="mt-2 grid gap-3 sm:grid-cols-3">
        {result("spf", "SPF", ["pass", "fail", "softfail", "none"])}
        {result("dkim", "DKIM", ["pass", "fail", "none"])}
        {result("dmarc", "DMARC", ["pass", "fail", "none"])}
        <label className="text-sm">
          <span className="mb-1 block text-xs text-muted">Does the From domain align with a domain that passed?</span>
          <select className={field} value={state.auth.aligned} onChange={(event) => dispatch({ type: "auth.set", field: "aligned", value: event.target.value })}>
            <option value="">Choose…</option>
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs text-muted">DMARC policy ({OWN_DOMAIN}) p=</span>
          <select className={field} value={state.auth.policy} onChange={(event) => dispatch({ type: "auth.set", field: "policy", value: event.target.value })}>
            <option value="">Choose…</option>
            <option value="none">none</option>
            <option value="quarantine">quarantine</option>
            <option value="reject">reject</option>
          </select>
        </label>
      </div>
    </section>
  );
}

function Logs({ definition, state, dispatch }: { definition: PhishProject; state: PhishState; dispatch: Dispatch }) {
  return (
    <div className="space-y-6">
      <section aria-label="Web proxy log">
        <h3 className="text-sm font-semibold">Web proxy log, 15 December 2026, for {LINK_DOMAIN}</h3>
        <p className="mt-1 text-xs text-muted">Every request from staff to the link&apos;s domain, and what the same user did next.</p>
        <table className="mt-2 w-full border-collapse font-mono text-xs">
          <caption className="sr-only">Web proxy log</caption>
          <thead>
            <tr className="text-left text-muted">
              {["Time", "User", "Method", "URL", "Status", "Bytes"].map((head) => (
                <th key={head} className="py-1 pr-3 font-normal">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PROXY_LOG.map((row) => (
              <tr key={row.time} className="border-t border-line align-top">
                <td className="py-1 pr-3">{row.time}</td>
                <td className="pr-3">{row.user}</td>
                <td className="pr-3">{row.method}</td>
                <td className="break-all pr-3">{row.url}</td>
                <td className="pr-3">{row.status}</td>
                <td>{row.bytes}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-muted">A GET loads the page. A POST sends what was typed into it.</p>
      </section>
      <section aria-label="Mailbox rules and sign-ins">
        <h3 className="text-sm font-semibold">Mailbox rules for ntaylor</h3>
        <ul className="mt-1 space-y-1 font-mono text-xs">
          {MAILBOX_RULES.map((rule) => (
            <li key={rule.name}>
              {rule.name} · created {rule.created} · {rule.action}
            </li>
          ))}
        </ul>
        <h3 className="mt-4 text-sm font-semibold">Sign-in log</h3>
        <ul className="mt-1 space-y-1 font-mono text-xs">
          {SIGN_IN_LOG.map((row) => (
            <li key={`${row.time}-${row.user}`}>
              {row.time} · {row.user} · {row.from} · {row.result}
            </li>
          ))}
        </ul>
      </section>
      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">What happened to each person who reported it</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {PEOPLE.map((person) => (
            <label key={person.id} className="text-sm">
              <span className="mb-1 block text-xs text-muted">
                {person.name} ({person.id}), {person.role}
              </span>
              <select className={field} value={state.handling[person.id] ?? ""} onChange={(event) => dispatch({ type: "handling.set", user: person.id, value: event.target.value })}>
                <option value="">Choose…</option>
                <option value="reported">Only reported it</option>
                <option value="clicked">Opened the link, entered nothing</option>
                <option value="submitted">Entered credentials</option>
              </select>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">Actions for the account that entered credentials</legend>
        {definition.accountActions.map((option) => (
          <label key={option.id} className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={state.accountActions.includes(option.id)} onChange={() => dispatch({ type: "account.toggle", id: option.id })} />
            <span>{option.label}</span>
          </label>
        ))}
      </fieldset>
    </div>
  );
}

function Gateway({ state, dispatch }: { state: PhishState; dispatch: Dispatch }) {
  const [kind, setKind] = useState("domain");
  const [value, setValue] = useState("");
  return (
    <div className="space-y-6">
      <section aria-label="Mailbox search and purge">
        <h3 className="text-sm font-semibold">Search all mailboxes, then purge</h3>
        <p className="mt-1 text-xs text-muted">Search first to see how many messages match. A purge removes every match from every mailbox.</p>
        <ul className="mt-2 space-y-3">
          {SEARCHES.map((search) => {
            const searched = state.searched.includes(search.id);
            const purged = state.purged.includes(search.id);
            return (
              <li key={search.id} className="rounded border border-line bg-background p-3 text-sm">
                <p>{search.label}</p>
                {searched ? (
                  <p className="mt-1 text-xs text-muted" role="status">
                    {search.matches.toLocaleString("en-GB")} messages match. {search.genuine > 0 ? `${search.genuine.toLocaleString("en-GB")} of them are genuine mail the business needs.` : "Every one is the reported message."}
                    {purged ? " Purged." : ""}
                  </p>
                ) : null}
                <div className="mt-2 flex gap-2">
                  <button type="button" className={button} onClick={() => dispatch({ type: "search.run", id: search.id })} disabled={searched}>
                    {searched ? "Searched" : "Search"}
                  </button>
                  <button type="button" className={button} onClick={() => dispatch({ type: "purge.run", id: search.id })} disabled={!searched || purged}>
                    {purged ? "Purged" : "Purge matches"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
      <section aria-label="Block list">
        <h3 className="text-sm font-semibold">Block list</h3>
        <form
          className="mt-2 flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            dispatch({ type: "block.add", kind, value });
            setValue("");
          }}
        >
          <label className="text-sm">
            <span className="mb-1 block text-xs text-muted">Type</span>
            <select className={field} value={kind} onChange={(event) => setKind(event.target.value)}>
              <option value="sender">Sender address</option>
              <option value="domain">Domain</option>
              <option value="url">URL (its domain)</option>
              <option value="ip">IP address</option>
            </select>
          </label>
          <label className="min-w-[14rem] flex-1 text-sm">
            <span className="mb-1 block text-xs text-muted">Value</span>
            <input className={`${field} font-mono`} value={value} onChange={(event) => setValue(event.target.value)} spellCheck={false} autoComplete="off" />
          </label>
          <button type="submit" className={primary}>
            Add block
          </button>
        </form>
        {state.blocks.length === 0 ? <p className="mt-2 text-sm text-muted">Nothing is blocked yet.</p> : null}
        <ul className="mt-2 space-y-1">
          {state.blocks.map((entry, index) => (
            <li key={`${entry.kind}-${entry.value}`} className="flex items-center gap-3 font-mono text-xs">
              <span>
                {entry.kind}: {entry.value}
              </span>
              <button type="button" className={button} onClick={() => dispatch({ type: "block.remove", index })}>
                Remove<span className="sr-only"> {entry.kind} {entry.value}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted">Block what belongs to the attacker. Blocking your own domain would stop real payroll mail.</p>
      </section>
    </div>
  );
}

function Notice({ state, dispatch }: { state: PhishState; dispatch: Dispatch }) {
  return (
    <section aria-label="Staff notice" className="space-y-3">
      <p className="text-sm text-muted">Write the warning for all staff: what the message looks like, that it is not from Payroll, what to do and who to call. Do not include a live link.</p>
      <label className="block text-sm">
        <span className="mb-1 block text-xs text-muted">Staff notice</span>
        <textarea className={`${field} h-48`} value={state.note} onChange={(event) => dispatch({ type: "note.set", value: event.target.value })} />
      </label>
    </section>
  );
}
