"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Circle, RotateCcw } from "lucide-react";
import { lessonHref } from "@/lib/path/data";
import { applyAction, guestReach, staffJoin } from "@/lib/sims/cyber/wifi/engine";
import { createBrowserStore } from "@/lib/sims/cyber/wifi/persistence";
import { ALERTS, CLASS_LABELS, COMPANY, PORTS, QUESTIONS, RADIUS_SERVERS, ROGUE_CLIENTS, ROGUE_PORT, SCAN, TARGETS } from "@/lib/sims/cyber/wifi/scenario";
import { WIFI_TABS } from "@/lib/sims/cyber/wifi/types";
import type { ApClass, WifiAction, WifiProject, WifiState, WifiTab } from "@/lib/sims/cyber/wifi/types";
import { Mascot } from "@/components/brand/mascot";
import { whenProgressReady } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

const store = createBrowserStore();

const TAB_LABELS: Record<WifiTab, string> = { ssids: "Staff SSID", radius: "802.1X and RADIUS", scan: "Radio scan", guest: "Guest network", alerts: "Detection and alerts", check: "Final check" };

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";

type Dispatch = (action: WifiAction) => void;

export function WifiWorkbench({ definition, title, eyebrow, backHref }: { definition: WifiProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<WifiState>(() => definition.initial());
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
    (action: WifiAction) => {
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
    const next = WIFI_TABS[(index + move + WIFI_TABS.length) % WIFI_TABS.length];
    dispatch({ type: "tab.open", tab: next });
    document.getElementById(`wifi-tab-${next}`)?.focus();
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
          <div role="tablist" aria-label="Wireless controller workspace" className="flex flex-wrap gap-1 border-b border-line px-3 pt-2">
            {WIFI_TABS.map((tab, index) => (
              <button
                key={tab}
                id={`wifi-tab-${tab}`}
                type="button"
                role="tab"
                aria-selected={state.tab === tab}
                aria-controls="wifi-panel"
                tabIndex={state.tab === tab ? 0 : -1}
                onClick={() => dispatch({ type: "tab.open", tab })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tab === tab ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {TAB_LABELS[tab]}
              </button>
            ))}
          </div>
          <div id="wifi-panel" role="tabpanel" aria-labelledby={`wifi-tab-${state.tab}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded ? <RecordTasks project={definition.slug} done={definition.tasks.filter((task) => task.check(state)).length} total={definition.tasks.length} complete={state.completedAt !== null} /> : null}
            {loaded && state.tab === "ssids" ? <Ssids state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "radius" ? <Radius state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "scan" ? <Scan state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "guest" ? <Guest state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "alerts" ? <Alerts state={state} dispatch={dispatch} /> : null}
            {loaded && state.tab === "check" ? <Check_ state={state} dispatch={dispatch} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Ticket({ definition, state, dispatch }: { definition: WifiProject; state: WifiState; dispatch: Dispatch }) {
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

const modeOptions = [
  { value: "open" as const, label: "Open (no encryption)" },
  { value: "tkip" as const, label: "WPA with TKIP" },
  { value: "wpa2-psk" as const, label: "WPA2-Personal (shared passphrase)" },
  { value: "wpa3-psk" as const, label: "WPA3-Personal (shared passphrase)" },
  { value: "wpa2-ent" as const, label: "WPA2-Enterprise (802.1X)" },
  { value: "wpa3-ent" as const, label: "WPA3-Enterprise (802.1X)" },
];

function Ssids({ state, dispatch }: { state: WifiState; dispatch: Dispatch }) {
  const { staff } = state;
  const join = staffJoin(state);
  return (
    <section aria-label="Staff SSID">
      <h2 className="text-sm font-semibold">Controller: OfficeWiFi, {COMPANY}</h2>
      <p className="mt-1 text-sm text-muted">
        One SSID, VLAN 10, used by every staff laptop and phone. Every managed laptop supports WPA3 and 802.1X, is domain-joined and gets certificates from the internal certificate authority. Choose the strongest mode every device can use, then switch off what is weak.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Select label="Security mode" value={staff.mode} options={modeOptions} onChange={(mode) => dispatch({ type: "staff.set", settings: { mode } })} />
        <Select
          label="Protected Management Frames (PMF)"
          value={staff.pmf}
          options={[
            { value: "off" as const, label: "Disabled" },
            { value: "optional" as const, label: "Optional" },
            { value: "required" as const, label: "Required" },
          ]}
          onChange={(pmf) => dispatch({ type: "staff.set", settings: { pmf } })}
        />
      </div>
      <div className="mt-3">
        <Toggle label="WPS PIN pairing on every AP" checked={staff.wps} onChange={(wps) => dispatch({ type: "staff.set", settings: { wps } })} />
      </div>
      <div className="mt-4 rounded border border-line bg-background p-3" aria-live="polite">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Test: a staff laptop joins OfficeWiFi</h3>
        <p className={`mt-1 text-sm ${join.ok ? "" : "text-danger"}`}>{join.note}</p>
        {join.risk.length ? (
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-danger">
            {join.risk.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        ) : join.ok ? (
          <p className="mt-2 text-sm text-success">No weaknesses found on this join.</p>
        ) : null}
      </div>
    </section>
  );
}

function Radius({ state, dispatch }: { state: WifiState; dispatch: Dispatch }) {
  const { radius, staff } = state;
  return (
    <section aria-label="802.1X and RADIUS">
      <h2 className="text-sm font-semibold">802.1X design for staff Wi-Fi</h2>
      <p className="mt-1 text-sm text-muted">
        The laptop is the supplicant, the access point is the authenticator and the RADIUS server decides. 802.1X only applies to an Enterprise mode: pick WPA3-Enterprise on the Staff SSID tab first.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Select
          label="EAP method"
          value={staff.eap}
          options={[
            { value: "" as const, label: "Not chosen" },
            { value: "peap" as const, label: "PEAP with MSCHAPv2 (username and password)" },
            { value: "ttls" as const, label: "EAP-TTLS" },
            { value: "tls" as const, label: "EAP-TLS (client and server certificates)" },
          ]}
          onChange={(eap) => dispatch({ type: "staff.set", settings: { eap } })}
        />
        <Select
          label="RADIUS shared secret with the APs"
          value={radius.secret}
          options={[
            { value: "same" as const, label: "One secret on every AP, unchanged" },
            { value: "unique" as const, label: "Long random secret per AP group" },
          ]}
          onChange={(secret) => dispatch({ type: "radius.set", settings: { secret } })}
        />
      </div>
      <fieldset className="mt-4 rounded border border-line bg-background p-3">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">RADIUS servers the APs use</legend>
        <div className="space-y-1">
          {RADIUS_SERVERS.map((server) => (
            <Toggle key={server.id} label={server.label} checked={radius.servers.includes(server.id)} onChange={(value) => dispatch({ type: "radius.server", id: server.id, value })} />
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-3 rounded border border-line bg-background p-3">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">Wireless policy pushed to laptops (Group Policy)</legend>
        <div className="space-y-1">
          <Toggle label="Name the trusted CA and the RADIUS server name, so laptops validate the server certificate" checked={radius.validate} onChange={(validate) => dispatch({ type: "radius.set", settings: { validate } })} />
          <Toggle label="Let users accept any server certificate if a prompt appears" checked={radius.acceptAny} onChange={(acceptAny) => dispatch({ type: "radius.set", settings: { acceptAny } })} />
          <Toggle label="Send RADIUS logs to the SIEM" checked={radius.logs} onChange={(logs) => dispatch({ type: "radius.set", settings: { logs } })} />
        </div>
      </fieldset>
      <div className="mt-4 rounded border border-line bg-background p-3" aria-live="polite">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Test: a staff laptop logs in</h3>
        <JoinResult state={state} />
      </div>
    </section>
  );
}

function JoinResult({ state }: { state: WifiState }) {
  const join = staffJoin(state);
  return (
    <>
      <p className={`mt-1 text-sm ${join.ok ? "" : "text-danger"}`}>{join.note}</p>
      {join.risk.length ? (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-danger">
          {join.risk.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : join.ok ? (
        <p className="mt-2 text-sm text-success">No weaknesses found on this login.</p>
      ) : null}
    </>
  );
}

const classOptions: { value: ApClass; label: string }[] = [
  { value: "", label: "Choose a classification" },
  { value: "approved", label: CLASS_LABELS.approved },
  { value: "twin", label: CLASS_LABELS.twin },
  { value: "rogue", label: CLASS_LABELS.rogue },
  { value: "neighbour", label: CLASS_LABELS.neighbour },
];

function Scan({ state, dispatch }: { state: WifiState; dispatch: Dispatch }) {
  const { response } = state;
  const rogueClassified = state.classes[SCAN[2].bssid] === "rogue";
  return (
    <section aria-label="Radio scan">
      <h2 className="text-sm font-semibold">Controller scan of the building</h2>
      <p className="mt-1 text-sm text-muted">Compare each access point with the approved inventory (only 00:00:5E:00:53:11 is approved) and what the switches see on the wired side.</p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <caption className="sr-only">Access points seen by the controller</caption>
          <thead>
            <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
              <th scope="col" className="py-1 pr-2">BSSID</th>
              <th scope="col" className="py-1 pr-2">SSID</th>
              <th scope="col" className="py-1 pr-2">Ch</th>
              <th scope="col" className="py-1 pr-2">Signal</th>
              <th scope="col" className="py-1 pr-2">Approved</th>
              <th scope="col" className="py-1 pr-2">Wired side</th>
              <th scope="col" className="py-1">Your call</th>
            </tr>
          </thead>
          <tbody>
            {SCAN.map((row) => (
              <tr key={row.bssid} className="border-b border-line align-top">
                <td className="py-1 pr-2 font-mono text-xs">{row.bssid}</td>
                <td className="py-1 pr-2">{row.ssid}</td>
                <td className="py-1 pr-2">{row.channel}</td>
                <td className="py-1 pr-2">{row.signal}</td>
                <td className="py-1 pr-2">{row.approved ? "Yes" : "No"}</td>
                <td className="py-1 pr-2">{row.wired}</td>
                <td className="py-1">
                  <select aria-label={`Classification of ${row.bssid}`} className={field} value={state.classes[row.bssid] ?? ""} onChange={(event) => dispatch({ type: "scan.classify", bssid: row.bssid, value: event.target.value as ApClass })}>
                    {classOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3 className="mt-5 text-sm font-semibold">Respond to the unapproved device on the wired network</h3>
      <p className="mt-1 text-sm text-muted">
        {rogueClassified ? "Work in order: lock the port, find and remove the device, then review who connected to it." : "Classify Meet-Room-Net first, then respond."} Shut only the port that carries the rogue device; the others must stay up.
      </p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[32rem] text-left text-sm">
          <caption className="sr-only">Switch MAC address table</caption>
          <thead>
            <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
              <th scope="col" className="py-1 pr-2">Port</th>
              <th scope="col" className="py-1 pr-2">MAC address</th>
              <th scope="col" className="py-1 pr-2">Device</th>
              <th scope="col" className="py-1">State</th>
            </tr>
          </thead>
          <tbody>
            {PORTS.map((item) => {
              const shut = response.shut.includes(item.port);
              return (
                <tr key={item.port} className="border-b border-line align-top">
                  <td className="py-1 pr-2 font-mono text-xs">{item.port}</td>
                  <td className="py-1 pr-2 font-mono text-xs">{item.mac}</td>
                  <td className="py-1 pr-2">{item.device}</td>
                  <td className="py-1">
                    <button type="button" className={button} aria-label={`${shut ? "Bring up" : "Shut down"} port ${item.port}`} onClick={() => dispatch({ type: "port.shut", port: item.port, value: !shut })}>
                      {shut ? "Shut down: bring up" : "Up: shut down"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" className={button} disabled={!response.shut.includes(ROGUE_PORT) || response.removed} onClick={() => dispatch({ type: "rogue.remove" })}>
          Send security to remove the device from the meeting room
        </button>
        <p className="text-sm" role="status">
          {response.removed ? "Device found behind the meeting-room wall port and removed." : response.shut.includes(ROGUE_PORT) ? "Port locked. The device is still in the room." : "Port not locked yet."}
        </p>
      </div>
      {response.removed ? (
        <fieldset className="mt-3 rounded border border-line bg-background p-3">
          <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">Review: who connected to it? Reset credentials for them</legend>
          <div className="space-y-1">
            {ROGUE_CLIENTS.map((client) => (
              <Toggle key={client.id} label={client.label} checked={response.reset.includes(client.id)} onChange={(value) => dispatch({ type: "rogue.reset", user: client.id, value })} />
            ))}
          </div>
        </fieldset>
      ) : null}
    </section>
  );
}

function Guest({ state, dispatch }: { state: WifiState; dispatch: Dispatch }) {
  const guest = state.guest;
  const set = (settings: Partial<WifiState["guest"]>) => dispatch({ type: "guest.set", settings });
  const reach = guestReach(state);
  const allow = [
    { value: "allow" as const, label: "Allow" },
    { value: "deny" as const, label: "Deny" },
  ];
  return (
    <section aria-label="Guest network">
      <h2 className="text-sm font-semibold">Guest-WiFi</h2>
      <p className="mt-1 text-sm text-muted">Visitors need the internet, not the organisation. Separation comes from the VLAN and the firewall, not from the SSID name. Documentation range 198.51.100.0/24 is planned for guests.</p>
      <div className="mt-3">
        <Toggle label="Broadcast the Guest-WiFi SSID" checked={guest.created} onChange={(created) => set({ created })} />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Select label="VLAN" value={guest.vlan} options={[{ value: 10 as const, label: "VLAN 10 (staff network)" }, { value: 30 as const, label: "VLAN 30 (guest)" }]} onChange={(vlan) => set({ vlan })} />
        <Select label="IP range" value={guest.subnet} options={[{ value: "" as const, label: "None" }, { value: "198.51.100.0/24" as const, label: "198.51.100.0/24" }, { value: "192.0.2.0/24" as const, label: "192.0.2.0/24 (the office range)" }]} onChange={(subnet) => set({ subnet })} />
        <Select label="Access" value={guest.security} options={[{ value: "open" as const, label: "Open, no password" }, { value: "voucher" as const, label: "Voucher or passphrase that changes regularly, with a captive portal" }]} onChange={(security) => set({ security })} />
        <Select label="Session limit" value={guest.sessionHours} options={[{ value: 0 as const, label: "No limit" }, { value: 4 as const, label: "4 hours" }, { value: 24 as const, label: "24 hours" }]} onChange={(sessionHours) => set({ sessionHours })} />
      </div>
      <div className="mt-3">
        <Toggle label="Client isolation: guest devices cannot talk to each other" checked={guest.isolation} onChange={(isolation) => set({ isolation })} />
      </div>
      <fieldset className="mt-3 rounded border border-line bg-background p-3">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">Firewall rules for the guest network</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          <Select label="Guest to the internet" value={guest.internet} options={allow} onChange={(internet) => set({ internet })} />
          <Select label="Guest to internal ranges, printers and file shares" value={guest.internal} options={allow} onChange={(internal) => set({ internal })} />
          <Select label="Guest to AP and switch management" value={guest.mgmt} options={allow} onChange={(mgmt) => set({ mgmt })} />
        </div>
      </fieldset>
      <div className="mt-4 rounded border border-line bg-background p-3" aria-live="polite">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Test from a guest device</h3>
        <ul className="mt-2 space-y-1 text-sm">
          {TARGETS.map((target) => {
            const result = reach.find((item) => item.id === target.id)!;
            const good = target.kind === "internet" ? result.ok : !result.ok;
            return (
              <li key={target.id} className={good ? "text-success" : "text-danger"}>
                {target.label}: {result.ok ? "reachable" : "blocked"} ({result.why})
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function Alerts({ state, dispatch }: { state: WifiState; dispatch: Dispatch }) {
  const settings = state.alerts;
  const set = (patch: Partial<Omit<WifiState["alerts"], "alerts">>) => dispatch({ type: "alerts.set", settings: patch });
  return (
    <section aria-label="Detection and alerts">
      <h2 className="text-sm font-semibold">Keep watching for rogue and look-alike access points</h2>
      <p className="mt-1 text-sm text-muted">Pick the detection sources and SIEM alerts worth having. Switch on what finds problems and leave off what only adds noise or false comfort.</p>
      <fieldset className="mt-3 rounded border border-line bg-background p-3">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">Detection and hardening options</legend>
        <div className="space-y-1">
          <Toggle label="Wireless intrusion prevention (WIPS) sensors that scan every channel" checked={settings.wips} onChange={(wips) => set({ wips })} />
          <Toggle label="Controller report of access points it sees that are not its own" checked={settings.rogueReport} onChange={(rogueReport) => set({ rogueReport })} />
          <Toggle label="Wired-side checks: unknown devices in switch MAC tables and DHCP logs, and control on unused wall ports" checked={settings.wiredChecks} onChange={(wiredChecks) => set({ wiredChecks })} />
          <Toggle label="Hide the SSID so outsiders cannot find the network" checked={settings.hideSsid} onChange={(hideSsid) => set({ hideSsid })} />
          <Toggle label="Use a MAC address allow list as the main protection" checked={settings.macFilter} onChange={(macFilter) => set({ macFilter })} />
        </div>
      </fieldset>
      <fieldset className="mt-3 rounded border border-line bg-background p-3">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">Raise these as SIEM alerts</legend>
        <div className="space-y-1">
          {ALERTS.map((alert) => (
            <Toggle key={alert.id} label={alert.label} checked={settings.alerts.includes(alert.id)} onChange={(value) => dispatch({ type: "alerts.rule", id: alert.id, value })} />
          ))}
        </div>
      </fieldset>
    </section>
  );
}

function Check_({ state, dispatch }: { state: WifiState; dispatch: Dispatch }) {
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
