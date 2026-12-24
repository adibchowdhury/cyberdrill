"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import Link from "next/link";
import { Check, ChevronDown, ChevronUp, RotateCcw } from "lucide-react";
import { ADDRESS_DEVICES, setAddress } from "@/lib/sims/network/addressing";
import { createMachine, prompt, runCommand } from "@/lib/sims/network/engine";
import { HOSTS } from "@/lib/sims/network/lab";
import { NAT_HOSTS } from "@/lib/sims/network/nat";
import { LAYERS_USERS, setFinding } from "@/lib/sims/network/layers";
import { networkOwnerId, networkStorageKey, parseNetwork, serializeNetwork } from "@/lib/sims/network/persistence";
import { findNetworkProject } from "@/lib/sims/network/projects";
import { findBuilderProject } from "@/lib/sims/network/builder/projects";
import { FIXED_TOPOLOGIES, layoutFixed } from "./fixed-topology";
import { NetworkBuilder } from "./network-builder";
import { StandardNetworkBuilder } from "./standard-builder";
import { TopologyCanvas } from "./topology-canvas";
import type { DeviceId, LabId, MachineState } from "@/lib/sims/network/types";
import { lessonHref } from "@/lib/path/data";
import type { SimulatorProps } from "@/lib/sims/registry";
import { whenProgressReady, writeLocal } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

type Line = { prompt: string; command: string; output: string };

type DeviceTab = { id: DeviceId; label: string; detail: string; banner: string };

const PC_BANNER = "Microsoft Windows [Version 10.0.26100]\nThis is a HackLynx simulation of a command prompt, not a real PC.";
const PS_BANNER = "Windows PowerShell\nThis is a HackLynx simulation of a PowerShell prompt, not a real PC.";
const SWITCH_BANNER = "SW1 console. This is a HackLynx simulation of a switch command line, not a real device.\nUser Access Verification: no password is set in this lab.";

const DEVICES_BY_LAB: Record<LabId, DeviceTab[]> = {
  "slow-flat": [
    { id: "pc-a", label: "PC-A", detail: "Windows PC, 10.0.10.57", banner: "Microsoft Windows [Version 10.0.26100]\nThis is a HackLynx simulation of a command prompt, not a real PC." },
    { id: "sw1", label: "SW1", detail: "Switch, 8 FastEthernet ports", banner: SWITCH_BANNER },
  ],
  layers: [
    ...LAYERS_USERS.map((user) => ({
      id: user.id as DeviceId,
      label: user.name,
      detail: `${user.person}'s Windows PC`,
      banner: `Microsoft Windows [Version 10.0.26100]\nThis is a HackLynx simulation of a command prompt, not a real PC. ${user.person} reported: ${user.complaint}`,
    })),
    { id: "sw1" as DeviceId, label: "SW1", detail: "Switch, 8 FastEthernet ports", banner: SWITCH_BANNER },
  ],
  addressing: [
    { id: "pc-a", label: "PC-A", detail: "Reception Windows PC", banner: PC_BANNER },
    { id: "pc-b", label: "PC-B", detail: "Sales Windows PC", banner: PC_BANNER },
  ],
  dns: [
    { id: "pc-a", label: "PC-A", detail: "Reception Windows PC, 10.0.10.57", banner: `${PC_BANNER}\nWindows PowerShell session as ana. Mira reported: "Websites will not open and \\\\files01 is not found."` },
    { id: "dns1", label: "DNS1", detail: "Windows Server with the DNS role, 10.0.10.5", banner: "Windows Server [Version 10.0.20348]\nThis is a HackLynx simulation of an administrator PowerShell session on the DNS server, not a real server." },
  ],
  dhcp: [
    { id: "pc-f3", label: "PC-F3", detail: "Floor 3 Windows PC, VLAN 30", banner: `${PC_BANNER}\nWindows PowerShell session as sam. This PC is set to get its address automatically.` },
    { id: "dhcp1", label: "DHCP1", detail: "Windows Server with the DHCP role, 10.20.10.10", banner: "Windows Server [Version 10.0.20348]\nThis is a HackLynx simulation of an administrator PowerShell session on the DHCP server, not a real server." },
    { id: "r1", label: "R1", detail: "Router, gateway for Floor 3", banner: "R1 console. This is a HackLynx simulation of a router command line, not a real device.\nUser Access Verification: no password is set in this lab." },
  ],
  nat: [
    { id: "gw1", label: "GW1", detail: "Office router, inside GigabitEthernet0/0 and outside GigabitEthernet0/1", banner: "GW1 console. This is a HackLynx simulation of a router command line, not a real device.\nUser Access Verification: no password is set in this lab." },
    { id: "pc-a", label: "PC-A", detail: "Reception PC inside the office", banner: PS_BANNER },
    { id: "pc-b", label: "PC-B", detail: "Sales PC inside the office", banner: PS_BANNER },
    { id: "remote-pc", label: "REMOTE-PC", detail: "A laptop on the internet", banner: `${PS_BANNER}\nThis laptop is outside the office, on the internet.` },
  ],
  mgmt: [
    { id: "rtr1", label: "RTR1", detail: "Office router, management address 10.0.0.2", banner: "RTR1 console. This is a HackLynx simulation of a router command line, not a real device.\nUser Access Verification: no password is set in this lab." },
    { id: "syslog1", label: "SYSLOG1", detail: "Linux syslog server, 10.0.0.20", banner: "SYSLOG1: Linux server collecting network device logs in /var/log/network.log.\nThis is a HackLynx simulation of a Linux shell, not a real server. Its clock is correct." },
  ],
  switch: [
    { id: "sw2", label: "SWITCH", detail: "New access switch, console", banner: "Switch console. This is a HackLynx simulation of a switch command line, not a real device.\nYou are connected to the console port. No login or enable password is asked in this lab." },
    { id: "admin-pc", label: "ADMIN-PC", detail: "Administrator Windows PC, 192.168.1.50", banner: `${PS_BANNER}\nThis PC is on the management network, 192.168.1.0/24. Use ping, ssh user@address and telnet address to test the switch.` },
  ],
  device: [
    { id: "r1", label: "R1", detail: "Inherited router, console", banner: "Router console. This is a HackLynx simulation of a router command line, not a real device.\nYou are connected to the console port. No login is required in this lab." },
  ],
};

const LAYER_NAMES = ["Physical", "Data link", "Network", "Transport", "Session", "Presentation", "Application"];

function emptyLines(lab: LabId): Record<string, Line[]> {
  return Object.fromEntries(DEVICES_BY_LAB[lab].map((item) => [item.id, [] as Line[]]));
}

function FixedNetworkLab({ path, module, project: projectSlug, title, eyebrow, backHref }: SimulatorProps) {
  const project = useMemo(() => findNetworkProject(path, module, projectSlug), [path, module, projectSlug]);
  const lab: LabId = project?.lab ?? "slow-flat";
  const devices = DEVICES_BY_LAB[lab];
  const [state, setState] = useState<MachineState>(() => createMachine(lab));
  const [device, setDevice] = useState<DeviceId>(devices[0].id);
  const [lines, setLines] = useState<Record<string, Line[]>>(() => emptyLines(lab));
  const [input, setInput] = useState("");
  const [recall, setRecall] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [ticketOpen, setTicketOpen] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const owner = useRef("guest");
  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    // Wait for account sync so the latest saved lab loads, not an older copy from this browser.
    void whenProgressReady().then(() => {
      if (cancelled) return;
      owner.current = networkOwnerId();
      let saved: MachineState | null = null;
      try {
        saved = parseNetwork(localStorage.getItem(networkStorageKey(owner.current, projectSlug)));
      } catch {
        saved = null;
      }
      // Loading the saved lab happens once, after the page is in the browser.
      if (saved && saved.lab === lab) setState(saved);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [projectSlug, lab]);

  useEffect(() => {
    if (!ready) return;
    // Saving is best effort; the simulation still works without it.
    writeLocal(networkStorageKey(owner.current, projectSlug), serializeNetwork(state));
  }, [state, ready, projectSlug]);

  useEffect(() => {
    const box = scroller.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [lines, device]);

  const submit = useCallback(() => {
    const command = input;
    const result = runCommand(state, device, command);
    setState(result.state);
    setRecall(null);
    setInput("");
    if (result.output === "\u001bc") setLines((previous) => ({ ...previous, [device]: [] }));
    else setLines((previous) => ({ ...previous, [device]: [...previous[device], { prompt: prompt(state, device), command, output: result.output }] }));
  }, [input, state, device]);

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      submit();
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const history = state.history[device];
      if (!history.length) return;
      let next = recall;
      if (event.key === "ArrowUp") next = recall === null ? history.length - 1 : Math.max(0, recall - 1);
      else next = recall === null ? null : recall + 1 >= history.length ? null : recall + 1;
      setRecall(next);
      setInput(next === null ? "" : history[next]);
    } else if (event.ctrlKey && event.key.toLowerCase() === "l") {
      event.preventDefault();
      setLines((previous) => ({ ...previous, [device]: [] }));
    }
  }

  function choose(next: DeviceId) {
    setDevice(next);
    setInput("");
    setRecall(null);
    window.setTimeout(() => field.current?.focus(), 0);
  }

  function reset() {
    if (!window.confirm("Reset the network to its starting state? Your work in this project will be lost.")) return;
    setState(createMachine(lab));
    setLines(emptyLines(lab));
    setSubmitted(false);
  }

  if (!project) return null;
  const done = project.tasks.filter((task) => task.check(state)).length;
  const complete = done === project.tasks.length;
  const current = devices.find((item) => item.id === device) ?? devices[0];
  const topology = FIXED_TOPOLOGIES[lab];
  const positions = layoutFixed(topology);

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#0f1115] text-[#e6e6e6]">
      {ready ? <RecordTasks project={projectSlug} done={done} total={project.tasks.length} /> : null}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-white/15 bg-[#171a21] px-4 py-2">
        <Link href={backHref} className="text-sm text-[#9ecbff] underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#9ecbff]">
          Back to path
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-[#b4bac6]">{eyebrow}</p>
          <h1 className="truncate text-sm font-semibold">{title}</h1>
        </div>
        <p className="text-xs text-[#b4bac6]">HackLynx simulation · not affiliated with Cisco or Microsoft</p>
        <button type="button" onClick={reset} className="inline-flex h-8 items-center gap-1 rounded border border-white/25 px-2 text-xs outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#9ecbff]">
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset network
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <section aria-label={`Command line of ${current.label}`} className="flex min-h-0 flex-1 flex-col" onClick={() => field.current?.focus()}>
          {topology ? (
            <div className="shrink-0 border-b border-white/15 p-3" onClick={(event) => event.stopPropagation()}>
              <TopologyCanvas
                nodes={topology.nodes.map((node) => ({ id: node.id, label: node.label, kind: node.kind, x: positions[node.id].x, y: positions[node.id].y, detail: node.open ? "open its command line" : "fixed device", muted: !node.open }))}
                links={topology.links.map(([a, b]) => ({ id: `${a}-${b}`, a, b, state: "fixed" as const }))}
                selected={device}
                onSelect={(id) => {
                  if (devices.some((item) => item.id === id)) choose(id as DeviceId);
                }}
                label="Fixed network diagram. Select a highlighted device to open its command line."
                className="h-40"
              />
              <p className="mt-1 text-xs text-[#8a93a5]">This office network is already built and cabled. Select a device with a command line to work on it.</p>
            </div>
          ) : null}
          <div role="tablist" aria-label="Devices" className="flex gap-1 border-b border-white/15 bg-[#13161c] px-3 pt-2">
            {devices.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`tab-${item.id}`}
                aria-selected={device === item.id}
                aria-controls="device-terminal"
                onClick={() => choose(item.id)}
                className={`rounded-t px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#9ecbff] ${device === item.id ? "bg-[#0f1115] font-semibold text-white" : "text-[#b4bac6] hover:bg-white/10"}`}
              >
                {item.label}
                <span className="sr-only"> ({item.detail})</span>
              </button>
            ))}
          </div>
          <div id="device-terminal" role="tabpanel" aria-labelledby={`tab-${device}`} ref={scroller} className="min-h-0 flex-1 overflow-auto p-4 font-mono text-sm leading-relaxed">
            <pre className="whitespace-pre-wrap break-words text-[#b4bac6]">{current.banner}</pre>
            <div role="log" aria-live="polite" aria-label={`${current.label} output`}>
              {lines[device].map((line, index) => (
                <div key={index} className="mt-1">
                  <pre className="whitespace-pre-wrap break-words">
                    <span className="text-[#7ee787]">{line.prompt}</span>
                    {line.command}
                  </pre>
                  {line.output ? <pre className="whitespace-pre-wrap break-words">{line.output.replace(/\n$/, "")}</pre> : null}
                </div>
              ))}
            </div>
            <div className="mt-1 flex items-center gap-1">
              <label htmlFor="network-input" className="shrink-0 text-[#7ee787]">
                <span className="sr-only">Command prompt: </span>
                {prompt(state, device)}
              </label>
              <input
                id="network-input"
                ref={field}
                value={input}
                autoFocus
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={onKeyDown}
                className="min-w-0 flex-1 bg-transparent font-mono text-sm text-[#e6e6e6] caret-[#e6e6e6] outline-none"
              />
            </div>
          </div>
        </section>
        <aside aria-label="Ticket and network" className="max-h-[45vh] shrink-0 overflow-auto border-t border-white/15 bg-[#fff] p-0 text-[#1b1b1b] md:max-h-none md:w-80 md:border-l md:border-t-0">
          <div className="flex items-center gap-2 border-b border-[#e5e5e5] px-3 py-2">
            <div className="flex-1">
              <p className="text-[11px] font-semibold tracking-[0.08em] text-[#5f5f5f]">TICKET</p>
              <p className="text-sm font-semibold">{project.ticket.id} · {done} of {project.tasks.length} tasks</p>
            </div>
            <button type="button" aria-expanded={ticketOpen} aria-label={ticketOpen ? "Collapse ticket" : "Expand ticket"} onClick={() => setTicketOpen((open) => !open)} className="grid h-8 w-8 place-items-center rounded outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-[#0067c0]">
              {ticketOpen ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
          {ticketOpen ? (
            <div className="px-3 py-3 text-sm">
              <h2 className="text-base font-semibold">{project.ticket.title}</h2>
              <p className="mt-1 text-xs text-[#3f3f46]">{project.ticket.priority} priority · {project.ticket.from}</p>
              <blockquote className="mt-2">{project.ticket.request}</blockquote>
              <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">REQUIREMENTS</h3>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                {project.ticket.requirements.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              {lab === "layers" ? (
              <>
              <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">THE NETWORK</h3>
              <p className="mt-1 text-xs text-[#3f3f46]">One office network, 10.0.10.0/24, on switch SW1, with a router GW1 and a DNS server DNS1. You can open the three PCs and SW1.</p>
              <ul className="mt-1 space-y-0.5 text-xs">
                {LAYERS_USERS.map((user) => (
                  <li key={user.id}>
                    <span className="font-semibold">{user.name}</span> · {user.person} · port {user.port.replace("FastEthernet", "Fa")} · {user.complaint}
                  </li>
                ))}
              </ul>
              <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">FINDINGS</h3>
              <p className="mt-1 text-xs text-[#3f3f46]">Which layer does each problem live at? Counts only once your commands prove it.</p>
              <div className="mt-1 space-y-1">
                {LAYERS_USERS.map((user) => (
                  <div key={user.id} className="flex items-center gap-2 text-xs">
                    <label htmlFor={`finding-${user.id}`} className="w-24 shrink-0 font-semibold">{user.person.split(" ")[0]}</label>
                    <select
                      id={`finding-${user.id}`}
                      value={state.findings[user.id] ?? ""}
                      onChange={(event) => setState((previous) => setFinding(previous, user.id, event.target.value ? Number(event.target.value) : null))}
                      className="h-8 min-w-0 flex-1 rounded border border-[#8a8a8a] bg-white px-1 text-xs text-[#1b1b1b] outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]"
                    >
                      <option value="">Not decided</option>
                      {LAYER_NAMES.map((name, index) => (
                        <option key={name} value={index + 1}>
                          Layer {index + 1}: {name}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
              </>
              ) : lab === "dns" ? (
              <>
              <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">THE NETWORK</h3>
              <p className="mt-1 text-xs text-[#3f3f46]">One office network, 10.0.10.0/24, domain corp.local. You can open PC-A (a Windows PC) and DNS1 (the Windows DNS server). The router GW1 is 10.0.10.1 and the file server is 10.0.10.20.</p>
              <ul className="mt-1 space-y-0.5 text-xs">
                <li><span className="font-semibold">PC-A</span> · Reception PC · 10.0.10.57</li>
                <li><span className="font-semibold">DNS1</span> · DNS server · 10.0.10.5</li>
                <li><span className="font-semibold">GW1</span> · Router · 10.0.10.1</li>
              </ul>
              </>
              ) : lab === "dhcp" ? (
              <>
              <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">THE NETWORK</h3>
              <p className="mt-1 text-xs text-[#3f3f46]">Router R1 connects the server network (VLAN 10, 10.20.10.0/24) and Floor 3 (VLAN 30, 10.20.30.0/24). You can open PC-F3, the DHCP server DHCP1 and R1.</p>
              <ul className="mt-1 space-y-0.5 text-xs">
                <li><span className="font-semibold">R1</span> · GigabitEthernet0/0.10 is 10.20.10.1, GigabitEthernet0/0.30 is 10.20.30.1</li>
                <li><span className="font-semibold">DHCP1</span> · DHCP server · 10.20.10.10 (DNS servers are 10.20.10.5 and .6)</li>
                <li><span className="font-semibold">PC-F3</span> · Floor 3 PC, set to get an address automatically</li>
              </ul>
              </>
              ) : lab === "nat" ? (
              <>
              <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">THE NETWORK</h3>
              <p className="mt-1 text-xs text-[#3f3f46]">Office 192.168.10.0/24 behind router GW1, which has one public address, 203.0.113.2. Open GW1, PC-A, PC-B or REMOTE-PC (on the internet).</p>
              <ul className="mt-1 space-y-0.5 text-xs">
                <li><span className="font-semibold">GW1</span> · inside 192.168.10.1 on GigabitEthernet0/0 · outside 203.0.113.2 on GigabitEthernet0/1 · provider 203.0.113.1</li>
                <li><span className="font-semibold">WEB1</span> · web server 192.168.10.20 · HTTPS (443) and remote desktop (3389) open inside</li>
                {NAT_HOSTS.map((host) => (
                  <li key={host.id}>
                    <span className="font-semibold">{host.name}</span> · {host.ip}
                  </li>
                ))}
                <li><span className="font-semibold">Internet host</span> · 198.51.100.10 · answers ping and HTTPS</li>
              </ul>
              </>
              ) : lab === "mgmt" ? (
              <>
              <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">THE NETWORK</h3>
              <p className="mt-1 text-xs text-[#3f3f46]">A management network, 10.0.0.0/24. You can open RTR1 and SYSLOG1. Each command you enter moves the lab&apos;s clock on by one minute, so NTP can finish synchronizing.</p>
              <ul className="mt-1 space-y-0.5 text-xs">
                <li><span className="font-semibold">RTR1</span> · router · GigabitEthernet0/0 10.0.0.2 · Loopback0 10.255.255.1</li>
                <li><span className="font-semibold">NTP1</span> · internal NTP server · 10.0.0.10</li>
                <li><span className="font-semibold">NTP2</span> · internal NTP server · 10.0.0.11</li>
                <li><span className="font-semibold">SYSLOG1</span> · syslog server · 10.0.0.20</li>
              </ul>
              </>
              ) : lab === "switch" ? (
              <>
              <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">THE NETWORK</h3>
              <p className="mt-1 text-xs text-[#3f3f46]">A new Catalyst access switch for the second floor, still on factory settings. Open its console (SWITCH) or ADMIN-PC. Passwords are not asked in this lab.</p>
              <ul className="mt-1 space-y-0.5 text-xs">
                <li><span className="font-semibold">Gi0/1 to Gi0/12</span> · desks already plugged in (Gi0/13 to Gi0/20 are wired but empty)</li>
                <li><span className="font-semibold">Gi0/21 to Gi0/23</span> · unused</li>
                <li><span className="font-semibold">Gi0/24</span> · cable to the core switch CORE-1</li>
                <li><span className="font-semibold">Management network</span> · 192.168.1.0/24 · gateway 192.168.1.1 · ADMIN-PC 192.168.1.50</li>
                <li><span className="font-semibold">Staff VLAN</span> · VLAN 10 for desks</li>
              </ul>
              </>
              ) : lab === "device" ? (
              <>
              <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">THE NETWORK</h3>
              <p className="mt-1 text-xs text-[#3f3f46]">One inherited router, reached on its console. Nothing about it is documented.</p>
              <ul className="mt-1 space-y-0.5 text-xs">
                <li><span className="font-semibold">Router</span> · GigabitEthernet0/0 192.168.1.1 (office) · GigabitEthernet0/1 192.0.2.2 (provider side)</li>
                <li><span className="font-semibold">Backup server</span> · 192.0.2.10 · accepts SCP (user backup) and TFTP</li>
              </ul>
              </>
              ) : lab === "addressing" ? (
              <>
              <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">THE NETWORK</h3>
              <p className="mt-1 text-xs text-[#3f3f46]">Five devices on one switch, none with an address yet. You can open PC-A and PC-B; the others are configured here.</p>
              <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">ADDRESS PLAN</h3>
              <p className="mt-1 text-xs text-[#3f3f46]">Type each device&apos;s IPv4 address, subnet mask and default gateway, like 10.1.1.20 and 255.255.255.0.</p>
              <div className="mt-2 space-y-3">
                {ADDRESS_DEVICES.map((item) => (
                  <fieldset key={item.id} className="rounded border border-[#d0d0d0] p-2">
                    <legend className="px-1 text-xs font-semibold">{item.name} <span className="font-normal text-[#3f3f46]">· {item.role}</span></legend>
                    {(["ip", "mask", ...(item.needsGateway ? ["gateway"] : [])] as ("ip" | "mask" | "gateway")[]).map((field) => (
                      <div key={field} className="mt-1 flex items-center gap-2 text-xs">
                        <label htmlFor={`addr-${item.id}-${field}`} className="w-24 shrink-0">{field === "ip" ? "IP address" : field === "mask" ? "Subnet mask" : "Default gateway"}</label>
                        <input
                          id={`addr-${item.id}-${field}`}
                          value={state.addresses[item.id]?.[field] ?? ""}
                          onChange={(event) => setState((previous) => setAddress(previous, item.id, field, event.target.value))}
                          inputMode="decimal"
                          autoComplete="off"
                          spellCheck={false}
                          className="h-8 min-w-0 flex-1 rounded border border-[#8a8a8a] bg-white px-2 font-mono text-xs text-[#1b1b1b] outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]"
                        />
                      </div>
                    ))}
                  </fieldset>
                ))}
              </div>
              </>
              ) : (
              <>
              <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">THE NETWORK</h3>
              <p className="mt-1 text-xs text-[#3f3f46]">One flat office network, 10.0.10.0/24, all on switch SW1. You can open PC-A and SW1; the other devices are only cabled in.</p>
              <ul className="mt-1 space-y-0.5 text-xs">
                {HOSTS.map((host) => (
                  <li key={host.id}>
                    <span className="font-semibold">{host.name}</span> · {host.role} · port {host.port.replace("FastEthernet", "Fa")}
                  </li>
                ))}
              </ul>
              </>
              )}
              <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">TASKS</h3>
              <ul className="mt-1 space-y-2">
                {project.tasks.map((task) => {
                  const taskDone = task.check(state);
                  return (
                    <li key={task.id} className="flex items-start gap-2">
                      <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full ${taskDone ? "bg-[#107c10] text-white" : "border border-[#5f5f5f]"}`} aria-hidden="true">
                        {taskDone ? <Check className="h-3 w-3" /> : null}
                      </span>
                      <span>
                        <span className="sr-only">{taskDone ? "Complete. " : "Not complete. "}</span>
                        {task.title}
                        <a className="mt-0.5 block text-xs text-[#0067c0] underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#0067c0]" href={lessonHref(path, projectSlug, `lesson-${task.lesson}`)} target="_blank" rel="noreferrer">
                          Review lesson {task.lesson}
                        </a>
                      </span>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-4" role="progressbar" aria-valuemin={0} aria-valuemax={project.tasks.length} aria-valuenow={done} aria-label={`${done} of ${project.tasks.length} tasks`}>
                <div className="h-1.5 overflow-hidden rounded-full bg-[#e5e5e5]">
                  <div className="h-full bg-[#107c10]" style={{ width: `${(done / project.tasks.length) * 100}%` }} />
                </div>
              </div>
              <button type="button" disabled={!complete} onClick={() => setSubmitted(true)} className="mt-3 h-8 rounded bg-[#0067c0] px-3 text-sm font-semibold text-white outline-none hover:bg-[#005a9e] focus-visible:ring-2 focus-visible:ring-[#0067c0] disabled:cursor-default disabled:bg-[#6b6b6b]">
                Submit project
              </button>
              {submitted && complete ? (
                <p role="status" className="mt-2 text-sm font-semibold text-[#0b6a0b]">
                  All tasks are complete. Nice work.
                </p>
              ) : null}
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

/** The path's lab screen: a network the learner builds, or one of the fixed offices. */
export function NetworkLab(props: SimulatorProps) {
  const builder = findBuilderProject(props.path, props.module, props.project);
  if (builder) return builder.standard ? <StandardNetworkBuilder {...props} builder={builder} /> : <NetworkBuilder {...props} builder={builder} />;
  return <FixedNetworkLab {...props} />;
}
