"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import Link from "next/link";
import { Mascot } from "@/components/brand/mascot";
import { Check, ChevronDown, ChevronUp, Plus, RotateCcw, Trash2 } from "lucide-react";
import { CABLES, KINDS, portsOf, shortPort } from "@/lib/sims/network/builder/catalog";
import { addDevice, builderOwnerId, builderStorageKey, connect, createBuilder, disconnect, moveDevice, parseBuilder, removeDevice, renameDevice, runCommand, serializeBuilder, setHostAddress } from "@/lib/sims/network/builder/engine";
import { banner, prompt } from "@/lib/sims/network/builder/cli";
import { cableFault, linkUp, send } from "@/lib/sims/network/builder/sim";
import type { BuilderProject } from "@/lib/sims/network/builder/projects/types";
import type { BuilderState, CableType, DeviceKind } from "@/lib/sims/network/builder/types";
import { lessonHref } from "@/lib/path/data";
import { parseIp } from "@/lib/sims/network/addressing";
import { whenProgressReady, writeLocal } from "@/lib/progress/account";
import { TopologyCanvas } from "./topology-canvas";
import type { SimulatorProps } from "@/lib/sims/registry";

/** A ping or tracert from a host: the path the first packet takes, so the canvas can show it moving. */
function packetFor(state: BuilderState, fromId: string, command: string) {
  const match = /^\s*(?:ping|tracert|traceroute)\s+(?:-\S+\s+)*(\d+\.\d+\.\d+\.\d+)\s*$/i.exec(command);
  const dst = match ? parseIp(match[1]) : null;
  if (dst === null) return null;
  const outcome = send(state, fromId, dst);
  const hops = "hops" in outcome ? outcome.hops : [];
  const path = [fromId, ...hops.map((hop) => hop.device)].filter((id, index, all) => id !== all[index - 1]);
  return { key: Date.now(), path, ok: outcome.kind === "reply" };
}

type Line = { prompt: string; command: string; output: string };

const darkField = "h-8 min-w-0 rounded border border-white/30 bg-[#0f1115] px-2 text-xs text-[#e6e6e6] outline-none focus-visible:ring-2 focus-visible:ring-[#9ecbff]";
const button = "inline-flex h-8 items-center gap-1 rounded border border-white/25 px-2 text-xs outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#9ecbff]";

export function NetworkBuilder({ builder: project, path, project: projectSlug, title, eyebrow, backHref }: SimulatorProps & { builder: BuilderProject }) {
  const fresh = useCallback(() => createBuilder(project.slug, project.devices, project.cables), [project]);
  const [state, setState] = useState<BuilderState>(fresh);
  const [selected, setSelected] = useState<string>(project.devices[0].id);
  const [lines, setLines] = useState<Record<string, Line[]>>({});
  const [input, setInput] = useState("");
  const [recall, setRecall] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [ticketOpen, setTicketOpen] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [message, setMessage] = useState("");
  const [packet, setPacket] = useState<{ key: number; path: string[]; ok: boolean } | null>(null);
  const [cableForm, setCableForm] = useState<{ a: string; aPort: string; b: string; bPort: string; type: CableType }>({ a: "", aPort: "", b: "", bPort: "", type: "straight" });
  const owner = useRef("guest");
  const scroller = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    void whenProgressReady().then(() => {
      if (cancelled) return;
      owner.current = builderOwnerId();
      let saved: BuilderState | null = null;
      try {
        saved = parseBuilder(localStorage.getItem(builderStorageKey(owner.current, project.slug)));
      } catch {
        saved = null;
      }
      if (saved && saved.project === project.slug) setState(saved);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [project.slug]);

  useEffect(() => {
    if (ready) writeLocal(builderStorageKey(owner.current, project.slug), serializeBuilder(state));
  }, [state, ready, project.slug]);

  useEffect(() => {
    const box = scroller.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [lines, selected]);

  const device = state.devices.find((item) => item.id === selected) ?? state.devices[0];
  const done = project.tasks.filter((task) => task.check(state)).length;
  const complete = done === project.tasks.length;

  const nodes = useMemo(() => state.devices.map((item) => ({ id: item.id, label: item.name, kind: item.kind, x: item.x, y: item.y, detail: item.kind })), [state.devices]);
  const links = useMemo(
    () => state.cables.map((cable) => ({ id: cable.id, a: cable.a.device, b: cable.b.device, state: (linkUp(state, cable.a) ? "up" : "down") as "up" | "down" })),
    [state],
  );

  const submit = useCallback(() => {
    const command = input;
    const result = runCommand(state, device.id, command);
    setState(result.state);
    setPacket(packetFor(result.state, device.id, command));
    setRecall(null);
    setInput("");
    const shown = prompt(device);
    if (result.output === "\u001bc") setLines((previous) => ({ ...previous, [device.id]: [] }));
    else setLines((previous) => ({ ...previous, [device.id]: [...(previous[device.id] ?? []), { prompt: shown, command, output: result.output }] }));
  }, [input, state, device]);

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      submit();
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const history = state.history[device.id] ?? [];
      if (!history.length) return;
      let next = recall;
      if (event.key === "ArrowUp") next = recall === null ? history.length - 1 : Math.max(0, recall - 1);
      else next = recall === null ? null : recall + 1 >= history.length ? null : recall + 1;
      setRecall(next);
      setInput(next === null ? "" : history[next]);
    }
  }

  function add(kind: DeviceKind) {
    const next = addDevice(state, kind);
    setState(next);
    setSelected(next.devices[next.devices.length - 1].id);
    setMessage(`Added ${next.devices[next.devices.length - 1].name}.`);
  }

  function remove() {
    if (device.fixed) return;
    setState(removeDevice(state, device.id));
    setSelected(state.devices[0].id);
    setMessage(`Removed ${device.name} and its cables.`);
  }

  function plug(event: FormEvent) {
    event.preventDefault();
    const result = connect(state, { device: cableForm.a, port: cableForm.aPort }, { device: cableForm.b, port: cableForm.bPort }, cableForm.type);
    if (result.error) {
      setMessage(result.error);
      return;
    }
    setState(result.state);
    const cable = result.state.cables[result.state.cables.length - 1];
    const fault = cableFault(result.state, cable);
    setMessage(fault ? `Cable plugged in, but the link is down: ${fault}` : "Cable plugged in.");
  }

  function reset() {
    if (!window.confirm("Reset the network to its starting state? Your work in this project will be lost.")) return;
    setState(fresh());
    setLines({});
    setSelected(project.devices[0].id);
    setSubmitted(false);
    setMessage("");
  }

  const occupied = (id: string, port: string) => state.cables.some((cable) => (cable.a.device === id && cable.a.port === port) || (cable.b.device === id && cable.b.port === port));
  const freePorts = (id: string) => {
    const found = state.devices.find((item) => item.id === id);
    return found ? portsOf(found.kind).filter((port) => !occupied(id, port)) : [];
  };

  // The packet path the learner has proved, shown from the live network.
  const traced = useMemo(() => {
    if (!project.pathTarget) return null;
    const proof = state.tests.find((item) => item.to === project.pathTarget && item.ok);
    const from = proof && state.devices.find((item) => item.id === proof.from);
    const dst = parseIp(project.pathTarget);
    if (!from || dst === null) return null;
    const outcome = send(state, from.id, dst);
    if (outcome.kind !== "reply") return null;
    return [from.name, ...outcome.hops.map((hop) => hop.name)];
  }, [state, project.pathTarget]);

  const host = device.kind === "pc" || device.kind === "server";
  const nic = device.ifaces.Ethernet0;

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#0f1115] text-[#e6e6e6]">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-white/15 bg-[#171a21] px-4 py-2">
        <Link href={backHref} className="text-sm text-[#9ecbff] underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#9ecbff]">
          Back to path
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-[#b4bac6]">{eyebrow}</p>
          <h1 className="truncate text-sm font-semibold">{title}</h1>
        </div>
        <p className="text-xs text-[#b4bac6]">HackLynx simulation · not affiliated with Cisco or Microsoft</p>
        <button type="button" onClick={reset} className={button}>
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset network
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div className="flex min-h-0 flex-1 flex-col overflow-auto">
          <section aria-label="Network builder" className="shrink-0 border-b border-white/15 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#b4bac6]">Add a device:</span>
              {KINDS.map((item) => (
                <button key={item.kind} type="button" onClick={() => add(item.kind)} className={button}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  {item.label}
                </button>
              ))}
              <span className="text-xs text-[#8a93a5]">Drag a device, or focus it and use the arrow keys. Green cable: link up. Red dashed: link down.</span>
            </div>
            <TopologyCanvas packet={packet} nodes={nodes} links={links} selected={device.id} onSelect={(id) => { setSelected(id); setInput(""); setRecall(null); }} onMove={(id, x, y) => setState((previous) => moveDevice(previous, id, x, y))} label="Network diagram" className="mt-2 h-56 md:h-64" />
            <form onSubmit={plug} className="mt-2 flex flex-wrap items-end gap-2 text-xs" aria-label="Run a cable">
              {(["a", "b"] as const).map((end) => (
                <fieldset key={end} className="flex items-end gap-1">
                  <legend className="sr-only">Cable end {end === "a" ? "one" : "two"}</legend>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[#b4bac6]">{end === "a" ? "From device" : "To device"}</span>
                    <select value={cableForm[end]} onChange={(event) => setCableForm((previous) => ({ ...previous, [end]: event.target.value, [`${end}Port`]: "" }))} className={darkField}>
                      <option value="">Choose</option>
                      {state.devices.map((item) => (
                        <option key={item.id} value={item.id}>{item.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[#b4bac6]">Port</span>
                    <select value={cableForm[`${end}Port` as "aPort" | "bPort"]} onChange={(event) => setCableForm((previous) => ({ ...previous, [`${end}Port`]: event.target.value }))} className={darkField}>
                      <option value="">Choose</option>
                      {freePorts(cableForm[end]).map((port) => (
                        <option key={port} value={port}>{port}</option>
                      ))}
                    </select>
                  </label>
                </fieldset>
              ))}
              <label className="flex flex-col gap-0.5">
                <span className="text-[#b4bac6]">Cable</span>
                <select value={cableForm.type} onChange={(event) => setCableForm((previous) => ({ ...previous, type: event.target.value as CableType }))} className={darkField}>
                  {CABLES.map((item) => (
                    <option key={item.type} value={item.type}>{item.label}</option>
                  ))}
                </select>
              </label>
              <button type="submit" disabled={!cableForm.a || !cableForm.b || !cableForm.aPort || !cableForm.bPort} className={`${button} disabled:opacity-50`}>
                Plug in cable
              </button>
            </form>
            <p role="status" aria-live="polite" className="mt-1 min-h-4 text-xs text-[#ffd479]">{message}</p>
            {state.cables.length ? (
              <ul aria-label="Cables" className="mt-1 grid gap-1 text-xs sm:grid-cols-2">
                {state.cables.map((cable) => {
                  const a = state.devices.find((item) => item.id === cable.a.device)!;
                  const b = state.devices.find((item) => item.id === cable.b.device)!;
                  const fault = cableFault(state, cable);
                  const up = linkUp(state, cable.a);
                  return (
                    <li key={cable.id} className="flex items-center gap-2 rounded bg-white/5 px-2 py-1">
                      <span className={up ? "text-[#7ee787]" : "text-[#ff8b8b]"}>{up ? "Up" : "Down"}</span>
                      <span className="min-w-0 flex-1">
                        {a.name} {shortPort(cable.a.port)} to {b.name} {shortPort(cable.b.port)} · {cable.type}
                        {fault ? <span className="block text-[#ffb3b3]">{fault}</span> : null}
                      </span>
                      <button type="button" aria-label={`Remove cable ${a.name} ${shortPort(cable.a.port)} to ${b.name} ${shortPort(cable.b.port)}`} onClick={() => setState((previous) => disconnect(previous, cable.id))} className="rounded p-1 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#9ecbff]">
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </section>
          <section aria-label={`${device.name} console`} className="flex min-h-[18rem] flex-1 flex-col" onClick={() => inputRef.current?.focus()}>
            <div className="flex flex-wrap items-center gap-2 border-b border-white/15 bg-[#13161c] px-3 py-1.5 text-xs">
              <span className="font-semibold">{device.name}</span>
              <span className="text-[#b4bac6]">{KINDS.find((item) => item.kind === device.kind)?.label}</span>
              {!device.fixed ? (
                <>
                  <label className="flex items-center gap-1">
                    <span className="text-[#b4bac6]">Name</span>
                    <input defaultValue={device.name} key={`${device.id}-${device.name}`} onBlur={(event) => setState((previous) => renameDevice(previous, device.id, event.target.value))} className={`${darkField} w-24`} spellCheck={false} autoComplete="off" />
                  </label>
                  <button type="button" onClick={remove} className={button}>
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove device
                  </button>
                </>
              ) : null}
              {host ? (
                <form
                  className="flex flex-wrap items-center gap-1"
                  aria-label={`${device.name} network adapter settings`}
                  onSubmit={(event) => {
                    event.preventDefault();
                    const data = new FormData(event.currentTarget);
                    setState((previous) => setHostAddress(previous, device.id, String(data.get("ip") ?? ""), String(data.get("mask") ?? ""), String(data.get("gateway") ?? "")));
                    setMessage(`Saved the network settings of ${device.name}.`);
                  }}
                  key={`${device.id}-${nic.ip}-${nic.mask}-${device.gateway}`}
                >
                  {([["ip", "IP address", nic.ip], ["mask", "Subnet mask", nic.mask], ["gateway", "Default gateway", device.gateway]] as const).map(([name, label, value]) => (
                    <label key={name} className="flex items-center gap-1">
                      <span className="text-[#b4bac6]">{label}</span>
                      <input name={name} defaultValue={value} inputMode="decimal" autoComplete="off" spellCheck={false} className={`${darkField} w-28 font-mono`} />
                    </label>
                  ))}
                  <button type="submit" className={button}>Apply</button>
                </form>
              ) : null}
            </div>
            <div ref={scroller} className="min-h-0 flex-1 overflow-auto p-4 font-mono text-sm leading-relaxed">
              <pre className="whitespace-pre-wrap break-words text-[#b4bac6]">{banner(device)}</pre>
              <div role="log" aria-live="polite" aria-label={`${device.name} output`}>
                {(lines[device.id] ?? []).map((line, index) => (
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
                <label htmlFor="builder-input" className="shrink-0 text-[#7ee787]">
                  <span className="sr-only">Command prompt: </span>
                  {prompt(device)}
                </label>
                <input id="builder-input" ref={inputRef} value={input} autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false} onChange={(event) => setInput(event.target.value)} onKeyDown={onKeyDown} className="min-w-0 flex-1 bg-transparent font-mono text-sm text-[#e6e6e6] caret-[#e6e6e6] outline-none" />
              </div>
            </div>
          </section>
        </div>
        <aside aria-label="Ticket" className="max-h-[45vh] shrink-0 overflow-auto border-t border-white/15 bg-[#fff] text-[#1b1b1b] md:max-h-none md:w-80 md:border-l md:border-t-0">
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
              <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">THE NETWORK</h3>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-[#3f3f46]">
                {project.facts.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              {traced ? (
                <>
                  <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">PATH YOUR PING TOOK</h3>
                  <p className="mt-1 text-xs">{traced.join(" → ")}</p>
                  <p className="mt-1 text-xs text-[#3f3f46]">Switches pass frames along inside a LAN without appearing as a hop; each router is one hop.</p>
                </>
              ) : null}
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
              <button type="button" disabled={!complete} onClick={() => setSubmitted(true)} className="mt-3 h-8 rounded bg-[#0067c0] px-3 text-sm font-semibold text-white outline-none hover:bg-[#005a9e] focus-visible:ring-2 focus-visible:ring-[#0067c0] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-[#9a9a9a]">
                Submit project
              </button>
              {submitted && complete ? (
                <div role="status" className="mt-2 flex items-center gap-2 text-sm font-semibold text-[#0b6a0b]">
                  <Mascot mood="celebrate" size={48} />
                  <p>All tasks are complete. Nice work.</p>
                </div>
              ) : null}
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
