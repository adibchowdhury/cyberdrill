"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Circle, RotateCcw } from "lucide-react";
import { lessonHref } from "@/lib/path/data";
import { applyAction, fingerprint, HELP, hasIdentityLayer } from "@/lib/sims/cyber/vpn/engine";
import { createBrowserStore } from "@/lib/sims/cyber/vpn/persistence";
import { COMPANY, GATEWAY, GROUPS, LOGGING_SWITCHES, QUESTIONS, RESOURCES, TESTS } from "@/lib/sims/cyber/vpn/scenario";
import { VPN_TABS } from "@/lib/sims/cyber/vpn/types";
import type { GatewaySettings, VpnAction, VpnProject, VpnState, VpnTab } from "@/lib/sims/cyber/vpn/types";
import { Mascot } from "@/components/brand/mascot";
import { whenProgressReady } from "@/lib/progress/account";

const store = createBrowserStore();

const TAB_LABELS: Record<VpnTab, string> = { console: "Console", gateway: "Gateway", access: "Access and blocking", logging: "Logging", test: "Test remote users" };

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";

type Dispatch = (action: VpnAction) => void;

export function VpnWorkbench({ definition, title, eyebrow, backHref }: { definition: VpnProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<VpnState>(() => definition.initial());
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
    (action: VpnAction) => {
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
    const next = VPN_TABS[(index + move + VPN_TABS.length) % VPN_TABS.length];
    dispatch({ type: "tab.open", tab: next });
    document.getElementById(`vpn-tab-${next}`)?.focus();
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
          <div role="tablist" aria-label="Remote access gateway console" className="flex flex-wrap gap-1 border-b border-line px-3 pt-2">
            {VPN_TABS.map((tab, index) => (
              <button
                key={tab}
                id={`vpn-tab-${tab}`}
                type="button"
                role="tab"
                aria-selected={state.tab === tab}
                aria-controls="vpn-panel"
                tabIndex={state.tab === tab ? 0 : -1}
                onClick={() => dispatch({ type: "tab.open", tab })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tab === tab ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {TAB_LABELS[tab]}
              </button>
            ))}
          </div>
          <div id="vpn-panel" role="tabpanel" aria-labelledby={`vpn-tab-${state.tab}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded && state.tab === "console" ? <Console state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "gateway" ? <Gateway state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "access" ? <Access state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "logging" ? <Logging state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "test" ? <Tests state={state} dispatch={dispatch} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Ticket({ definition, state, dispatch }: { definition: VpnProject; state: VpnState; dispatch: Dispatch }) {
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

function Console({ state, dispatch }: { state: VpnState; dispatch: Dispatch }) {
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "end" });
  }, [state.console.length]);
  return (
    <section aria-label="Console">
      <p className="text-sm text-muted">
        You are on the remote access console at {COMPANY}. The VPN gateway answers on {GATEWAY}. Type <code>help</code> to see the commands. Change the design in the other tabs; a scan from outside shows what the internet can now reach.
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
          <input className={`${field} font-mono`} value={text} onChange={(event) => setText(event.target.value)} autoComplete="off" spellCheck={false} placeholder={`nmap -Pn -sT -p 443,1723,8443 ${GATEWAY}`} />
        </label>
        <button type="submit" className={primary}>
          Run
        </button>
      </form>
    </section>
  );
}

function Check1({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (value: boolean) => void; hint?: string }) {
  return (
    <label className="mt-2 flex items-start gap-2 text-sm">
      <input type="checkbox" className="mt-1" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>
        {label}
        {hint ? <span className="block text-xs text-muted">{hint}</span> : null}
      </span>
    </label>
  );
}

function Pick<T extends string>({ label, value, options, onChange, disabled }: { label: string; value: T; options: [T, string][]; onChange: (value: T) => void; disabled?: boolean }) {
  return (
    <label className="mt-3 block text-sm">
      <span className="mb-1 block text-xs text-muted">{label}</span>
      <select className={`${field} sm:max-w-md`} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value as T)}>
        {options.map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

function Gateway({ state, dispatch }: { state: VpnState; dispatch: Dispatch }) {
  const { gw } = state;
  const set = (settings: Partial<GatewaySettings>) => dispatch({ type: "gw.set", settings });
  const bare = !hasIdentityLayer(gw);
  return (
    <section aria-label="Gateway settings">
      <h2 className="text-sm font-semibold">VPN gateway {GATEWAY}</h2>
      <p className="mt-1 text-sm text-muted">Today: IPsec with IKEv1 aggressive mode and one pre-shared key for all staff, PPTP as a fallback for old laptops, one shared user name and password, no multi-factor authentication, firmware not updated since install, and the management page on the same public address. Changes apply at once.</p>

      <h3 className="mt-5 text-sm font-semibold">VPN type and ciphers</h3>
      <Pick label="VPN type" value={gw.protocol} onChange={(protocol) => set({ protocol })} options={[["ikev1-psk", "IPsec IKEv1 aggressive mode with a pre-shared key (current)"], ["ikev2", "IPsec IKEv2 (UDP 500 and 4500)"], ["tls", "TLS VPN (TCP 443)"], ["wireguard", "WireGuard (UDP 51820)"]]} />
      <Check1 label="Also accept PPTP for old laptops" checked={gw.pptp} onChange={(pptp) => set({ pptp })} />
      <Check1 label="Also accept the old IKEv1 aggressive-mode policy alongside the main type" checked={gw.ikev1} onChange={(ikev1) => set({ ikev1 })} />
      <Pick label="Cipher suite" value={gw.cipher} disabled={gw.protocol === "wireguard"} onChange={(cipher) => set({ cipher })} options={[["3des-sha1", "3DES with SHA-1 (current)"], ["aes-cbc-sha1", "AES-CBC with SHA-1"], ["aes-gcm", "AES-GCM"]]} />
      <Pick label="Minimum TLS version" value={gw.minTls} disabled={gw.protocol !== "tls"} onChange={(minTls) => set({ minTls })} options={[["1.0", "TLS 1.0 (current)"], ["1.2", "TLS 1.2"], ["1.3", "TLS 1.3"]]} />
      {bare ? <p className="mt-2 text-xs text-muted">WireGuard fixes its own cryptography, so there is nothing to negotiate. It also has no user login, MFA, group policy or device checks of its own, and this gateway has no identity product in front of it, so the sign-in, MFA and device settings below cannot take effect.</p> : null}

      <h3 className="mt-5 text-sm font-semibold">Publishing and patching</h3>
      <Pick label="Management page" value={gw.mgmt} onChange={(mgmt) => set({ mgmt })} options={[["internet", `Reachable on ${GATEWAY} from the internet (current)`], ["internal", "Reachable from the internal management network only"]]} />
      <Check1 label="Install the vendor's latest firmware update" hint="The firmware is three years old." checked={gw.patched} onChange={(patched) => set({ patched })} />

      <h3 className="mt-5 text-sm font-semibold">Who signs in</h3>
      <Pick label="Sign-in method" value={gw.auth} disabled={bare} onChange={(auth) => set({ auth })} options={[["shared", "One shared user name, password and pre-shared key (current)"], ["directory", "Each person's own directory account (RADIUS or SAML)"], ["directory-cert", "Own directory account plus a certificate on the managed device"]]} />
      <Check1 label="Keep the gateway's built-in admin and test accounts enabled" checked={gw.localAccounts} onChange={(localAccounts) => set({ localAccounts })} />
      <Check1 label="Lock out or rate-limit repeated failed sign-ins" checked={gw.lockout} onChange={(lockout) => set({ lockout })} />

      <h3 className="mt-5 text-sm font-semibold">Multi-factor authentication</h3>
      <Check1 label="Require MFA" checked={gw.mfa} onChange={(mfa) => set({ mfa })} />
      <Pick label="Who must use it" value={gw.mfaScope} disabled={bare} onChange={(mfaScope) => set({ mfaScope })} options={[["admins", "Administrators only"], ["all", "Every remote user"]]} />
      <Pick label="Method" value={gw.mfaMethod} disabled={bare} onChange={(mfaMethod) => set({ mfaMethod })} options={[["sms", "Text-message code"], ["push", "Push approval (tap Approve)"], ["number-match", "Push with number matching"], ["fido2", "FIDO2 security key"]]} />

      <h3 className="mt-5 text-sm font-semibold">Device checks, tunnel and revocation</h3>
      <Pick label="Device health (managed, disk encrypted, patched, endpoint agent running)" value={gw.posture} disabled={bare} onChange={(posture) => set({ posture })} options={[["off", "No device check (current)"], ["login", "Check at sign-in only"], ["continuous", "Check at sign-in and keep checking while connected"]]} />
      <Pick label="Tunnel" value={gw.tunnel} onChange={(tunnel) => set({ tunnel })} options={[["full", "Full tunnel: all of the user's traffic (current)"], ["split", "Split tunnel: only the office ranges"]]} />
      <Pick label="DNS for connected devices" value={gw.dns} onChange={(dns) => set({ dns })} options={[["device", "Whatever the device uses, such as the home router (current)"], ["company", "The company resolver, through the tunnel"]]} />
      <Check1 label="Disabling an account in the directory also ends its active VPN sessions" checked={gw.revoke} onChange={(revoke) => set({ revoke })} />
    </section>
  );
}

function Access({ state, dispatch }: { state: VpnState; dispatch: Dispatch }) {
  const [address, setAddress] = useState("");
  return (
    <section aria-label="Access and blocking">
      <h2 className="text-sm font-semibold">What each group can reach once connected</h2>
      <p className="mt-1 text-sm text-muted">Today every group reaches the whole office network, 192.0.2.0/24, on any port. Tick only what each group&apos;s job needs.</p>
      <div className="mt-3 space-y-3">
        {GROUPS.map((group) => (
          <fieldset key={group.id} className="rounded border border-line bg-background p-3">
            <legend className="px-1 text-sm font-semibold">{group.label}</legend>
            <p className="text-xs text-muted">{group.note}</p>
            <ul className="mt-1">
              {RESOURCES.map((item) => (
                <li key={item.id}>
                  <label className="mt-1 flex items-start gap-2 text-sm">
                    <input type="checkbox" className="mt-1" checked={(state.scope[group.id] ?? []).includes(item.id)} onChange={(event) => dispatch({ type: "scope.set", group: group.id, resource: item.id, value: event.target.checked })} />
                    <span>
                      {item.label} <span className="text-xs text-muted">({item.detail})</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        ))}
      </div>
      <h2 className="mt-6 text-sm font-semibold">Blocked source addresses</h2>
      <p className="mt-1 text-sm text-muted">Addresses listed here cannot reach the gateway at all. Read the sign-in log in the console first. This lab accepts documentation addresses only.</p>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          dispatch({ type: "block.add", address });
          setAddress("");
        }}
      >
        <label className="min-w-0 flex-1 text-sm">
          <span className="sr-only">Address to block</span>
          <input className={`${field} font-mono sm:max-w-xs`} value={address} onChange={(event) => setAddress(event.target.value)} autoComplete="off" spellCheck={false} placeholder="198.51.100.0" />
        </label>
        <button type="submit" className={primary}>
          Block address
        </button>
      </form>
      {state.blocked.length === 0 ? <p className="mt-2 text-xs text-muted">Nothing is blocked.</p> : null}
      <ul className="mt-2 space-y-1">
        {state.blocked.map((item) => (
          <li key={item} className="flex items-center gap-2 text-sm">
            <code>{item}</code>
            <button type="button" className={button} onClick={() => dispatch({ type: "block.remove", address: item })} aria-label={`Unblock ${item}`}>
              Unblock
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Logging({ state, dispatch }: { state: VpnState; dispatch: Dispatch }) {
  return (
    <section aria-label="Logging">
      <h2 className="text-sm font-semibold">Gateway logging and alerts</h2>
      <p className="mt-1 text-sm text-muted">Today the log stays on the gateway for three days and nobody reads it. Choose what each connection records, where it goes and which patterns raise an alert. The connection log your tests write is on the Test tab.</p>
      <ul className="mt-3">
        {LOGGING_SWITCHES.map((item) => (
          <li key={item.id}>
            <Check1 label={item.label} checked={!!state.logging[item.id]} onChange={(value) => dispatch({ type: "logging.set", id: item.id, value })} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Tests({ state, dispatch }: { state: VpnState; dispatch: Dispatch }) {
  const fp = fingerprint(state);
  return (
    <section aria-label="Test remote users">
      <h2 className="text-sm font-semibold">Test connections from remote users</h2>
      <p className="mt-1 text-sm text-muted">Each test sends one simulated person through the gateway as it is configured now. A result goes out of date when you change the design afterwards, so run them again at the end.</p>
      <button type="button" className={`${primary} mt-2`} onClick={() => dispatch({ type: "test.run", id: "all" })}>
        Run all tests
      </button>
      <ul className="mt-3 space-y-3">
        {TESTS.map((item) => {
          const result = state.results[item.id];
          const fresh = result?.fp === fp;
          return (
            <li key={item.id} className="rounded border border-line bg-background p-3">
              <h3 className="text-sm font-semibold">{item.title}</h3>
              <p className="mt-1 text-xs text-muted">{item.story}</p>
              <p className="mt-1 text-xs text-muted">
                Source {item.source}; asks for: {item.wants.join(", ")}.
              </p>
              <button type="button" className={`${button} mt-2`} onClick={() => dispatch({ type: "test.run", id: item.id })} aria-label={`Run test: ${item.title}`}>
                Run test
              </button>
              {result ? (
                <div className="mt-2 text-xs" role="status">
                  <p className={fresh ? (result.ok ? "font-semibold text-success" : "font-semibold text-danger") : "font-semibold text-muted"}>
                    {fresh ? (result.ok ? "Result: as needed" : "Result: not as needed") : "Out of date: the design changed since this ran"}
                  </p>
                  <ul className="mt-1 list-disc pl-5">
                    {result.lines.map((line, index) => (
                      <li key={index}>{line}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      <h2 className="mt-6 text-sm font-semibold">Gateway connection log</h2>
      <div role="log" aria-label="Gateway connection log" className="mt-2 max-h-48 overflow-y-auto rounded border border-line bg-background p-3 font-mono text-xs">
        {state.log.length === 0 ? <p className="text-muted">Empty. Run a test.</p> : state.log.map((line, index) => <pre key={index} className="whitespace-pre-wrap">{line}</pre>)}
      </div>
      <h2 className="mt-6 text-sm font-semibold">Three closing questions</h2>
      <div className="mt-2 space-y-3">
        {QUESTIONS.map((question) => (
          <fieldset key={question.id} className="rounded border border-line bg-background p-3">
            <legend className="px-1 text-sm font-semibold">{question.prompt}</legend>
            {question.options.map((option) => (
              <label key={option.id} className="mt-1 flex items-start gap-2 text-sm">
                <input type="radio" className="mt-1" name={`q-${question.id}`} checked={state.answers[question.id] === option.id} onChange={() => dispatch({ type: "answer.set", question: question.id, value: option.id })} />
                <span>{option.label}</span>
              </label>
            ))}
            {state.answers[question.id] ? <p className={`mt-1 text-xs ${state.answers[question.id] === question.right ? "text-success" : "text-danger"}`} role="status">{state.answers[question.id] === question.right ? "Correct." : `Not quite. See lesson ${question.lesson}.`}</p> : null}
          </fieldset>
        ))}
      </div>
    </section>
  );
}
