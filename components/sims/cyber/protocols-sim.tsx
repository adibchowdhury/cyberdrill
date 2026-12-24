"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Circle, RotateCcw } from "lucide-react";
import { lessonHref } from "@/lib/path/data";
import { applyAction, probes } from "@/lib/sims/cyber/protocols/engine";
import { createBrowserStore } from "@/lib/sims/cyber/protocols/persistence";
import { COMPANY, DNS_CLIENTS, FINDINGS, QUESTIONS, VERDICT_LABELS } from "@/lib/sims/cyber/protocols/scenario";
import { PROTOCOLS_TABS } from "@/lib/sims/cyber/protocols/types";
import type { ProtocolsAction, ProtocolsProject, ProtocolsState, ProtocolsTab, Verdict } from "@/lib/sims/cyber/protocols/types";
import { Mascot } from "@/components/brand/mascot";
import { whenProgressReady } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

const store = createBrowserStore();

const TAB_LABELS: Record<ProtocolsTab, string> = { inventory: "Scan inventory", hosts: "Hosts", web: "Web server", dns: "DNS", check: "Final check" };

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";

type Dispatch = (action: ProtocolsAction) => void;

export function ProtocolsWorkbench({ definition, title, eyebrow, backHref }: { definition: ProtocolsProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<ProtocolsState>(() => definition.initial());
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
    (action: ProtocolsAction) => {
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
    const next = PROTOCOLS_TABS[(index + move + PROTOCOLS_TABS.length) % PROTOCOLS_TABS.length];
    dispatch({ type: "tab.open", tab: next });
    document.getElementById(`protocols-tab-${next}`)?.focus();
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
          <div role="tablist" aria-label="Protocol clean-up workspace" className="flex flex-wrap gap-1 border-b border-line px-3 pt-2">
            {PROTOCOLS_TABS.map((tab, index) => (
              <button
                key={tab}
                id={`protocols-tab-${tab}`}
                type="button"
                role="tab"
                aria-selected={state.tab === tab}
                aria-controls="protocols-panel"
                tabIndex={state.tab === tab ? 0 : -1}
                onClick={() => dispatch({ type: "tab.open", tab })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tab === tab ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {TAB_LABELS[tab]}
              </button>
            ))}
          </div>
          <div id="protocols-panel" role="tabpanel" aria-labelledby={`protocols-tab-${state.tab}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded ? <RecordTasks project={definition.slug} done={definition.tasks.filter((task) => task.check(state)).length} total={definition.tasks.length} complete={state.completedAt !== null} /> : null}
            {loaded && state.tab === "inventory" ? <Inventory state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "hosts" ? <Hosts state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "web" ? <Web state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "dns" ? <Dns state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "check" ? <FinalCheck state={state} dispatch={dispatch} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Ticket({ definition, state, dispatch }: { definition: ProtocolsProject; state: ProtocolsState; dispatch: Dispatch }) {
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

function Select<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-xs text-muted">{label}</span>
      <select className={`${field} sm:max-w-sm`} value={String(value)} onChange={(event) => onChange((typeof value === "number" ? Number(event.target.value) : event.target.value) as T)}>
        {options.map((option) => (
          <option key={String(option.value)} value={String(option.value)}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" className="mt-1" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

function Tests({ state, ids }: { state: ProtocolsState; ids: string[] }) {
  const list = probes(state).filter((probe) => ids.includes(probe.id));
  return (
    <div className="mt-4 rounded border border-line bg-background p-3" aria-live="polite">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Tests: re-scan and user check</h3>
      <ul className="mt-2 space-y-1 text-sm">
        {list.map((probe) => (
          <li key={probe.id} className={probe.ok ? "text-success" : "text-danger"}>
            <span className="font-medium">{probe.label}:</span> {probe.text}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Inventory({ state, dispatch }: { state: ProtocolsState; dispatch: Dispatch }) {
  const options: Verdict[] = ["", "replace", "isolate", "fine"];
  return (
    <section aria-label="Scan inventory">
      <h2 className="text-sm font-semibold">Authorised scan of 192.0.2.0/24, {COMPANY}</h2>
      <p className="mt-1 text-sm text-muted">The inventory comes first. For each finding, read the owner note and decide what it needs: replace it with a secure protocol, isolate it because it cannot be fixed, or leave it because it is not a problem.</p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[44rem] text-left text-sm">
          <caption className="sr-only">Scan findings and owner notes</caption>
          <thead>
            <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
              <th scope="col" className="py-1 pr-2">Host</th>
              <th scope="col" className="py-1 pr-2">Port</th>
              <th scope="col" className="py-1 pr-2">Finding</th>
              <th scope="col" className="py-1 pr-2">Owner note</th>
              <th scope="col" className="py-1">Your call</th>
            </tr>
          </thead>
          <tbody>
            {FINDINGS.map((item) => (
              <tr key={item.id} className="border-b border-line align-top">
                <td className="py-1 pr-2">{item.host}</td>
                <td className="py-1 pr-2 font-mono text-xs">{item.port}</td>
                <td className="py-1 pr-2">{item.finding}</td>
                <td className="py-1 pr-2">{item.note}</td>
                <td className="py-1">
                  <select aria-label={`Decision for ${item.host} ${item.port}`} className={field} value={state.inventory[item.id] ?? ""} onChange={(event) => dispatch({ type: "inventory.set", id: item.id, value: event.target.value as Verdict })}>
                    {options.map((value) => (
                      <option key={value} value={value}>
                        {VERDICT_LABELS[value]}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Hosts({ state, dispatch }: { state: ProtocolsState; dispatch: Dispatch }) {
  const { opsgw, files01, fsold } = state;
  return (
    <section aria-label="Hosts">
      <h2 className="text-sm font-semibold">Change the services on each host</h2>
      <p className="mt-1 text-sm text-muted">Settings change what the host listens on. Turn the replacement on before you turn the old service off, then check the tests.</p>
      <fieldset className="mt-3 rounded border border-line bg-background p-3">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">ops-gw (192.0.2.12): jump box, two admins on Linux laptops</legend>
        <div className="space-y-1">
          <Toggle label="Telnet server (23/tcp)" checked={opsgw.telnet} onChange={(telnet) => dispatch({ type: "opsgw.set", settings: { telnet } })} />
          <Toggle label="SSH server (22/tcp)" checked={opsgw.ssh} onChange={(ssh) => dispatch({ type: "opsgw.set", settings: { ssh } })} />
          <Toggle label="SSH: public key login only (PasswordAuthentication no)" checked={opsgw.keyOnly} onChange={(keyOnly) => dispatch({ type: "opsgw.set", settings: { keyOnly } })} />
          <Toggle label="SSH: allow direct root login (PermitRootLogin yes)" checked={opsgw.rootLogin} onChange={(rootLogin) => dispatch({ type: "opsgw.set", settings: { rootLogin } })} />
        </div>
      </fieldset>
      <Tests state={state} ids={["telnet", "ssh"]} />
      <fieldset className="mt-3 rounded border border-line bg-background p-3">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">files01 (192.0.2.30): nightly supplier upload at 02:00</legend>
        <div className="space-y-1">
          <Toggle label="FTP server (21/tcp)" checked={files01.ftp} onChange={(ftp) => dispatch({ type: "files01.set", settings: { ftp } })} />
          <Toggle label="SFTP account for the supplier (over SSH, 22/tcp, key login, locked to the upload folder)" checked={files01.sftp} onChange={(sftp) => dispatch({ type: "files01.set", settings: { sftp } })} />
        </div>
      </fieldset>
      <Tests state={state} ids={["ftp"]} />
      <fieldset className="mt-3 rounded border border-line bg-background p-3">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">fs-old (192.0.2.40): file server and the third-floor copier</legend>
        <div className="space-y-2">
          <Toggle label="SMBv1 (Set-SmbServerConfiguration -EnableSMB1Protocol)" checked={fsold.smb1} onChange={(smb1) => dispatch({ type: "fsold.set", settings: { smb1 } })} />
          <Select
            label="The copier's scan to folder, which only speaks SMBv1"
            value={fsold.copier}
            options={[
              { value: "" as const, label: "No decision yet" },
              { value: "keep" as const, label: "Leave it as it is" },
              { value: "isolate" as const, label: "Put it on its own VLAN with one scan share, and plan to replace it" },
            ]}
            onChange={(copier) => dispatch({ type: "fsold.set", settings: { copier } })}
          />
        </div>
      </fieldset>
      <Tests state={state} ids={["smb1"]} />
      <fieldset className="mt-3 rounded border border-line bg-background p-3">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">mon01 (192.0.2.60): monitoring server</legend>
        <Select
          label="SNMP on 161/udp"
          value={state.snmp}
          options={[
            { value: "v2c" as const, label: "SNMP v2c with a community string" },
            { value: "v3" as const, label: "SNMPv3 with authentication and encryption" },
            { value: "off" as const, label: "SNMP off" },
          ]}
          onChange={(value) => dispatch({ type: "snmp.set", value })}
        />
      </fieldset>
      <Tests state={state} ids={["snmp"]} />
    </section>
  );
}

function Web({ state, dispatch }: { state: ProtocolsState; dispatch: Dispatch }) {
  const { web } = state;
  const set = (settings: Partial<ProtocolsState["web"]>) => dispatch({ type: "web.set", settings });
  return (
    <section aria-label="Web server">
      <h2 className="text-sm font-semibold">web01 (192.0.2.50): the public site</h2>
      <p className="mt-1 text-sm text-muted">Set the minimum TLS standard and the certificate process the lessons describe.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Select
          label="Port 80"
          value={web.http}
          options={[
            { value: "serve" as const, label: "Serve the site over HTTP" },
            { value: "redirect" as const, label: "Redirect to HTTPS (301)" },
            { value: "closed" as const, label: "Close the port" },
          ]}
          onChange={(http) => set({ http })}
        />
        <Select
          label="Certificate renewal"
          value={web.renewal}
          options={[
            { value: "manual" as const, label: "By hand" },
            { value: "acme" as const, label: "Automatic (ACME)" },
          ]}
          onChange={(renewal) => set({ renewal })}
        />
      </div>
      <fieldset className="mt-3 rounded border border-line bg-background p-3">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">TLS versions accepted on 443/tcp</legend>
        <div className="space-y-1">
          <Toggle label="TLS 1.0" checked={web.tls10} onChange={(tls10) => set({ tls10 })} />
          <Toggle label="TLS 1.1" checked={web.tls11} onChange={(tls11) => set({ tls11 })} />
          <Toggle label="TLS 1.2" checked={web.tls12} onChange={(tls12) => set({ tls12 })} />
          <Toggle label="TLS 1.3" checked={web.tls13} onChange={(tls13) => set({ tls13 })} />
        </div>
      </fieldset>
      <div className="mt-3 space-y-1">
        <Toggle label="Send the Strict-Transport-Security header (HSTS)" checked={web.hsts} onChange={(hsts) => set({ hsts })} />
        <Toggle label="Name a certificate owner and alert them before the certificate expires" checked={web.owner} onChange={(owner) => set({ owner })} />
      </div>
      <Tests state={state} ids={["http", "tls", "hsts", "cert"]} />
    </section>
  );
}

function Dns({ state, dispatch }: { state: ProtocolsState; dispatch: Dispatch }) {
  const { dns } = state;
  const set = (settings: Partial<Omit<ProtocolsState["dns"], "flagged">>) => dispatch({ type: "dns.set", settings });
  return (
    <section aria-label="DNS">
      <h2 className="text-sm font-semibold">Resolver 192.0.2.53: one hour of queries</h2>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <caption className="sr-only">Resolver log by client</caption>
          <thead>
            <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
              <th scope="col" className="py-1 pr-2">Client</th>
              <th scope="col" className="py-1 pr-2">Queries</th>
              <th scope="col" className="py-1 pr-2">Pattern</th>
              <th scope="col" className="py-1">Your call</th>
            </tr>
          </thead>
          <tbody>
            {DNS_CLIENTS.map((client) => (
              <tr key={client.id} className="border-b border-line align-top">
                <td className="py-1 pr-2 font-mono text-xs">{client.id}</td>
                <td className="py-1 pr-2">{client.queries.toLocaleString("en-GB")}</td>
                <td className="py-1 pr-2">{client.pattern}</td>
                <td className="py-1">
                  <select aria-label={`Verdict for ${client.id}`} className={field} value={dns.flagged[client.id] ?? ""} onChange={(event) => dispatch({ type: "dns.flag", client: client.id, value: event.target.value as "" | "investigate" | "normal" })}>
                    <option value="">Choose</option>
                    <option value="investigate">Investigate: looks like DNS tunnelling</option>
                    <option value="normal">Normal</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <fieldset className="mt-3 rounded border border-line bg-background p-3">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">Resolver and firewall settings</legend>
        <div className="space-y-1">
          <Toggle label="Filter known-bad names (threat feed and badzone.example)" checked={dns.filter} onChange={(filter) => set({ filter })} />
          <Toggle label="Answer blocked names with a sinkhole address, 192.0.2.99" checked={dns.sinkhole} onChange={(sinkhole) => set({ sinkhole })} />
          <Toggle label="Log every blocked query to the SIEM" checked={dns.logBlocked} onChange={(logBlocked) => set({ logBlocked })} />
          <Toggle label="Firewall: clients may reach only our resolvers on 53 and 853 (DoT)" checked={dns.egress} onChange={(egress) => set({ egress })} />
        </div>
      </fieldset>
      <Tests state={state} ids={["dns", "egress"]} />
    </section>
  );
}

function FinalCheck({ state, dispatch }: { state: ProtocolsState; dispatch: Dispatch }) {
  return (
    <section aria-label="Final check">
      <h2 className="text-sm font-semibold">Three closing questions</h2>
      <p className="mt-1 text-sm text-muted">Short, and based on what you just did. You can change an answer.</p>
      <div className="mt-3 space-y-4">
        {QUESTIONS.map((question) => {
          const chosen = state.answers[question.id];
          return (
            <fieldset key={question.id} className="rounded border border-line bg-background p-3">
              <legend className="px-1 text-sm font-medium">{question.prompt}</legend>
              <div className="space-y-1">
                {question.options.map((option) => (
                  <label key={option.id} className="flex items-start gap-2 text-sm">
                    <input type="radio" name={`q-${question.id}`} className="mt-1" checked={chosen === option.id} onChange={() => dispatch({ type: "answer.set", id: question.id, value: option.id })} />
                    <span>{option.label}</span>
                  </label>
                ))}
              </div>
              {chosen ? <p className={`mt-2 text-xs ${chosen === question.answer ? "text-success" : "text-danger"}`} role="status">{chosen === question.answer ? "Correct." : "Not quite. Think about the lesson and try again."}</p> : null}
            </fieldset>
          );
        })}
      </div>
    </section>
  );
}
