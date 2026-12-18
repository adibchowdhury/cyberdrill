"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  GATEWAY_WARNING,
  PENDING_NOTE,
  REMOTE_ENABLE_MESSAGE,
  RESTART_CLOSE,
  RESTART_NOTE,
  computerNameError,
  decideIpv4,
  ethernetSummary,
  installActions,
  maskOf,
  needsManagementTools,
  optionalFeatures,
  readRemoteDesktop,
  remoteDesktopActions,
  renameAction,
  resolveConsoleCommand,
  roleDescription,
  roleFeatures,
  runMissing,
} from "@/lib/sim/admin";
import type { Ipv4Draft } from "@/lib/sim/admin";
import type { Action, Adapter, MachineState, SimWindow } from "@/lib/sim/types";
import { OS_BUILD } from "@/lib/sim/types";
import { Dialog, dialogButton, dialogFooter, dialogPrimary } from "./dialog";
import { fillSuggestedMask, OctetBoxes } from "./ip-entry";
import { consoleToLaunch, useSim } from "./sim-context";
import { AdvancedTab, MmcConsole } from "./workstation-windows";

const linkClass = "text-left text-sm text-[#0067c0] underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#0067c0]";
const quietButton = "inline-flex h-8 items-center rounded border border-[#d1d1d1] bg-white px-3 text-sm text-[#1a1a1a] outline-none hover:bg-[#f5f5f5] focus-visible:ring-2 focus-visible:ring-[#0067c0]";
const primaryButton = "inline-flex h-8 items-center rounded bg-[#0067c0] px-3 text-sm font-semibold text-white outline-none hover:bg-[#005a9e] focus-visible:ring-2 focus-visible:ring-[#0067c0] disabled:cursor-default disabled:bg-[#c4c4c4]";
const navButton = "flex w-full items-center px-3 py-2 text-left text-sm outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0067c0]";

const ADAPTER_ITEMS = [
  "Client for Microsoft Networks",
  "File and Printer Sharing for Microsoft Networks",
  "QoS Packet Scheduler",
  "Internet Protocol Version 4 (TCP/IPv4)",
  "Internet Protocol Version 6 (TCP/IPv6)",
  "Link-Layer Topology Discovery Mapper I/O Driver",
  "Link-Layer Topology Discovery Responder",
];

const WIZARD_STEPS = ["Before You Begin", "Installation Type", "Server Selection", "Server Roles", "Features", "Confirmation", "Results"];

const SETTINGS_LINKS = [
  { label: "System", page: "system" },
  { label: "About", page: "about" },
  { label: "Remote Desktop", page: "remote" },
  { label: "Network & internet", page: "network" },
  { label: "Ethernet", page: "ethernet" },
  { label: "Bluetooth & devices", page: "soon" },
  { label: "Personalization", page: "soon" },
  { label: "Apps", page: "soon" },
  { label: "Accounts", page: "soon" },
  { label: "Time & language", page: "soon" },
  { label: "Gaming", page: "soon" },
  { label: "Accessibility", page: "soon" },
  { label: "Privacy & security", page: "soon" },
  { label: "Windows Update", page: "soon" },
];

export function AdminBody({ win }: { win: SimWindow }) {
  const payload = win.payload;
  if (payload.app === "server-manager") return <ServerManager win={win} page={payload.page} />;
  if (payload.app === "roles") return <RolesWizard win={win} />;
  if (payload.app === "network") return <NetworkConnections />;
  if (payload.app === "adapter") return <AdapterWindow view={payload.view} alias={payload.alias} />;
  if (payload.app === "system") return <SystemProperties win={win} tab={payload.tab} />;
  if (payload.app === "settings") return <SettingsApp win={win} page={payload.page} />;
  if (payload.app === "control") return <ControlPanel win={win} page={payload.page} />;
  if (payload.app === "mmc") return <MmcConsole win={win} payload={payload} />;
  return null;
}

export function RunDialog({ onClose }: { onClose: () => void }) {
  const { openLaunch } = useSim();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  return (
    <Dialog title="Run" onClose={onClose}>
      <form
        className="mt-3"
        onSubmit={(event) => {
          event.preventDefault();
          const launch = resolveConsoleCommand(value);
          if (!launch) {
            setError(runMissing(value.trim()));
            return;
          }
          openLaunch(consoleToLaunch(launch));
          onClose();
        }}
      >
        <label className="block text-sm" htmlFor="run-open">Open:</label>
        <input id="run-open" value={value} onChange={(event) => setValue(event.target.value)} className="mt-1 h-8 w-full rounded border border-[#8a8a8a] px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]" autoComplete="off" />
        {error ? <p role="alert" className="mt-2 text-sm">{error}</p> : null}
        <div className={dialogFooter}>
          <button type="submit" className={dialogPrimary}>OK</button>
          <button type="button" className={dialogButton} onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Dialog>
  );
}

function ServerManager({ win, page }: { win: SimWindow; page: "dashboard" | "local" | "servers" | "files" }) {
  const { state, dispatch, openLaunch } = useSim();
  const [menu, setMenu] = useState<null | "manage" | "tools" | "view" | "help">(null);
  const [about, setAbout] = useState(false);
  const fileServer = state.features.some((feature) => feature.name === "FS-FileServer" && feature.installed);
  const pages = [
    ["dashboard", "Dashboard"],
    ["local", "Local Server"],
    ["servers", "All Servers"],
    ...(fileServer ? [["files", "File and Storage Services"] as const] : []),
  ] as const;

  function go(next: "dashboard" | "local" | "servers" | "files") {
    dispatch({ type: "ui.patch", id: win.id, payload: { app: "server-manager", page: next } });
    setMenu(null);
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-white text-[#1a1a1a]" onPointerDown={() => setMenu(null)}>
      <div className="flex h-9 shrink-0 items-center gap-1 border-b border-[#e5e5e5] bg-[#f3f3f3] px-2 text-sm">
        <MenuButton label="Manage" open={menu === "manage"} onOpen={() => setMenu("manage")}>
          <button type="button" className={navButton} onClick={() => openLaunch({ kind: "roles" })}>Add Roles and Features</button>
          <button type="button" className={navButton} onClick={() => openLaunch({ kind: "coming-soon", label: "Remove Roles and Features" })}>Remove Roles and Features (Coming soon)</button>
        </MenuButton>
        <MenuButton label="Tools" open={menu === "tools"} onOpen={() => setMenu("tools")}>
          <button type="button" className={navButton} onClick={() => openLaunch({ kind: "coming-soon", label: "Event Viewer" })}>Event Viewer</button>
          <button type="button" className={navButton} onClick={() => openLaunch({ kind: "coming-soon", label: "Services" })}>Services</button>
          <button type="button" className={navButton} onClick={() => openLaunch({ kind: "coming-soon", label: "Windows Defender Firewall with Advanced Security" })}>Windows Defender Firewall with Advanced Security</button>
        </MenuButton>
        <MenuButton label="View" open={menu === "view"} onOpen={() => setMenu("view")}>
          <button type="button" className={navButton} onClick={() => setMenu(null)}>Refresh</button>
        </MenuButton>
        <MenuButton label="Help" open={menu === "help"} onOpen={() => setMenu("help")}>
          <button type="button" className={navButton} onClick={() => { setAbout(true); setMenu(null); }}>About Server Manager</button>
        </MenuButton>
        {state.pendingHostname ? (
          <span className="ml-auto inline-flex items-center gap-2 rounded bg-[#fff4ce] px-2 py-1 text-xs text-[#6a4b00]">Restart pending</span>
        ) : null}
      </div>
      <div className="flex min-h-0 flex-1">
        <nav className="w-52 shrink-0 border-r border-[#e5e5e5] bg-[#f7f7f7] py-2" aria-label="Server Manager">
          {pages.map(([id, label]) => (
            <button key={id} type="button" className={`${navButton} ${page === id ? "bg-[#cce4f7] font-semibold" : ""}`} aria-current={page === id ? "page" : undefined} onClick={() => go(id)}>
              {label}
            </button>
          ))}
        </nav>
        <div className="min-w-0 flex-1 overflow-auto p-4">
          {page === "dashboard" ? <Dashboard onConfigure={() => go("local")} onRoles={() => openLaunch({ kind: "roles" })} state={state} /> : null}
          {page === "local" ? <LocalServer state={state} onSystem={(tab) => openLaunch({ kind: "system", tab })} onNetwork={() => openLaunch({ kind: "network" })} /> : null}
          {page === "servers" ? <AllServers state={state} /> : null}
          {page === "files" ? <FilesRole state={state} /> : null}
        </div>
      </div>
      {about ? (
        <Dialog title="About Server Manager" onClose={() => setAbout(false)}>
          <p className="mt-3 text-sm">Server Manager helps you configure this local server. {state.osEdition}.</p>
          <div className={dialogFooter}><button type="button" className={dialogPrimary} onClick={() => setAbout(false)}>OK</button></div>
        </Dialog>
      ) : null}
    </div>
  );
}

function MenuButton({ label, open, onOpen, children }: { label: string; open: boolean; onOpen: () => void; children: ReactNode }) {
  return (
    <div className="relative">
      <button type="button" className="rounded px-2 py-1 outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-[#0067c0]" aria-expanded={open} onPointerDown={(event) => event.stopPropagation()} onClick={onOpen}>{label}</button>
      {open ? <div className="absolute top-8 left-0 z-20 min-w-64 border border-[#d8d8d8] bg-white py-1 shadow-lg" onPointerDown={(event) => event.stopPropagation()}>{children}</div> : null}
    </div>
  );
}

function Dashboard({ state, onConfigure, onRoles }: { state: MachineState; onConfigure: () => void; onRoles: () => void }) {
  const roles = state.features.filter((feature) => feature.installed && feature.depth === 0);
  return (
    <div>
      <h2 className="text-xl font-semibold">Welcome to Server Manager</h2>
      <ol className="mt-4 space-y-2 text-sm">
        <li><button type="button" className={linkClass} onClick={onConfigure}>1 Configure this local server</button></li>
        <li><button type="button" className={linkClass} onClick={onRoles}>2 Add roles and features</button></li>
      </ol>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {roles.map((role) => (
          <section key={role.name} className="rounded border border-[#e5e5e5] p-3">
            <h3 className="text-sm font-semibold">{role.displayName}</h3>
            <p className="mt-1 text-xs text-[#3f3f46]">Installed</p>
          </section>
        ))}
      </div>
    </div>
  );
}

function LocalServer({ state, onSystem, onNetwork }: { state: MachineState; onSystem: (tab: "computer" | "remote") => void; onNetwork: () => void }) {
  const adapter = state.adapters[0];
  const remote = readRemoteDesktop(state);
  const volume = state.fs.volumes[0];
  const disk = volume ? `${Math.round(volume.total / 1024 ** 3)} GB` : "";
  const rows: Array<[string, string, (() => void) | null]> = [
    ["Computer name", state.hostname, () => onSystem("computer")],
    ["Workgroup", state.domain, null],
    ["Windows Defender Firewall", "Public: On", null],
    ["Remote management", "Enabled", null],
    ["Remote Desktop", remote.allow ? "Enabled" : "Disabled", () => onSystem("remote")],
    ["NIC Teaming", "Disabled", null],
    ["Ethernet", adapter ? ethernetSummary(adapter) : "", onNetwork],
    ["Operating system version", `${state.osEdition} (${OS_BUILD})`, null],
    ["Hardware information", "Virtual Machine", null],
    ["Processors", "1 processor installed", null],
    ["Installed memory (RAM)", "4.00 GB", null],
    ["Total disk space", disk, null],
  ];
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold tracking-wide">PROPERTIES</h2>
        <button type="button" className={quietButton}>Refresh</button>
      </div>
      <dl className="grid grid-cols-[220px_1fr] gap-x-4 gap-y-2 text-sm">
        {rows.map(([label, value, open]) => (
          <div key={label} className="contents">
            <dt className="text-[#3f3f46]">{label}</dt>
            <dd>{open ? <button type="button" className={linkClass} onClick={open}>{value}</button> : value}</dd>
          </div>
        ))}
      </dl>
      <section>
        <h2 className="text-sm font-semibold tracking-wide">EVENTS</h2>
        <table className="mt-2 w-full text-left text-sm">
          <tbody>
            <tr><td className="py-1">Information</td><td>Server Manager</td><td>Server Manager started</td></tr>
            <tr><td className="py-1">Information</td><td>Service Control Manager</td><td>The Server service entered the running state</td></tr>
            <tr><td className="py-1">Information</td><td>Windows Event Log</td><td>The event log service was started</td></tr>
          </tbody>
        </table>
      </section>
      <section>
        <h2 className="text-sm font-semibold tracking-wide">SERVICES</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {state.services.slice(0, 6).map((service) => <li key={service.name}>{service.displayName} — {service.status}</li>)}
        </ul>
      </section>
      <section>
        <h2 className="text-sm font-semibold tracking-wide">ROLES AND FEATURES</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {state.features.filter((feature) => feature.installed).map((feature) => <li key={feature.name}>{feature.displayName}</li>)}
        </ul>
      </section>
    </div>
  );
}

function AllServers({ state }: { state: MachineState }) {
  const adapter = state.adapters[0];
  return (
    <table className="w-full text-left text-sm">
      <thead><tr className="border-b border-[#e5e5e5]"><th className="py-2 font-semibold">Server name</th><th className="font-semibold">IPv4 address</th><th className="font-semibold">Manageability</th></tr></thead>
      <tbody><tr><td className="py-2">{state.hostname}</td><td>{adapter?.ipv4}</td><td>Online</td></tr></tbody>
    </table>
  );
}

function FilesRole({ state }: { state: MachineState }) {
  const installed = state.features.filter((feature) => feature.installed && feature.name.startsWith("FS-") || (feature.installed && feature.name.startsWith("File")));
  return (
    <div>
      <h2 className="text-lg font-semibold">File and Storage Services</h2>
      <ul className="mt-3 space-y-1 text-sm">{installed.map((feature) => <li key={feature.name}>{feature.displayName}</li>)}</ul>
    </div>
  );
}

function RolesWizard({ win }: { win: SimWindow }) {
  const { state, dispatch, reduced, requestClose } = useSim();
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [described, setDescribed] = useState("FS-FileServer");
  const [prompt, setPrompt] = useState<null | { name: string; display: string }>(null);
  const [includeTools, setIncludeTools] = useState(true);
  const [restart, setRestart] = useState(false);
  const [phase, setPhase] = useState<"form" | "progress" | "done">("form");
  const [wide, setWide] = useState(false);
  const roles = roleFeatures(state);
  const features = optionalFeatures(state);

  useEffect(() => {
    if (phase !== "progress") return;
    const grow = window.setTimeout(() => setWide(true), reduced ? 0 : 30);
    const finish = window.setTimeout(() => setPhase("done"), reduced ? 0 : 3000);
    return () => {
      window.clearTimeout(grow);
      window.clearTimeout(finish);
    };
  }, [phase, reduced]);

  function toggle(name: string, display: string, on: boolean) {
    setDescribed(name);
    if (!on) {
      setSelected((current) => current.filter((item) => item !== name));
      return;
    }
    if (needsManagementTools(name)) {
      setIncludeTools(true);
      setPrompt({ name, display });
      return;
    }
    setSelected((current) => current.includes(name) ? current : [...current, name]);
  }

  function install() {
    const names = includeTools && selected.some((name) => needsManagementTools(name) && name !== "Web-Server") ? [...selected, "RSAT"] : selected;
    for (const action of installActions(names, includeTools)) dispatch(action);
    setStep(6);
    setPhase("progress");
  }

  const showing = phase === "form" ? step : 6;
  return (
    <div className="flex h-full min-h-0 bg-white text-[#1a1a1a]">
      <ol className="w-52 shrink-0 border-r border-[#e5e5e5] bg-[#f7f7f7] py-3 text-sm">
        {WIZARD_STEPS.map((label, index) => (
          <li key={label}>
            <button type="button" className={`${navButton} ${showing === index ? "bg-[#cce4f7] font-semibold" : ""}`} disabled={phase !== "form" || index > step} onClick={() => setStep(index)}>{label}</button>
          </li>
        ))}
      </ol>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-auto p-4">
          {showing === 0 ? <div><h2 className="text-lg font-semibold">Before You Begin</h2><p className="mt-3 text-sm">This wizard installs roles and features on this server. The account installing them needs an administrator password.</p></div> : null}
          {showing === 1 ? (
            <fieldset>
              <legend className="text-lg font-semibold">Installation Type</legend>
              <label className="mt-4 flex items-center gap-2 text-sm"><input type="radio" name="install-type" defaultChecked /> Role-based or feature-based installation</label>
              <label className="mt-2 flex items-center gap-2 text-sm text-[#6b6b6b]"><input type="radio" name="install-type" disabled /> Remote Desktop Services installation (Coming soon)</label>
            </fieldset>
          ) : null}
          {showing === 2 ? (
            <div>
              <h2 className="text-lg font-semibold">Server Selection</h2>
              <table className="mt-3 w-full text-left text-sm">
                <thead><tr className="border-b"><th className="py-1">Server</th><th>IP address</th></tr></thead>
                <tbody><tr><td className="py-2">{state.hostname}</td><td>{state.adapters[0]?.ipv4}</td></tr></tbody>
              </table>
            </div>
          ) : null}
          {showing === 3 ? (
            <div className="flex gap-4">
              <ul className="min-w-0 flex-1 text-sm">
                {roles.map((feature) => (
                  <li key={feature.name} style={{ paddingLeft: feature.depth * 16 }}>
                    <label className="flex items-center gap-2 py-0.5">
                      <input type="checkbox" checked={feature.installed || selected.includes(feature.name)} disabled={feature.installed} onChange={(event) => toggle(feature.name, feature.displayName, event.target.checked)} />
                      <button type="button" className="text-left outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]" onClick={() => setDescribed(feature.name)}>{feature.displayName}{feature.installed ? " (Installed)" : ""}</button>
                    </label>
                  </li>
                ))}
              </ul>
              <p className="w-56 shrink-0 text-sm text-[#3f3f46]">{roleDescription(described)}</p>
            </div>
          ) : null}
          {showing === 4 ? (
            <ul className="text-sm">
              {features.map((feature) => (
                <li key={feature.name}>
                  <label className="flex items-center gap-2 py-0.5">
                    <input type="checkbox" checked={feature.installed || selected.includes(feature.name)} disabled={feature.installed} onChange={(event) => toggle(feature.name, feature.displayName, event.target.checked)} />
                    {feature.displayName}{feature.installed ? " (Installed)" : ""}
                  </label>
                </li>
              ))}
            </ul>
          ) : null}
          {showing === 5 ? (
            <div>
              <h2 className="text-lg font-semibold">Confirmation</h2>
              <ul className="mt-3 list-disc pl-5 text-sm">
                {selected.length === 0 ? <li>No additional roles or features selected</li> : selected.map((name) => <li key={name}>{state.features.find((feature) => feature.name === name)?.displayName ?? name}</li>)}
              </ul>
              <label className="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" checked={restart} onChange={(event) => setRestart(event.target.checked)} /> Restart the destination server automatically if required</label>
            </div>
          ) : null}
          {showing === 6 ? (
            <div>
              <h2 className="text-lg font-semibold">Results</h2>
              <div className="mt-4 h-3 overflow-hidden rounded bg-[#e5e5e5]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={phase === "done" || wide ? 100 : 8}>
                <div className="h-full bg-[#0067c0]" style={{ width: phase === "done" || wide ? "100%" : "8%", transition: reduced ? "none" : "width 3s linear" }} />
              </div>
              {phase === "done" ? <p className="mt-4 text-sm">Installation succeeded on {state.hostname}.</p> : <p className="mt-4 text-sm">Installing...</p>}
            </div>
          ) : null}
        </div>
        <div className="flex justify-end gap-2 border-t border-[#e5e5e5] bg-[#f3f3f3] px-4 py-3">
          <button type="button" className={quietButton} disabled={phase !== "form" || step === 0} onClick={() => setStep((current) => Math.max(0, current - 1))}>Back</button>
          {showing < 5 ? <button type="button" className={primaryButton} onClick={() => setStep((current) => current + 1)}>Next</button> : null}
          {showing === 5 ? <button type="button" className={primaryButton} onClick={install}>Install</button> : null}
          {showing === 6 ? <button type="button" className={primaryButton} disabled={phase !== "done"} onClick={() => requestClose(win.id)}>Close</button> : null}
          {showing < 6 ? <button type="button" className={quietButton} onClick={() => requestClose(win.id)}>Cancel</button> : null}
        </div>
      </div>
      {prompt ? (
        <Dialog title={`Add features that are required for ${prompt.display}?`} onClose={() => setPrompt(null)}>
          <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={includeTools} onChange={(event) => setIncludeTools(event.target.checked)} /> Include management tools (if applicable)</label>
          <div className={dialogFooter}>
            <button type="button" className={dialogPrimary} onClick={() => { setSelected((current) => current.includes(prompt.name) ? current : [...current, prompt.name]); setPrompt(null); }}>Add Features</button>
            <button type="button" className={dialogButton} onClick={() => setPrompt(null)}>Cancel</button>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}

function NetworkConnections() {
  const { openLaunch, state } = useSim();
  const adapter = state.adapters[0];
  if (!adapter) return null;
  return (
    <div className="h-full overflow-auto bg-white p-3 text-[#1a1a1a]">
      <button
        type="button"
        className="flex w-full items-center gap-3 rounded px-2 py-2 text-left text-sm outline-none hover:bg-[#cce4f7] focus-visible:ring-2 focus-visible:ring-[#0067c0]"
        onDoubleClick={() => openLaunch({ kind: "adapter", view: "status", alias: adapter.alias })}
      >
        <span className="font-semibold">{adapter.alias}</span>
        <span>HQ-LAN</span>
        <span className="text-[#3f3f46]">{adapter.description}</span>
      </button>
      <p className="px-2 pt-2 text-xs text-[#3f3f46]">Double-click Ethernet to see its status.</p>
    </div>
  );
}

function AdapterWindow({ view, alias }: { view: "status" | "details" | "properties" | "ipv4"; alias: string }) {
  const { state, openLaunch } = useSim();
  const adapter = state.adapters.find((item) => item.alias.toLowerCase() === alias.toLowerCase());
  if (!adapter) return null;
  if (view === "status") return <AdapterStatus adapter={adapter} />;
  if (view === "details") return <AdapterDetails adapter={adapter} />;
  if (view === "properties") return <AdapterProperties alias={adapter.alias} onIpv4={() => openLaunch({ kind: "adapter", view: "ipv4", alias: adapter.alias })} />;
  return <Ipv4Editor alias={adapter.alias} address dns onClose={() => undefined} embedded />;
}

function AdapterStatus({ adapter }: { adapter: Adapter }) {
  const { openLaunch } = useSim();
  return (
    <div className="h-full overflow-auto bg-white p-4 text-sm text-[#1a1a1a]">
      <h2 className="text-base font-semibold">{adapter.alias} Status</h2>
      <dl className="mt-3 grid grid-cols-[160px_1fr] gap-y-1">
        <dt>IPv4 connectivity</dt><dd>Internet</dd>
        <dt>Media state</dt><dd>Enabled</dd>
        <dt>Duration</dt><dd>00:12:40</dd>
        <dt>Speed</dt><dd>1.0 Gbps</dd>
      </dl>
      <h3 className="mt-4 font-semibold">Activity</h3>
      <p className="mt-1">Sent and received bytes are available from the adapter.</p>
      <div className="mt-4 flex gap-2">
        <button type="button" className={quietButton} onClick={() => openLaunch({ kind: "adapter", view: "details", alias: adapter.alias })}>Details...</button>
        <button type="button" className={quietButton} onClick={() => openLaunch({ kind: "adapter", view: "properties", alias: adapter.alias })}>Properties</button>
        <button type="button" className={quietButton} onClick={() => openLaunch({ kind: "coming-soon", label: "Disable this network device" })}>Disable</button>
      </div>
    </div>
  );
}

function AdapterDetails({ adapter }: { adapter: Adapter }) {
  const rows = [
    ["Physical Address", adapter.mac],
    ["DHCP Enabled", adapter.dhcp ? "Yes" : "No"],
    ["IPv4 Address", adapter.ipv4],
    ["Subnet Mask", maskOf(adapter.prefix)],
    ["Default Gateway", adapter.gateway],
    ["DNS Servers", adapter.dns.join(", ")],
  ];
  return (
    <div className="h-full overflow-auto bg-white p-4 text-sm text-[#1a1a1a]">
      <h2 className="text-base font-semibold">Network Connection Details</h2>
      <table className="mt-3 w-full text-left">
        <tbody>
          {rows.map(([label, value]) => <tr key={label} className="border-b border-[#f0f0f0]"><th className="py-1 pr-4 font-normal text-[#3f3f46]">{label}</th><td>{value}</td></tr>)}
        </tbody>
      </table>
    </div>
  );
}

function AdapterProperties({ alias, onIpv4 }: { alias: string; onIpv4: () => void }) {
  const [selected, setSelected] = useState(ADAPTER_ITEMS[3]);
  return (
    <div className="flex h-full flex-col bg-white p-4 text-sm text-[#1a1a1a]">
      <p className="font-semibold">{alias} Properties</p>
      <ul className="mt-3 min-h-0 flex-1 overflow-auto border border-[#d8d8d8]">
        {ADAPTER_ITEMS.map((item) => (
          <li key={item}>
            <div role="button" tabIndex={0} className={`flex w-full items-center gap-2 px-2 py-1 text-left outline-none ${selected === item ? "bg-[#cce4f7]" : ""}`} onClick={() => setSelected(item)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelected(item); } }}>
              <input type="checkbox" defaultChecked tabIndex={-1} aria-hidden="true" />
              {item}
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" className={quietButton} disabled={selected !== ADAPTER_ITEMS[3]} onClick={onIpv4}>Properties</button>
      </div>
    </div>
  );
}

function Ipv4Editor({ alias, address, dns, onClose, embedded = false }: { alias: string; address: boolean; dns: boolean; onClose: () => void; embedded?: boolean }) {
  const { state, dispatch, requestClose, openLaunch } = useSim();
  const adapter = state.adapters.find((item) => item.alias.toLowerCase() === alias.toLowerCase());
  const [draft, setDraft] = useState<Ipv4Draft | null>(adapter ? draftFrom(adapter) : null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<import("@/lib/sim/types").Action[] | null>(null);
  if (!adapter || !draft) return null;
  const form = draft;
  const windowId = state.desktop.windows.find((win) => win.payload.app === "adapter" && win.payload.view === "ipv4" && win.payload.alias === alias)?.id;

  function close() {
    if (embedded && windowId) requestClose(windowId);
    else onClose();
  }

  function commit(actions: import("@/lib/sim/types").Action[]) {
    for (const action of actions) dispatch(action);
    close();
  }

  const frame = embedded ? "flex h-full flex-col bg-white p-4 text-sm text-[#1a1a1a]" : "flex flex-col bg-white text-sm text-[#1a1a1a]";

  function ok() {
    const decision = decideIpv4(alias, form, { address, dns });
    if (!decision.ok) {
      setError(decision.error);
      return;
    }
    if (decision.warnGateway) {
      setPending(decision.actions);
      return;
    }
    commit(decision.actions);
  }

  return (
    <div className={frame}>
      <div className="min-h-0 flex-1 overflow-auto">
        {address ? (
          <fieldset>
            <legend className="font-semibold">General</legend>
            <label className="mt-2 flex items-center gap-2"><input type="radio" name={`${alias}-ip`} checked={draft.automaticAddress} onChange={() => setDraft({ ...draft, automaticAddress: true })} /> Obtain an IP address automatically</label>
            <label className="mt-1 flex items-center gap-2"><input type="radio" name={`${alias}-ip`} checked={!draft.automaticAddress} onChange={() => setDraft({ ...draft, automaticAddress: false })} /> Use the following IP address:</label>
            <div className={`mt-2 space-y-2 pl-6 ${draft.automaticAddress ? "pointer-events-none opacity-50" : ""}`}>
              <LabeledOctets label="IP address" value={draft.address} onChange={(value) => setDraft({ ...draft, address: value })} onTabOut={() => setDraft((current) => current ? { ...current, mask: fillSuggestedMask(current.address, current.mask) } : current)} />
              <LabeledOctets label="Subnet mask" value={draft.mask} onChange={(value) => setDraft({ ...draft, mask: value })} />
              <LabeledOctets label="Default gateway" value={draft.gateway} onChange={(value) => setDraft({ ...draft, gateway: value })} />
            </div>
          </fieldset>
        ) : null}
        {dns ? (
          <fieldset className="mt-4">
            <label className="flex items-center gap-2"><input type="radio" name={`${alias}-dns`} checked={draft.automaticDns} onChange={() => setDraft({ ...draft, automaticDns: true })} /> Obtain DNS server address automatically</label>
            <label className="mt-1 flex items-center gap-2"><input type="radio" name={`${alias}-dns`} checked={!draft.automaticDns} onChange={() => setDraft({ ...draft, automaticDns: false })} /> Use the following DNS server addresses:</label>
            <div className={`mt-2 space-y-2 pl-6 ${draft.automaticDns ? "pointer-events-none opacity-50" : ""}`}>
              <LabeledOctets label="Preferred DNS server" value={draft.preferred} onChange={(value) => setDraft({ ...draft, preferred: value })} />
              <LabeledOctets label="Alternate DNS server" value={draft.alternate} onChange={(value) => setDraft({ ...draft, alternate: value })} />
            </div>
          </fieldset>
        ) : null}
        <label className="mt-4 flex items-center gap-2"><input type="checkbox" /> Validate settings upon exit</label>
        <button type="button" className={`${quietButton} mt-3`} onClick={() => openLaunch({ kind: "coming-soon", label: "Advanced TCP/IP Settings" })}>Advanced...</button>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" className={primaryButton} onClick={ok}>OK</button>
        <button type="button" className={quietButton} onClick={close}>Cancel</button>
      </div>
      {error ? <Message title="TCP/IP" body={error} onClose={() => setError("")} /> : null}
      {pending ? (
        <Dialog title="Microsoft TCP/IP" onClose={() => setPending(null)}>
          <p className="mt-3 text-sm">{GATEWAY_WARNING}</p>
          <div className={dialogFooter}>
            <button type="button" className={dialogPrimary} onClick={() => commit(pending)}>Yes</button>
            <button type="button" className={dialogButton} onClick={() => setPending(null)}>No</button>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}

function LabeledOctets({ label, value, onChange, onTabOut }: { label: string; value: string; onChange: (value: string) => void; onTabOut?: () => void }) {
  return (
    <label className="grid grid-cols-[180px_auto] items-center gap-2">
      <span>{label}</span>
      <OctetBoxes label={label} value={value} onChange={onChange} onTabOut={onTabOut} />
    </label>
  );
}

function draftFrom(adapter: Adapter): Ipv4Draft {
  return {
    automaticAddress: adapter.dhcp,
    address: adapter.ipv4,
    mask: maskOf(adapter.prefix),
    gateway: adapter.gateway,
    automaticDns: adapter.dnsFromDhcp,
    preferred: adapter.dns[0] ?? "",
    alternate: adapter.dns[1] ?? "",
  };
}

function SystemProperties({ win, tab }: { win: SimWindow; tab: "computer" | "hardware" | "advanced" | "remote" }) {
  const { state, dispatch, requestClose, restart, registerCloser, openLaunch } = useSim();
  const armed = useRef(false);
  const [prompt, setPrompt] = useState(false);
  const [change, setChange] = useState(false);
  const [name, setName] = useState(state.hostname);
  const [nameError, setNameError] = useState("");
  const [restartNote, setRestartNote] = useState(false);
  const live = readRemoteDesktop(state);
  const [remote, setRemote] = useState(live);
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState(false);
  const shown = dirty ? remote : live;

  useEffect(() => {
    return registerCloser(win.id, () => {
      if (armed.current) setPrompt(true);
      else dispatch({ type: "ui.close", id: win.id });
    });
  }, [dispatch, registerCloser, win.id]);

  function setTab(next: typeof tab) {
    dispatch({ type: "ui.patch", id: win.id, payload: { app: "system", tab: next } });
  }

  function applyRename() {
    const error = computerNameError(name);
    if (error) {
      setNameError(error);
      return;
    }
    if (name.trim().toLowerCase() !== state.hostname.toLowerCase()) {
      dispatch(renameAction(name));
      armed.current = true;
      setRestartNote(true);
    }
    setChange(false);
  }

  function applyRemote(close: boolean) {
    for (const action of remoteDesktopActions(shown.allow, shown.nla)) dispatch(action);
    setDirty(false);
    if (close) requestClose(win.id);
  }

  return (
    <div className="flex h-full flex-col bg-white text-sm text-[#1a1a1a]">
      <div className="flex border-b border-[#e5e5e5]" role="tablist">
        {(["computer", "hardware", "advanced", "remote"] as const).map((id) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={`px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0] ${tab === id ? "border-b-2 border-[#0067c0] font-semibold" : ""}`} onClick={() => setTab(id)}>
            {id === "computer" ? "Computer Name" : id === "hardware" ? "Hardware" : id === "advanced" ? "Advanced" : "Remote"}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-4">
        {tab === "computer" ? (
          <div>
            <p>Full computer name: <strong>{state.hostname}</strong></p>
            <p className="mt-2">Workgroup: {state.domain}</p>
            {state.pendingHostname ? <p className="mt-3 text-[#6a4b00]">{PENDING_NOTE}</p> : null}
            <button type="button" className={`${quietButton} mt-4`} onClick={() => { setName(state.pendingHostname ?? state.hostname); setChange(true); }}>Change...</button>
          </div>
        ) : null}
        {tab === "hardware" ? <p>Coming soon</p> : null}
        {tab === "advanced" ? <AdvancedTab /> : null}
        {tab === "remote" ? (
          <div>
            <label className="flex items-center gap-2"><input type="checkbox" /> Allow Remote Assistance connections to this computer</label>
            <fieldset className="mt-4">
              <legend className="font-semibold">Remote Desktop</legend>
              <label className="mt-2 flex items-center gap-2"><input type="radio" name="rdp" checked={!shown.allow} onChange={() => { setRemote({ ...shown, allow: false }); setDirty(true); }} /> Don&apos;t allow remote connections to this computer</label>
              <label className="mt-1 flex items-center gap-2"><input type="radio" name="rdp" checked={shown.allow} onChange={() => { setRemote({ ...shown, allow: true }); setDirty(true); setNotice(true); }} /> Allow remote connections to this computer</label>
              <label className={`mt-2 ml-6 flex items-center gap-2 ${shown.allow ? "" : "text-[#6b6b6b]"}`}><input type="checkbox" checked={shown.nla} disabled={!shown.allow} onChange={(event) => { setRemote({ ...shown, nla: event.target.checked }); setDirty(true); }} /> Allow connections only from computers running Remote Desktop with Network Level Authentication (recommended)</label>
            </fieldset>
            <button type="button" className={`${quietButton} mt-4`} onClick={() => openLaunch({ kind: "coming-soon", label: "Remote Desktop Users" })}>Select Users...</button>
          </div>
        ) : null}
      </div>
      <div className="flex justify-end gap-2 border-t border-[#e5e5e5] bg-[#f3f3f3] px-4 py-3">
        <button type="button" className={primaryButton} onClick={() => (tab === "remote" ? applyRemote(true) : requestClose(win.id))}>OK</button>
        <button type="button" className={quietButton} onClick={() => requestClose(win.id)}>Cancel</button>
        <button type="button" className={quietButton} disabled={tab !== "remote" || !dirty} onClick={() => applyRemote(false)}>Apply</button>
      </div>
      {change ? (
        <Dialog title="Computer Name/Domain Changes" onClose={() => setChange(false)}>
          <label className="mt-3 block" htmlFor="computer-name">Computer name</label>
          <input id="computer-name" value={name} onChange={(event) => setName(event.target.value)} className="mt-1 h-8 w-full rounded border border-[#8a8a8a] px-2 outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]" />
          <fieldset className="mt-3">
            <legend>Member of</legend>
            <label className="mt-1 flex items-center gap-2 text-[#6b6b6b]"><input type="radio" name="member" disabled /> Domain (Coming soon)</label>
            <label className="mt-1 flex items-center gap-2"><input type="radio" name="member" defaultChecked /> Workgroup {state.domain}</label>
          </fieldset>
          <div className={dialogFooter}>
            <button type="button" className={dialogPrimary} onClick={applyRename}>OK</button>
            <button type="button" className={dialogButton} onClick={() => setChange(false)}>Cancel</button>
          </div>
        </Dialog>
      ) : null}
      {nameError ? <Message title="Computer Name/Domain Changes" body={nameError} onClose={() => setNameError("")} /> : null}
      {restartNote ? <Message title="Computer Name/Domain Changes" body={RESTART_NOTE} onClose={() => setRestartNote(false)} /> : null}
      {notice ? <Message title="System Properties" body={REMOTE_ENABLE_MESSAGE} onClose={() => setNotice(false)} /> : null}
      {prompt ? (
        <Dialog title="System Properties" onClose={() => setPrompt(false)}>
          <p className="mt-3 text-sm">{RESTART_CLOSE}</p>
          <div className={dialogFooter}>
            <button type="button" className={dialogPrimary} onClick={() => { armed.current = false; dispatch({ type: "ui.close", id: win.id }); restart(false); }}>Restart Now</button>
            <button type="button" className={dialogButton} onClick={() => { armed.current = false; setPrompt(false); dispatch({ type: "ui.close", id: win.id }); }}>Restart Later</button>
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}

function SettingsApp({ win, page }: { win: SimWindow; page: string }) {
  const { state, dispatch, restart } = useSim();
  const [query, setQuery] = useState("");
  const [rename, setRename] = useState(false);
  const [name, setName] = useState(state.hostname);
  const [nameError, setNameError] = useState("");
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [enableRemote, setEnableRemote] = useState(false);
  const [edit, setEdit] = useState<null | "ip" | "dns">(null);
  const remote = readRemoteDesktop(state);
  const adapter = state.adapters[0];
  const links = SETTINGS_LINKS.filter((item) => item.label.toLowerCase().includes(query.trim().toLowerCase()));

  function go(next: string) {
    dispatch({ type: "ui.patch", id: win.id, payload: { app: "settings", page: next } });
  }

  return (
    <div className="flex h-full min-h-0 bg-[#f3f3f3] text-[#1a1a1a]">
      <nav className="w-56 shrink-0 overflow-auto border-r border-[#e5e5e5] p-3" aria-label="Settings">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a setting" aria-label="Find a setting" className="mb-3 h-8 w-full rounded-full border border-[#d1d1d1] bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]" />
        {links.map((item) => (
          <button key={item.label} type="button" className={`${navButton} rounded ${page === item.page && item.page !== "soon" ? "bg-white font-semibold" : ""}`} onClick={() => go(item.page === "soon" ? "soon" : item.page)}>{item.label}</button>
        ))}
      </nav>
      <div className="min-w-0 flex-1 overflow-auto p-6">
        {page === "home" || page === "system" ? (
          <div>
            <h2 className="text-2xl font-semibold">System</h2>
            <button type="button" className={`${linkClass} mt-4 block`} onClick={() => go("about")}>About</button>
            <button type="button" className={`${linkClass} mt-2 block`} onClick={() => go("remote")}>Remote Desktop</button>
          </div>
        ) : null}
        {page === "about" ? (
          <div>
            <h2 className="text-2xl font-semibold">About</h2>
            <p className="mt-4 text-sm">Device name</p>
            <p className="font-semibold">{state.hostname}</p>
            <button type="button" className={`${quietButton} mt-2`} onClick={() => { setName(state.hostname); setRename(true); }}>Rename this PC</button>
            <h3 className="mt-6 font-semibold">Device specifications</h3>
            <p className="mt-2 text-sm">Device name: {state.hostname}</p>
            <p className="text-sm">Processor: 1 processor installed</p>
            <p className="text-sm">Installed RAM: 4.00 GB</p>
            <h3 className="mt-4 font-semibold">Windows specifications</h3>
            <p className="mt-2 text-sm">Edition: {state.osEdition}</p>
            <p className="text-sm">Version: {OS_BUILD}</p>
            <p className="text-sm">OS build: {OS_BUILD}</p>
          </div>
        ) : null}
        {page === "remote" ? (
          <div>
            <h2 className="text-2xl font-semibold">Remote Desktop</h2>
            <label className="mt-4 flex items-center justify-between gap-4 text-sm">
              Remote Desktop
              <input type="checkbox" checked={remote.allow} onChange={(event) => { if (event.target.checked) setEnableRemote(true); else for (const action of remoteDesktopActions(false, remote.nla)) dispatch(action); }} />
            </label>
            {remote.allow ? (
              <label className="mt-4 flex items-center gap-2 text-sm">
                <input type="checkbox" checked={remote.nla} onChange={(event) => { for (const action of remoteDesktopActions(true, event.target.checked)) dispatch(action); }} />
                Require devices to use Network Level Authentication to connect (recommended)
              </label>
            ) : null}
            <p className="mt-4 text-sm">PC name: {state.hostname}</p>
          </div>
        ) : null}
        {page === "network" ? (
          <div>
            <h2 className="text-2xl font-semibold">Network & internet</h2>
            <button type="button" className={`${linkClass} mt-4 block`} onClick={() => go("ethernet")}>Ethernet</button>
          </div>
        ) : null}
        {page === "ethernet" && adapter ? (
          <div>
            <h2 className="text-2xl font-semibold">Ethernet</h2>
            <SettingRow label="IP assignment" value={adapter.dhcp ? "Automatic (DHCP)" : "Manual"} onEdit={() => setEdit("ip")} />
            <SettingRow label="DNS server assignment" value={adapter.dnsFromDhcp ? "Automatic (DHCP)" : "Manual"} onEdit={() => setEdit("dns")} />
            <p className="mt-4 text-sm">IPv4 address: {adapter.ipv4}</p>
            <p className="text-sm">IPv4 DNS servers: {adapter.dns.join(", ")}</p>
          </div>
        ) : null}
        {page === "soon" ? <p>Coming soon</p> : null}
      </div>
      {rename ? (
        <Dialog title="Rename this PC" onClose={() => setRename(false)}>
          <label className="mt-3 block text-sm" htmlFor="rename-pc">Current PC name: {state.hostname}</label>
          <input id="rename-pc" value={name} onChange={(event) => setName(event.target.value)} className="mt-2 h-8 w-full rounded border border-[#8a8a8a] px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]" />
          <div className={dialogFooter}>
            <button type="button" className={dialogPrimary} onClick={() => { const error = computerNameError(name); if (error) { setNameError(error); return; } if (name.trim().toLowerCase() !== state.hostname.toLowerCase()) { dispatch(renameAction(name)); setConfirmRestart(true); } setRename(false); }}>Next</button>
            <button type="button" className={dialogButton} onClick={() => setRename(false)}>Cancel</button>
          </div>
        </Dialog>
      ) : null}
      {nameError ? <Message title="Rename this PC" body={nameError} onClose={() => setNameError("")} /> : null}
      {confirmRestart ? (
        <Dialog title="Restart now?" onClose={() => setConfirmRestart(false)}>
          <p className="mt-3 text-sm">{RESTART_NOTE}</p>
          <div className={dialogFooter}>
            <button type="button" className={dialogPrimary} onClick={() => { setConfirmRestart(false); restart(false); }}>Restart now</button>
            <button type="button" className={dialogButton} onClick={() => setConfirmRestart(false)}>Restart later</button>
          </div>
        </Dialog>
      ) : null}
      {enableRemote ? (
        <Dialog title="Enable Remote Desktop?" onClose={() => setEnableRemote(false)}>
          <p className="mt-3 text-sm">{REMOTE_ENABLE_MESSAGE}</p>
          <div className={dialogFooter}>
            <button type="button" className={dialogPrimary} onClick={() => { for (const action of remoteDesktopActions(true, true)) dispatch(action); setEnableRemote(false); }}>Confirm</button>
            <button type="button" className={dialogButton} onClick={() => setEnableRemote(false)}>Cancel</button>
          </div>
        </Dialog>
      ) : null}
      {edit && adapter ? <SettingsNetDialog mode={edit} adapter={adapter} onClose={() => setEdit(null)} /> : null}
    </div>
  );
}

function SettingsNetDialog({ mode, adapter, onClose }: { mode: "ip" | "dns"; adapter: Adapter; onClose: () => void }) {
  const { dispatch } = useSim();
  const [manual, setManual] = useState(mode === "ip" ? !adapter.dhcp : !adapter.dnsFromDhcp);
  const [ipv4On, setIpv4On] = useState(true);
  const [address, setAddress] = useState(adapter.ipv4);
  const [mask, setMask] = useState(maskOf(adapter.prefix));
  const [gateway, setGateway] = useState(adapter.gateway);
  const [preferred, setPreferred] = useState(adapter.dns[0] ?? "");
  const [alternate, setAlternate] = useState(adapter.dns[1] ?? "");
  const [error, setError] = useState("");
  const [pending, setPending] = useState<Action[] | null>(null);
  const field = "mt-1 h-8 w-full rounded border border-[#8a8a8a] bg-white px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0] disabled:bg-[#f3f3f3]";

  function save(actions?: Action[]) {
    if (actions) {
      for (const action of actions) dispatch(action);
      onClose();
      return;
    }
    if (mode === "ip" && manual && !ipv4On) {
      setError("Turn on IPv4 to save a manual address.");
      return;
    }
    const draft: Ipv4Draft = {
      automaticAddress: mode === "ip" ? !manual : adapter.dhcp,
      address,
      mask,
      gateway,
      automaticDns: mode === "ip" ? !manual || preferred.trim() === "" : !manual,
      preferred: preferred.trim(),
      alternate: alternate.trim(),
    };
    const decision = decideIpv4(adapter.alias, draft, { address: mode === "ip", dns: true });
    if (!decision.ok) {
      setError(decision.error);
      return;
    }
    if (decision.warnGateway) {
      setPending(decision.actions);
      return;
    }
    save(decision.actions);
  }

  const showAddress = mode === "ip" && manual && ipv4On;
  const showDns = mode === "dns" ? manual : showAddress;

  return (
    <Dialog title={mode === "ip" ? "Edit IP settings" : "Edit DNS server assignment"} onClose={onClose}>
      <fieldset className="mt-3 text-sm">
        <legend className="font-semibold">{mode === "ip" ? "IP assignment" : "DNS server assignment"}</legend>
        <label className="mt-2 flex items-center gap-2"><input type="radio" name="settings-assign" checked={!manual} onChange={() => setManual(false)} /> Automatic (DHCP)</label>
        <label className="mt-1 flex items-center gap-2"><input type="radio" name="settings-assign" checked={manual} onChange={() => setManual(true)} /> Manual</label>
      </fieldset>
      {mode === "ip" && manual ? (
        <label className="mt-3 flex items-center justify-between gap-3 text-sm">
          IPv4
          <input type="checkbox" checked={ipv4On} onChange={(event) => setIpv4On(event.target.checked)} aria-label="IPv4" />
        </label>
      ) : null}
      {showAddress ? (
        <div className="mt-3 space-y-2 text-sm">
          <label className="block">IP address<input value={address} onChange={(event) => setAddress(event.target.value)} className={field} /></label>
          <label className="block">Subnet mask<input value={mask} onChange={(event) => setMask(event.target.value)} className={field} /></label>
          <label className="block">Gateway<input value={gateway} onChange={(event) => setGateway(event.target.value)} className={field} /></label>
        </div>
      ) : null}
      {showDns ? (
        <div className="mt-3 space-y-2 text-sm">
          <label className="block">Preferred DNS<input value={preferred} onChange={(event) => setPreferred(event.target.value)} className={field} /></label>
          <label className="block">Alternate DNS<input value={alternate} onChange={(event) => setAlternate(event.target.value)} className={field} /></label>
        </div>
      ) : null}
      {error ? <p role="alert" className="mt-3 text-sm text-[#a4262c]">{error}</p> : null}
      <div className={dialogFooter}>
        <button type="button" className={dialogPrimary} onClick={() => save()}>Save</button>
        <button type="button" className={dialogButton} onClick={onClose}>Cancel</button>
      </div>
      {pending ? (
        <Dialog title="Microsoft TCP/IP" onClose={() => setPending(null)}>
          <p className="mt-3 text-sm">{GATEWAY_WARNING}</p>
          <div className={dialogFooter}>
            <button type="button" className={dialogPrimary} onClick={() => save(pending)}>Yes</button>
            <button type="button" className={dialogButton} onClick={() => setPending(null)}>No</button>
          </div>
        </Dialog>
      ) : null}
    </Dialog>
  );
}

function SettingRow({ label, value, onEdit }: { label: string; value: string; onEdit: () => void }) {
  return (
    <div className="mt-4 flex items-center justify-between gap-3 rounded bg-white p-3 text-sm">
      <span><span className="block font-semibold">{label}</span><span className="text-[#3f3f46]">{value}</span></span>
      <button type="button" className={quietButton} onClick={onEdit}>Edit</button>
    </div>
  );
}

function ControlPanel({ win, page }: { win: SimWindow; page: string }) {
  const { dispatch, openLaunch } = useSim();
  function go(next: string) {
    dispatch({ type: "ui.patch", id: win.id, payload: { app: "control", page: next } });
  }
  return (
    <div className="h-full overflow-auto bg-white p-4 text-sm text-[#1a1a1a]">
      {page !== "home" ? <button type="button" className={`${linkClass} mb-3`} onClick={() => go("home")}>Control Panel Home</button> : null}
      {page === "home" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <button type="button" className="rounded border border-[#e5e5e5] p-3 text-left outline-none hover:bg-[#f7f7f7] focus-visible:ring-2 focus-visible:ring-[#0067c0]" onClick={() => go("network")}><span className="block font-semibold">Network and Internet</span><span className="text-[#3f3f46]">View network status and tasks</span></button>
          <button type="button" className="rounded border border-[#e5e5e5] p-3 text-left outline-none hover:bg-[#f7f7f7] focus-visible:ring-2 focus-visible:ring-[#0067c0]" onClick={() => go("system")}><span className="block font-semibold">System and Security</span><span className="text-[#3f3f46]">Review your computer&apos;s status</span></button>
          <button type="button" className="rounded border border-[#e5e5e5] p-3 text-left outline-none hover:bg-[#f7f7f7] focus-visible:ring-2 focus-visible:ring-[#0067c0]" onClick={() => go("soon")}><span className="block font-semibold">Hardware and Sound</span><span className="text-[#3f3f46]">Coming soon</span></button>
          <button type="button" className="rounded border border-[#e5e5e5] p-3 text-left outline-none hover:bg-[#f7f7f7] focus-visible:ring-2 focus-visible:ring-[#0067c0]" onClick={() => go("soon")}><span className="block font-semibold">Programs</span><span className="text-[#3f3f46]">Coming soon</span></button>
        </div>
      ) : null}
      {page === "network" ? (
        <div>
          <h2 className="text-lg font-semibold">Network and Sharing Center</h2>
          <button type="button" className={`${linkClass} mt-3`} onClick={() => openLaunch({ kind: "network" })}>Change adapter settings</button>
        </div>
      ) : null}
      {page === "system" ? (
        <div>
          <h2 className="text-lg font-semibold">System and Security</h2>
          <button type="button" className={`${linkClass} mt-3`} onClick={() => openLaunch({ kind: "settings", page: "about" })}>System</button>
        </div>
      ) : null}
      {page === "soon" ? <p>Coming soon</p> : null}
    </div>
  );
}

function Message({ title, body, onClose }: { title: string; body: string; onClose: () => void }) {
  return (
    <Dialog title={title} onClose={onClose}>
      <p className="mt-3 text-sm">{body}</p>
      <div className={dialogFooter}><button type="button" className={dialogPrimary} onClick={onClose}>OK</button></div>
    </Dialog>
  );
}
