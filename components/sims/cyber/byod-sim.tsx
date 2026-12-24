"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Circle, RotateCcw } from "lucide-react";
import { lessonHref } from "@/lib/path/data";
import { accessOf, applyAction, failures, policyText, statusOf, usbResult } from "@/lib/sims/cyber/byod/engine";
import { createBrowserStore } from "@/lib/sims/cyber/byod/persistence";
import { APPS, COMPANY, LOST_PHONE, PHONES, QUESTIONS, USB_DEVICES } from "@/lib/sims/cyber/byod/scenario";
import { BYOD_TABS } from "@/lib/sims/cyber/byod/types";
import type { ByodAction, ByodProject, ByodState, ByodTab, EnrolMode } from "@/lib/sims/cyber/byod/types";
import { Mascot } from "@/components/brand/mascot";
import { whenProgressReady } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

const store = createBrowserStore();

const TAB_LABELS: Record<ByodTab, string> = { devices: "Devices", rules: "Compliance and access", lost: "Lost phone", usb: "USB device control", policy: "Policy", check: "Final check" };

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";

type Dispatch = (action: ByodAction) => void;

export function ByodWorkbench({ definition, title, eyebrow, backHref }: { definition: ByodProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<ByodState>(() => definition.initial());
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
    (action: ByodAction) => {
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
    const next = BYOD_TABS[(index + move + BYOD_TABS.length) % BYOD_TABS.length];
    dispatch({ type: "tab.open", tab: next });
    document.getElementById(`byod-tab-${next}`)?.focus();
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
          <div role="tablist" aria-label="Mobile and removable device workspace" className="flex flex-wrap gap-1 border-b border-line px-3 pt-2">
            {BYOD_TABS.map((tab, index) => (
              <button
                key={tab}
                id={`byod-tab-${tab}`}
                type="button"
                role="tab"
                aria-selected={state.tab === tab}
                aria-controls="byod-panel"
                tabIndex={state.tab === tab ? 0 : -1}
                onClick={() => dispatch({ type: "tab.open", tab })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tab === tab ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {TAB_LABELS[tab]}
              </button>
            ))}
          </div>
          <div id="byod-panel" role="tabpanel" aria-labelledby={`byod-tab-${state.tab}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded ? <RecordTasks project={definition.slug} done={definition.tasks.filter((task) => task.check(state)).length} total={definition.tasks.length} complete={state.completedAt !== null} /> : null}
            {loaded && state.tab === "devices" ? <Devices state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "rules" ? <Rules state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "lost" ? <Lost state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "usb" ? <Usb state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "policy" ? <Policy state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "check" ? <Check_ state={state} dispatch={dispatch} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Ticket({ definition, state, dispatch }: { definition: ByodProject; state: ByodState; dispatch: Dispatch }) {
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

const statusClass = { unmanaged: "text-muted", compliant: "text-success", "non-compliant": "text-danger" } as const;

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

function Devices({ state, dispatch }: { state: ByodState; dispatch: Dispatch }) {
  const enrolled = PHONES.filter((item) => state.enrol[item.id]).length;
  return (
    <section aria-label="Devices">
      <h2 className="text-sm font-semibold">Device inventory: {COMPANY} sales team</h2>
      <p className="mt-1 text-sm text-muted">
        The survey found 12 personal phones, none enrolled, no passcode rule. You cannot lock, check or wipe a phone you do not know about. Enrol each one. These are personal phones, so use personal (BYOD) enrolment, which keeps work and personal data apart; company enrolment is for company-owned phones. {enrolled} of 12 enrolled.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className={button} onClick={() => PHONES.forEach((item) => dispatch({ type: "enrol.set", id: item.id, mode: "byod" }))}>
          Enrol all phones as personal (BYOD)
        </button>
      </div>
      <table className="mt-3 w-full border-collapse text-left text-xs">
        <caption className="sr-only">Phones, their settings, enrolment and status</caption>
        <thead>
          <tr className="border-b border-line text-muted">
            <th scope="col" className="py-1 pr-2">Owner</th>
            <th scope="col" className="py-1 pr-2">Phone</th>
            <th scope="col" className="py-1 pr-2">Passcode</th>
            <th scope="col" className="py-1 pr-2">Encrypted</th>
            <th scope="col" className="py-1 pr-2">Enrolment</th>
            <th scope="col" className="py-1 pr-2">Status</th>
            <th scope="col" className="py-1 pr-2">Email and CRM</th>
          </tr>
        </thead>
        <tbody>
          {PHONES.map((item) => {
            const status = statusOf(state, item);
            const reasons = failures(state, item);
            const access = accessOf(state, item);
            return (
              <tr key={item.id} className="border-b border-line align-top">
                <th scope="row" className="py-1 pr-2 font-normal">{item.owner}</th>
                <td className="py-1 pr-2">{item.platform === "ios" ? "iPhone, iOS" : "Android"} {item.os}{item.rooted ? ", rooted" : ""}</td>
                <td className="py-1 pr-2">{item.passcode === 0 ? "none" : `${item.passcode} digits`}</td>
                <td className="py-1 pr-2">{item.encrypted ? "Yes" : "No"}</td>
                <td className="py-1 pr-2">
                  <label>
                    <span className="sr-only">Enrolment for {item.owner}</span>
                    <select className={field} value={state.enrol[item.id] ?? ""} onChange={(event) => dispatch({ type: "enrol.set", id: item.id, mode: event.target.value as EnrolMode })}>
                      <option value="">Not enrolled</option>
                      <option value="byod">Personal (BYOD)</option>
                      <option value="company">Company-owned</option>
                    </select>
                  </label>
                </td>
                <td className={`py-1 pr-2 ${statusClass[status]}`}>
                  {status === "unmanaged" ? "Unmanaged" : status === "compliant" ? "Compliant" : "Non-compliant"}
                  {reasons.length > 0 && state.enrol[item.id] ? <span className="block text-muted">{status === "compliant" ? "Would fail: " : ""}{reasons.join("; ")}</span> : null}
                </td>
                <td className={`py-1 pr-2 ${access.email && access.crm ? "text-success" : "text-danger"}`}>{access.email && access.crm ? "Allowed" : "Blocked"}<span className="block text-muted">{access.reason}</span></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function Rules({ state, dispatch }: { state: ByodState; dispatch: Dispatch }) {
  const c = state.compliance;
  const a = state.access;
  const set = (settings: Partial<ByodState["compliance"]>) => dispatch({ type: "compliance.set", settings });
  const nonCompliant = PHONES.filter((item) => statusOf(state, item) === "non-compliant");
  return (
    <section aria-label="Compliance and access">
      <h2 className="text-sm font-semibold">Compliance policy</h2>
      <p className="mt-1 text-sm text-muted">The baseline from the lessons: a passcode of at least six digits, encryption on, iOS current minus 1 (current is iOS 18), Android current minus 2 (current is Android 14), and no rooted or jailbroken phones. Rules only count once they are enforced.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Select label="Minimum passcode length" value={c.minPasscode} options={[{ value: 0, label: "No rule" }, { value: 4, label: "4 digits" }, { value: 6, label: "6 digits" }, { value: 8, label: "8 digits" }]} onChange={(value) => set({ minPasscode: value })} />
        <Select label="Minimum iOS version" value={c.minIos} options={[{ value: 0, label: "No rule" }, { value: 16, label: "iOS 16" }, { value: 17, label: "iOS 17" }, { value: 18, label: "iOS 18" }]} onChange={(value) => set({ minIos: value })} />
        <Select label="Minimum Android version" value={c.minAndroid} options={[{ value: 0, label: "No rule" }, { value: 10, label: "Android 10" }, { value: 12, label: "Android 12" }, { value: 13, label: "Android 13" }, { value: 14, label: "Android 14" }]} onChange={(value) => set({ minAndroid: value })} />
      </div>
      <div className="mt-3 space-y-2">
        <Toggle label="Require device encryption" checked={c.requireEncryption} onChange={(value) => set({ requireEncryption: value })} />
        <Toggle label="Block jailbroken or rooted devices" checked={c.blockRooted} onChange={(value) => set({ blockRooted: value })} />
        <Toggle label="Enforce: mark phones that fail as non-compliant (off means the rules are only advice)" checked={c.enforce} onChange={(value) => set({ enforce: value })} />
      </div>
      <p className="mt-3 text-sm" role="status">
        {nonCompliant.length === 0 ? "No phone is marked non-compliant." : `Non-compliant now: ${nonCompliant.map((item) => item.owner).join(", ")}.`}
      </p>
      <h2 className="mt-6 text-sm font-semibold">Conditional access: work email and CRM</h2>
      <div className="mt-2 space-y-2">
        <Toggle label="Turn the rule on" checked={a.enabled} onChange={(value) => dispatch({ type: "access.set", settings: { enabled: value } })} />
        <Toggle label="Require an enrolled device" checked={a.requireEnrolled} onChange={(value) => dispatch({ type: "access.set", settings: { requireEnrolled: value } })} />
        <Toggle label="Require a compliant device" checked={a.requireCompliant} onChange={(value) => dispatch({ type: "access.set", settings: { requireCompliant: value } })} />
      </div>
      <div className="mt-3">
        <Select label="Multi-factor authentication" value={a.mfa} options={[{ value: "none", label: "Not required" }, { value: "sms", label: "SMS codes" }, { value: "app", label: "Authenticator app" }]} onChange={(value) => dispatch({ type: "access.set", settings: { mfa: value } })} />
      </div>
      <fieldset className="mt-3">
        <legend className="text-xs text-muted">Apps the rule protects</legend>
        <div className="mt-1 space-y-2">
          {APPS.map((app) => (
            <Toggle key={app.id} label={app.label} checked={a.apps.includes(app.id)} onChange={(value) => dispatch({ type: "access.app", app: app.id, value })} />
          ))}
        </div>
      </fieldset>
      <p className="mt-3 text-xs text-muted">The Devices tab shows which phones the rule lets in. A phone left out because it fails a rule has to be fixed by its owner or replaced; do not loosen the rule to let it in.</p>
    </section>
  );
}

function Lost({ state, dispatch }: { state: ByodState; dispatch: Dispatch }) {
  const item = PHONES.find((entry) => entry.id === LOST_PHONE)!;
  const mode = state.enrol[LOST_PHONE];
  const lost = state.lost;
  const wipeLabel = { none: "No wipe sent", "selective-pending": "Selective wipe sent, waiting for the phone to check in", "selective-done": "Selective wipe completed: work data removed, personal data untouched", "full-pending": "Full wipe sent, waiting for the phone to check in", "full-done": "Full wipe completed: everything on the phone, including personal photos and messages, is erased" }[lost.wipe];
  return (
    <section aria-label="Lost phone">
      <h2 className="text-sm font-semibold">Lost-phone procedure: {item.owner}</h2>
      <p className="mt-1 text-sm text-muted">Last month Ayo left his phone in a taxi and reported it two days later. This is a drill: he has re-enrolled his phone, and the service desk runs the procedure so the next report takes minutes. Work through the steps in order.</p>
      {!mode ? <p className="mt-3 rounded border border-line bg-background p-3 text-sm">Ayo&apos;s phone is not in the MDM, so it cannot be locked, located or wiped. Enrol it on the Devices tab first.</p> : null}
      <p className="mt-3 text-sm">Enrolled as: <strong>{mode === "byod" ? "Personal (BYOD)" : mode === "company" ? "Company-owned" : "not enrolled"}</strong>. Passcode: {item.passcode} digits. Encrypted: {item.encrypted ? "yes" : "no"}.</p>
      <ol className="mt-3 space-y-3 text-sm">
        <li>
          <p>1. Mark the device Lost{lost.marked ? " (done)" : ""}.</p>
          <button type="button" className={button} disabled={!mode || lost.marked} onClick={() => dispatch({ type: "lost.mark" })}>Mark as lost</button>
        </li>
        <li>
          <p>2. Lock it{lost.locked ? " (done)" : ""}.</p>
          <button type="button" className={button} disabled={!lost.marked || lost.locked} onClick={() => dispatch({ type: "lost.lock" })}>Lock device</button>
        </li>
        <li>
          <p>3. Revoke the user&apos;s sessions, because a lost phone may stay signed in{lost.sessionsRevoked ? " (done)" : ""}.</p>
          <button type="button" className={button} disabled={!lost.marked || lost.sessionsRevoked} onClick={() => dispatch({ type: "lost.revoke" })}>Revoke sessions</button>
        </li>
        <li>
          <p>4. Wipe. {wipeLabel}.</p>
          <div className="mt-1 flex flex-wrap gap-2">
            <button type="button" className={button} disabled={!lost.marked || lost.wipe !== "none"} onClick={() => dispatch({ type: "lost.wipe", kind: "selective" })}>Selective wipe (work data only)</button>
            <button type="button" className={button} disabled={!lost.marked || lost.wipe !== "none"} onClick={() => dispatch({ type: "lost.wipe", kind: "full" })}>Full wipe (erase the whole phone)</button>
            <button type="button" className={button} disabled={!lost.wipe.endsWith("pending")} onClick={() => dispatch({ type: "lost.refresh" })}>Refresh MDM status</button>
          </div>
        </li>
        <li>
          <Select label="5. Incident note: was the phone encrypted? (check the device record above)" value={lost.incident} options={[{ value: "", label: "Choose…" }, { value: "yes", label: "Yes, encrypted" }, { value: "no", label: "No, not encrypted" }, { value: "unchecked", label: "Not checked" }]} onChange={(value) => value && dispatch({ type: "lost.record", value })} />
        </li>
      </ol>
      <div className="mt-4">
        <button type="button" className={button} onClick={() => dispatch({ type: "lost.reset" })}>Reset the drill</button>
      </div>
    </section>
  );
}

function Usb({ state, dispatch }: { state: ByodState; dispatch: Dispatch }) {
  const u = state.usb;
  const set = (settings: Partial<Omit<ByodState["usb"], "approved">>) => dispatch({ type: "usb.set", settings });
  return (
    <section aria-label="USB device control">
      <h2 className="text-sm font-semibold">USB device control</h2>
      <p className="mt-1 text-sm text-muted">Nine personal sticks, none encrypted, are used on client PCs. Control what a company laptop accepts, then check the effect on every device below. Allow devices by serial number, not by type.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Select label="USB storage not on the approved list" value={u.storage} options={[{ value: "allow", label: "Allow" }, { value: "readonly", label: "Read-only" }, { value: "block", label: "Block" }]} onChange={(value) => set({ storage: value })} />
      </div>
      <div className="mt-3 space-y-2">
        <Toggle label="Block keyboards and other input devices that are not approved" checked={u.blockHid} onChange={(value) => set({ blockHid: value })} />
        <Toggle label="Log every connection and file copied" checked={u.logging} onChange={(value) => set({ logging: value })} />
        <Toggle label="Scan any allowed drive before its files open" checked={u.scan} onChange={(value) => set({ scan: value })} />
        <Toggle label="Offer approved cloud storage for sharing price lists" checked={u.cloud} onChange={(value) => set({ cloud: value })} />
        <Toggle label="Offer encrypted loan drives from the service desk" checked={u.loan} onChange={(value) => set({ loan: value })} />
      </div>
      <table className="mt-4 w-full border-collapse text-left text-xs">
        <caption className="sr-only">USB devices, approved list and what happens when each is plugged in</caption>
        <thead>
          <tr className="border-b border-line text-muted">
            <th scope="col" className="py-1 pr-2">Device</th>
            <th scope="col" className="py-1 pr-2">Serial</th>
            <th scope="col" className="py-1 pr-2">Encrypted</th>
            <th scope="col" className="py-1 pr-2">Approved</th>
            <th scope="col" className="py-1 pr-2">When plugged in</th>
          </tr>
        </thead>
        <tbody>
          {USB_DEVICES.map((device) => {
            const result = usbResult(state, device);
            return (
              <tr key={device.id} className="border-b border-line">
                <th scope="row" className="py-1 pr-2 font-normal">{device.label}</th>
                <td className="py-1 pr-2">{device.serial}</td>
                <td className="py-1 pr-2">{device.kind === "hid" ? "n/a" : device.encrypted ? "Yes" : "No"}</td>
                <td className="py-1 pr-2">
                  <label className="flex items-center gap-1">
                    <input type="checkbox" checked={u.approved.includes(device.id)} onChange={(event) => dispatch({ type: "usb.approve", id: device.id, value: event.target.checked })} />
                    <span className="sr-only">Approve {device.label}</span>
                    <span aria-hidden="true">Allow</span>
                  </label>
                </td>
                <td className={`py-1 pr-2 ${result.outcome === "blocked" ? "text-danger" : result.outcome === "read-only" ? "text-muted" : "text-success"}`}>
                  {result.outcome === "blocked" ? "Blocked" : result.outcome === "read-only" ? "Read-only" : "Allowed"}
                  <span className="block text-muted">{result.note}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function Policy({ state, dispatch }: { state: ByodState; dispatch: Dispatch }) {
  const p = state.policy;
  const set = (settings: Partial<Omit<ByodState["policy"], "published">>) => dispatch({ type: "policy.set", settings });
  return (
    <section aria-label="Policy">
      <h2 className="text-sm font-semibold">One-page policy</h2>
      <p className="mt-1 text-sm text-muted">The rules about passcodes, access and USB are written from the controls you set, so the policy is not just advice. Fill in the rest, then publish. If you change a control later, publish again.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Select label="Report a lost phone within" value={p.reportHours} options={[{ value: 0, label: "Choose…" }, { value: 1, label: "One hour" }, { value: 24, label: "24 hours" }, { value: 48, label: "48 hours" }]} onChange={(value) => set({ reportHours: value })} />
        <Select label="Privacy on personal phones" value={p.privacy} options={[{ value: "", label: "Choose…" }, { value: "work-only", label: "Company manages work data only" }, { value: "everything", label: "Company may read everything" }]} onChange={(value) => set({ privacy: value })} />
        <Select label="Review the policy" value={p.reviewMonths} options={[{ value: 0, label: "Choose…" }, { value: 12, label: "Every 12 months" }, { value: 24, label: "Every 24 months" }, { value: 60, label: "Every 5 years" }]} onChange={(value) => set({ reviewMonths: value })} />
        <Select label="Policy owner" value={p.owner} options={[{ value: "", label: "Choose…" }, { value: "it-security", label: "IT Security" }, { value: "sales", label: "Sales" }]} onChange={(value) => set({ owner: value })} />
      </div>
      <div className="mt-3">
        <Toggle label="Give staff an exception route and a no-blame way to report a loss" checked={p.exceptions} onChange={(value) => set({ exceptions: value })} />
      </div>
      <div className="mt-4 rounded border border-line bg-background p-3" aria-label="Policy preview">
        {policyText(state).map((line, index) => (
          <p key={index} className="text-sm">{line}</p>
        ))}
      </div>
      <button type="button" className={`${primary} mt-3`} onClick={() => dispatch({ type: "policy.publish" })}>
        Publish policy
      </button>
      <p className="mt-2 text-xs text-muted" role="status">{p.published ? "Published against the controls as they are now or earlier. Publish again after any control change." : "Not published yet."}</p>
    </section>
  );
}

function Check_({ state, dispatch }: { state: ByodState; dispatch: Dispatch }) {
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
