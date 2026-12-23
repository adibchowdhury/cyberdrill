"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import Link from "next/link";
import { Mascot } from "@/components/brand/mascot";
import { Cable as CableIcon, Check, ChevronDown, ChevronUp, Plus, RotateCcw, Settings, Trash2, X } from "lucide-react";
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
import { FINISH_CURRENT, allows, currentTask, hintFor, notesFor, stepFor } from "@/lib/sims/network/builder/pilot/guidance";
import type { Step } from "@/lib/sims/network/builder/pilot/guidance";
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

const STEP_TEXT: Record<string, string> = {
  add: "press the PC button, then the Switch button, below.",
  cable: "choose a cable below, then drag between two devices in the diagram.",
  address: "open the PC's IP settings below.",
  gateway: "click the PC's command prompt and ping the gateway.",
  mail: "ping the mail service from the PC's command prompt.",
};

const darkField = "h-8 min-w-0 rounded border border-white/30 bg-[#0f1115] px-2 text-xs text-[#e6e6e6] outline-none focus-visible:ring-2 focus-visible:ring-[#9ecbff]";
const tool = "inline-flex h-8 items-center gap-1 rounded border border-[#9a9a9a] bg-white px-2 text-xs text-[#1b1b1b] outline-none hover:bg-[#f3f3f3] focus-visible:ring-2 focus-visible:ring-[#0067c0]";
const button = "inline-flex h-8 items-center gap-1 rounded border border-white/25 px-2 text-xs outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#9ecbff]";

export function NetworkBuilder({ builder: project, path, project: projectSlug, title, eyebrow, backHref, next }: SimulatorProps & { builder: BuilderProject }) {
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
  const [cableType, setCableType] = useState<CableType | null>(null);
  const [cableFrom, setCableFrom] = useState<string | null>(null);
  const [ends, setEnds] = useState<{ a: string; b: string; aPort: string; bPort: string } | null>(null);
  const [ipFor, setIpFor] = useState<string | null>(null);
  const [stuckAt, setStuckAt] = useState<string | null>(null);
  const [dismissedAt, setDismissedAt] = useState<string | null>(null);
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
  const current = currentTask(project, state);
  const pointAt = stepFor(project, state);
  const may = (step: Step) => allows(project, state, step);
  const point = (step: Step) => (pointAt === step ? " ring-2 ring-[#ffd166] animate-pulse" : "");
  const locked = (step: Step) => {
    if (may(step)) return false;
    setMessage(FINISH_CURRENT);
    return true;
  };

  const notes = useMemo(() => notesFor(state), [state]);
  const progressKey = `${done}-${state.cables.length}-${state.devices.length}-${state.tests.length}`;
  const stuckHint = stuckAt === progressKey && !complete ? hintFor(project, state) : null;
  useEffect(() => {
    if (!ready || complete) return;
    const timer = window.setTimeout(() => setStuckAt(progressKey), 45000);
    return () => window.clearTimeout(timer);
  }, [progressKey, ready, complete]);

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
    if (locked("device")) return;
    const next = addDevice(state, kind);
    setState(next);
    setSelected(next.devices[next.devices.length - 1].id);
    setMessage(`Added ${next.devices[next.devices.length - 1].name}.`);
  }

  function remove() {
    if (device.fixed || locked("device")) return;
    setState(removeDevice(state, device.id));
    setSelected(state.devices[0].id);
    setMessage(`Removed ${device.name} and its cables.`);
  }

  function startCable(from: string, to: string) {
    if (!cableType || locked("cable")) return;
    if (!from) {
      setCableFrom(to);
      setMessage(`Cable started at ${state.devices.find((item) => item.id === to)?.name}. Choose the device at the other end.`);
      return;
    }
    if (from === to) {
      setCableFrom(null);
      setMessage("Cable cancelled.");
      return;
    }
    setCableFrom(null);
    setEnds({ a: from, b: to, aPort: freePorts(from)[0] ?? "", bPort: freePorts(to)[0] ?? "" });
  }

  function plugIn() {
    if (!ends || !cableType) return;
    const result = connect(state, { device: ends.a, port: ends.aPort }, { device: ends.b, port: ends.bPort }, cableType);
    if (result.error) {
      setMessage(result.error);
      return;
    }
    setState(result.state);
    const cable = result.state.cables[result.state.cables.length - 1];
    const fault = cableFault(result.state, cable);
    setMessage(fault ? `Cable plugged in, but the link is down: ${fault}` : "Cable plugged in. The link is up.");
    setEnds(null);
    setCableType(null);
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


  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#0f1115] text-[#e6e6e6]">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-white/15 bg-[#171a21] px-4 py-2">
        <Link href={backHref} className="text-sm text-[#9ecbff] underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#9ecbff]">
          Back to learning path
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-[#b4bac6]">{eyebrow}</p>
          <h1 className="truncate text-sm font-semibold">{title}</h1>
        </div>
        {next ? (
          <Link href={next.href} className={button}>
            Next module
          </Link>
        ) : null}
        <button type="button" onClick={reset} className={button}>
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Start over
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <aside aria-label="Ticket" className="order-first max-h-[40vh] shrink-0 overflow-auto border-b border-white/15 bg-[#fff] text-[#1b1b1b] md:max-h-none md:w-80 md:border-b-0 md:border-r">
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
              <p className="mt-1 text-xs text-[#5f5f5f]">{project.ticket.priority} priority · From {project.ticket.from}</p>
              <blockquote className="mt-2">{project.ticket.request}</blockquote>
              <h3 className="mt-3 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">TASKS</h3>
              <ol className="mt-1 space-y-2">
                {project.tasks.map((task) => {
                  const taskDone = task.check(state);
                  const isCurrent = current?.id === task.id;
                  const isLocked = !taskDone && !isCurrent; // not started yet: shown as a plain open circle
                  return (
                    <li key={task.id} aria-current={isCurrent ? "step" : undefined} className={`flex items-start gap-2 rounded px-1.5 py-1 ${isCurrent ? "bg-[#fff4d1] ring-1 ring-[#e0a800]" : ""} ${isLocked ? "text-[#5f5f5f]" : ""}`}>
                      <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full ${taskDone ? "bg-[#107c10] text-white" : isCurrent ? "border-2 border-[#b07d00]" : "border border-[#9a9a9a]"}`} aria-hidden="true">
                        {taskDone ? <Check className="h-3 w-3" /> : null}
                      </span>
                      <span>
                        <span className="sr-only">{taskDone ? "Complete. " : isCurrent ? "Current task. " : "Not started yet. "}</span>
                        {task.title}
                        {isCurrent ? <span className="mt-0.5 block text-xs font-semibold text-[#8a5d00]">Start here: {STEP_TEXT[task.id]}</span> : null}
                        {isCurrent ? (
                          <span className="mt-2 block space-y-2">
                            {pointAt === "device" ? (
                              <span className="flex flex-wrap gap-1.5">
                                {KINDS.filter((item) => item.kind === "pc" || item.kind === "switch").map((item) => (
                                  <button key={item.kind} type="button" onClick={() => add(item.kind)} className={`${tool}${point("device")}`}>
                                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                    {item.label}
                                  </button>
                                ))}
                              </span>
                            ) : null}
                            {pointAt === "cable" ? (
                              <span role="group" aria-label="Cables" className="flex flex-wrap gap-1.5">
                                {CABLES.filter((item) => item.type === "straight" || item.type === "crossover" || item.type === "fibre").map((item) => (
                                  <button key={item.type} type="button" aria-pressed={cableType === item.type} onClick={() => { if (locked("cable")) return; setCableType(cableType === item.type ? null : item.type); setCableFrom(null); setEnds(null); }} className={`${tool} ${cableType === item.type ? "border-[#b07d00] bg-[#fff4d1]" : ""}${point("cable")}`}>
                                    <CableIcon className="h-3.5 w-3.5" aria-hidden="true" />
                                    {item.label}
                                  </button>
                                ))}
                              </span>
                            ) : null}
                            {pointAt === "cable" ? <span className="block text-xs text-[#5f5f5f]">{cableType ? "Drag from one device to another, or press Enter on one device and then on the other." : "Choose a cable, then connect two devices."}</span> : null}
                            {pointAt === "address" ? (
                              <span className="flex flex-wrap gap-1.5">
                                <button type="button" onClick={() => { const pc = device.kind === "pc" && !device.fixed ? device : state.devices.find((item) => item.kind === "pc" && !item.fixed); if (pc && !locked("address")) { setSelected(pc.id); setIpFor(pc.id); } }} className={`${tool}${point("address")}`}>
                                  <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                                  IP settings
                                </button>
                              </span>
                            ) : null}
                          </span>
                        ) : null}
                        {isLocked ? null : (
                          <a className="mt-0.5 block text-xs text-[#0067c0] underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#0067c0]" href={lessonHref(path, projectSlug, `lesson-${task.lesson}`)} target="_blank" rel="noreferrer">
                            Review lesson {task.lesson}
                          </a>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ol>
              <div className="mt-4" role="progressbar" aria-valuemin={0} aria-valuemax={project.tasks.length} aria-valuenow={done} aria-label={`${done} of ${project.tasks.length} tasks`}>
                <div className="h-1.5 overflow-hidden rounded-full bg-[#e5e5e5]">
                  <div className="h-full bg-[#107c10]" style={{ width: `${(done / project.tasks.length) * 100}%` }} />
                </div>
              </div>
              <button type="button" disabled={!complete} onClick={() => setSubmitted(true)} className="mt-3 h-8 rounded bg-[#0067c0] px-3 text-sm font-semibold text-white outline-none hover:bg-[#005a9e] focus-visible:ring-2 focus-visible:ring-[#0067c0] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-[#9a9a9a]">
                Submit project
              </button>
              <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">THE NETWORK</h3>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
                {project.facts.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">REQUIREMENTS</h3>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
                {project.ticket.requirements.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              {traced ? (
                <>
                  <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">PATH YOUR PING TOOK</h3>
                  <p className="mt-1 text-xs">{traced.join(" → ")}</p>
                  <p className="mt-1 text-xs text-[#5f5f5f]">Switches pass frames along inside a LAN without appearing as a hop; each router is one hop.</p>
                </>
              ) : null}
              {complete ? (
                <div role="status" className="mt-2 flex items-center gap-2 text-sm font-semibold text-[#0b6a0b]">
                  <Mascot mood="celebrate" size={48} />
                  <p>{submitted ? "Ticket complete. Nice work." : "Every task is done. Submit the ticket."}</p>
                </div>
              ) : null}
            </div>
          ) : null}
        </aside>
        <div className="flex min-h-0 flex-1 flex-col overflow-auto">
          <section aria-label="Network builder" className="shrink-0 border-b border-white/15 p-3">
            <p className="text-xs text-[#8a93a5]">Drag a device, or focus it and use the arrow keys. Green cable: link up. Red dashed: link down. Double-click a PC for its IP settings.</p>
            <TopologyCanvas packet={packet} cableMode={Boolean(cableType)} onCable={startCable} cableFrom={cableFrom} onDoubleClick={(id) => { setSelected(id); const found = state.devices.find((item) => item.id === id); if (found && (found.kind === "pc" || found.kind === "server") && !locked("address")) setIpFor(id); }} nodes={nodes} links={links} selected={device.id} onSelect={(id) => { setSelected(id); setInput(""); setRecall(null); }} onMove={(id, x, y) => setState((previous) => moveDevice(previous, id, x, y))} label="Network diagram" className="mt-2 h-56 md:h-64" />
            <p role="status" aria-live="polite" className="mt-1 min-h-4 text-xs text-[#ffd479]">{message}</p>
            {notes.length ? (
              <ul aria-label="Things to check" className="mt-1 space-y-0.5 text-xs text-[#ffd479]">
                {notes.map((note) => (
                  <li key={note}>• {note}</li>
                ))}
              </ul>
            ) : null}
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
                      {a.fixed && b.fixed ? null : <button type="button" aria-label={`Remove cable ${a.name} ${shortPort(cable.a.port)} to ${b.name} ${shortPort(cable.b.port)}`} onClick={() => { if (!locked("cable")) setState((previous) => disconnect(previous, cable.id)); }} className="rounded p-1 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#9ecbff]">
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>}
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
                <input id="builder-input" ref={inputRef} value={input} autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false} onChange={(event) => setInput(event.target.value)} onKeyDown={onKeyDown} readOnly={!may("console")} placeholder={may("console") ? "" : "Finish the current task first"} className={`min-w-0 flex-1 bg-transparent font-mono text-sm text-[#e6e6e6] caret-[#e6e6e6] outline-none${pointAt === "console" ? " ring-2 ring-[#ffd166]" : ""}`} />
              </div>
            </div>
          </section>
        </div>
      </div>
      {ends ? (
        <div role="dialog" aria-modal="true" aria-label="Choose the ports for this cable" className="absolute inset-0 z-50 grid place-items-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded border border-white/25 bg-[#171a21] p-4 text-sm">
            <h2 className="flex items-center gap-2 text-base font-semibold"><CableIcon className="h-4 w-4" aria-hidden="true" />Plug in a {CABLES.find((item) => item.type === cableType)?.label.toLowerCase()} cable</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {(["a", "b"] as const).map((end) => {
                const dev = state.devices.find((item) => item.id === ends[end])!;
                const port = end === "a" ? "aPort" : "bPort";
                return (
                  <fieldset key={end}>
                    <legend className="mb-1 font-semibold">{dev.name}</legend>
                    <div className="flex flex-wrap gap-1">
                      {portsOf(dev.kind).map((name) => {
                        const taken = occupied(dev.id, name);
                        return (
                          <button key={name} type="button" disabled={taken} aria-pressed={ends[port] === name} onClick={() => setEnds({ ...ends, [port]: name })} className={`${button} font-mono disabled:opacity-40 ${ends[port] === name ? "border-[#ffd166] bg-[#4a3b10]" : ""}`}>
                            {shortPort(name)}
                            {taken ? <span className="sr-only"> (in use)</span> : null}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                );
              })}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setEnds(null)} className={button}>Cancel</button>
              <button type="button" disabled={!ends.aPort || !ends.bPort} onClick={plugIn} className={`${button} border-[#9ecbff] disabled:opacity-50`}>Plug in</button>
            </div>
          </div>
        </div>
      ) : null}
      {ipFor ? <IpDialog key={ipFor} device={state.devices.find((item) => item.id === ipFor)!} onClose={() => setIpFor(null)} onSave={(ip, mask, gateway) => { setState((previous) => setHostAddress(previous, ipFor, ip, mask, gateway)); setMessage("Saved the network settings."); setIpFor(null); }} /> : null}
      {stuckHint && dismissedAt !== progressKey ? (
        <div role="status" className="absolute bottom-4 left-4 z-40 flex max-w-sm items-start gap-2 rounded border border-[#ffd166]/60 bg-[#171a21] p-3 text-sm shadow-lg">
          <Mascot mood="puzzled" size={44} />
          <p className="flex-1"><span className="block text-xs font-semibold text-[#ffd166]">A hint from the lynx</span>{stuckHint}</p>
          <button type="button" aria-label="Dismiss hint" onClick={() => setDismissedAt(progressKey)} className="rounded p-1 hover:bg-white/10"><X className="h-4 w-4" aria-hidden="true" /></button>
        </div>
      ) : null}
    </div>
  );
}

function IpDialog({ device, onClose, onSave }: { device: BuilderState["devices"][number]; onClose: () => void; onSave: (ip: string, mask: string, gateway: string) => void }) {
  const nic = device.ifaces.Ethernet0;
  const [ip, setIp] = useState(nic?.ip ?? "");
  const [mask, setMask] = useState(nic?.mask ?? "");
  const [gateway, setGateway] = useState(device.gateway ?? "");
  const field = "h-8 w-44 rounded border border-[#7a7a7a] bg-white px-2 font-mono text-sm text-[#1b1b1b] outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]";
  return (
    <div role="dialog" aria-modal="true" aria-label={`${device.name} Internet Protocol Version 4 (TCP/IPv4) Properties`} onKeyDown={(event) => { if (event.key === "Escape") onClose(); }} className="absolute inset-0 z-50 grid place-items-center bg-black/60 p-4">
      <form onSubmit={(event) => { event.preventDefault(); onSave(ip.trim(), mask.trim(), gateway.trim()); }} className="w-full max-w-md rounded-md border border-[#9a9a9a] bg-[#f0f0f0] text-[#1b1b1b] shadow-2xl">
        <div className="rounded-t-md bg-white px-3 py-2 text-sm font-semibold">{device.name}: Internet Protocol Version 4 (TCP/IPv4) Properties</div>
        <div className="space-y-3 p-4 text-sm">
          <p className="text-xs">Enter the IP settings for this computer. Ask the network administrator which values to use.</p>
          {([["IP address", ip, setIp, true], ["Subnet mask", mask, setMask, false], ["Default gateway", gateway, setGateway, false]] as const).map(([label, value, set, first]) => (
            <label key={label} className="flex items-center justify-between gap-2">
              <span>{label}:</span>
              <input autoFocus={first} value={value} onChange={(event) => set(event.target.value)} inputMode="decimal" autoComplete="off" spellCheck={false} className={field} />
            </label>
          ))}
        </div>
        <div className="flex justify-end gap-2 border-t border-[#d0d0d0] px-4 py-3">
          <button type="submit" className="h-8 rounded border border-[#0067c0] bg-[#0067c0] px-4 text-sm text-white outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0] focus-visible:ring-offset-2">OK</button>
          <button type="button" onClick={onClose} className="h-8 rounded border border-[#7a7a7a] bg-[#e1e1e1] px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]">Cancel</button>
        </div>
      </form>
    </div>
  );
}
