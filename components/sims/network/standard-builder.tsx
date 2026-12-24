"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import Link from "next/link";
import { ArrowRight, Cable as CableIcon, Check, Plus, RotateCcw, Settings, ShieldCheck, SquareTerminal, Trash2, X } from "lucide-react";
import { Mascot } from "@/components/brand/mascot";
import { chromeBar, chromeButton, simFont } from "@/components/sim/chrome";
import { CABLES, KINDS, portsOf, shortPort } from "@/lib/sims/network/builder/catalog";
import { addDevice, builderOwnerId, builderStorageKey, connect, createBuilder, disconnect, moveDevice, parseBuilder, removeDevice, runCommand, serializeBuilder, setHostAddress } from "@/lib/sims/network/builder/engine";
import { banner, prompt } from "@/lib/sims/network/builder/cli";
import { cableFault, linkUp, send } from "@/lib/sims/network/builder/sim";
import type { BuilderProject } from "@/lib/sims/network/builder/projects/types";
import type { BuilderState, CableType, DeviceKind } from "@/lib/sims/network/builder/types";
import { lessonHref } from "@/lib/path/data";
import { parseIp } from "@/lib/sims/network/addressing";
import { whenProgressReady, writeLocal } from "@/lib/progress/account";
import { FINISH_CURRENT, allows, currentTask, hintFor, notesFor, stepFor } from "@/lib/sims/network/builder/pilot/guidance";
import type { Step } from "@/lib/sims/network/builder/pilot/guidance";
import type { SimulatorProps } from "@/lib/sims/registry";
import { LabCanvas } from "./lab-canvas";
import type { LabNode } from "./lab-canvas";
import { RecordTasks } from "@/components/path/record-tasks";

/*
 * The network builder on the owner's project standard (as C-P1, components/sims/cyber/office-sim.tsx): the
 * Windows simulator's top bar, one white context card on the left with the ticket, the tasks and, under the
 * current task, everything that task uses; the network lab takes the rest. Only projects that set `standard`
 * use this screen; the others keep NetworkBuilder. Same engine, checks, guidance and saved progress.
 */

/** A ping or tracert from a host: the path the first packet takes, so the canvas can show it moving. */
function packetFor(state: BuilderState, fromId: string, command: string) {
  const match = /^\s*(?:ping|tracert|traceroute)\s+(?:-\S+\s+)*(\d+\.\d+\.\d+\.\d+)\s*$/i.exec(command);
  const dst = match ? parseIp(match[1]) : null;
  if (dst === null) return null;
  const outcome = send(state, fromId, dst);
  const hops = "hops" in outcome ? outcome.hops : [];
  const routed = [fromId, ...hops.map((hop) => hop.device)].filter((id, index, all) => id !== all[index - 1]);
  // Routers are hops; the switches between them are not, but the packet still crosses them on the cables.
  const path = routed.flatMap((id, index) => (index === 0 ? [id] : alongCables(state, routed[index - 1], id).slice(1)));
  return { key: Date.now(), path, ok: outcome.kind === "reply" };
}

/** The devices a frame crosses on the cables from one device to another, both ends included (shortest way). */
function alongCables(state: BuilderState, from: string, to: string): string[] {
  const previous = new Map<string, string>([[from, from]]);
  const queue = [from];
  while (queue.length) {
    const at = queue.shift()!;
    if (at === to) break;
    for (const cable of state.cables) {
      const other = cable.a.device === at ? cable.b.device : cable.b.device === at ? cable.a.device : null;
      if (other && !previous.has(other)) {
        previous.set(other, at);
        queue.push(other);
      }
    }
  }
  if (!previous.has(to)) return [from, to];
  const way = [to];
  while (way[0] !== from) way.unshift(previous.get(way[0])!);
  return way;
}

type Line = { prompt: string; command: string; output: string };

/** The one instruction for the current task. */
const INSTRUCTION: Record<string, string> = {
  add: "Add the two devices Marta's desk needs: press PC, then Switch.",
  cable: "Pick a cable type, then drag from one device to the other in the diagram (or press Enter on each device). Cable the PC to the switch, then the switch to R1.",
  address: "Open the PC's IP settings and enter the office address, mask and default gateway.",
  gateway: "Open the PC's command prompt and ping the gateway.",
  mail: "From the same command prompt, ping the mail service.",
};

const label = "text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]";
const link = "text-xs text-[#0067c0] underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#0067c0]";
/** An item the learner uses: clearly enabled, as C-P1's tags and safeguards. */
const item = "inline-flex h-8 items-center gap-1.5 rounded border border-[#8a8a8a] bg-white px-2.5 text-xs font-semibold text-[#1b1b1b] outline-none hover:border-[#0067c0] hover:bg-[#eff6fc] focus-visible:ring-2 focus-visible:ring-[#0067c0]";
const itemOn = "inline-flex h-8 items-center gap-1.5 rounded border border-[#0067c0] bg-[#eff6fc] px-2.5 text-xs font-semibold text-[#003e73] outline-none ring-1 ring-[#0067c0] focus-visible:ring-2 focus-visible:ring-[#0067c0]";
const dialogButton = "inline-flex h-8 items-center rounded border border-[#d1d1d1] bg-white px-3 text-sm text-[#1b1b1b] outline-none hover:bg-[#f5f5f5] focus-visible:ring-2 focus-visible:ring-[#0067c0]";
const dialogPrimary = "inline-flex h-8 items-center rounded bg-[#0067c0] px-4 text-sm font-semibold text-white outline-none hover:bg-[#005a9e] focus-visible:ring-2 focus-visible:ring-[#0067c0] focus-visible:ring-offset-2 disabled:bg-[#c4c4c4]";

export function StandardNetworkBuilder({ builder: project, path, project: projectSlug, title, eyebrow, backHref, next }: SimulatorProps & { builder: BuilderProject }) {
  const fresh = useCallback(() => createBuilder(project.slug, project.devices, project.cables), [project]);
  const [state, setState] = useState<BuilderState>(fresh);
  const [selected, setSelected] = useState<string>(project.devices[0].id);
  const [lines, setLines] = useState<Record<string, Line[]>>({});
  const [input, setInput] = useState("");
  const [recall, setRecall] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const [packet, setPacket] = useState<{ key: number; path: string[]; ok: boolean } | null>(null);
  const [cableType, setCableType] = useState<CableType | null>(null);
  const [cableFrom, setCableFrom] = useState<string | null>(null);
  const [ends, setEnds] = useState<{ a: string; b: string; aPort: string; bPort: string } | null>(null);
  const [ipFor, setIpFor] = useState<string | null>(null);
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [stuckAt, setStuckAt] = useState<string | null>(null);
  const owner = useRef("guest");
  const scroller = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const zones = project.standard?.zones ?? [];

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
  }, [lines, selected, consoleOpen]);

  const device = state.devices.find((entry) => entry.id === selected) ?? state.devices[0];
  const results = project.tasks.map((task) => task.check(state));
  const done = results.filter(Boolean).length;
  const complete = done === project.tasks.length;
  const current = currentTask(project, state);
  const pointAt = stepFor(project, state);
  const may = (step: Step) => allows(project, state, step);
  const locked = (step: Step) => {
    if (may(step)) return false;
    setMessage(FINISH_CURRENT);
    return true;
  };
  const learnerPc = state.devices.find((entry) => entry.kind === "pc" && !entry.fixed) ?? null;
  const showConsole = pointAt === "console" || consoleOpen;

  const notes = useMemo(() => notesFor(state), [state]);
  const progressKey = `${done}-${state.cables.length}-${state.devices.length}-${state.tests.length}`;
  const stuckHint = stuckAt === progressKey && !complete ? hintFor(project, state) : null;
  useEffect(() => {
    if (!ready || complete) return;
    const timer = window.setTimeout(() => setStuckAt(progressKey), 45000);
    return () => window.clearTimeout(timer);
  }, [progressKey, ready, complete]);

  const nodes = useMemo<LabNode[]>(
    () =>
      state.devices.map((entry) => {
        const ports = portsOf(entry.kind);
        const used = state.cables.flatMap((cable) => [cable.a, cable.b]).filter((end) => end.device === entry.id);
        const ip = entry.ifaces.Ethernet0?.ip;
        return {
          id: entry.id,
          label: entry.name,
          kind: entry.kind,
          x: entry.x,
          y: entry.y,
          detail: entry.kind === "pc" || entry.kind === "server" ? ip || "no address yet" : entry.kind === "router" ? entry.ifaces["GigabitEthernet0/0"]?.ip || undefined : undefined,
          usedPorts: used.map((end) => ({ index: ports.indexOf(end.port), up: linkUp(state, end) })),
        };
      }),
    [state],
  );
  const links = useMemo(() => state.cables.map((cable) => ({ id: cable.id, a: cable.a.device, b: cable.b.device, up: linkUp(state, cable.a), label: `${shortPort(cable.a.port)} – ${shortPort(cable.b.port)}` })), [state]);

  const submit = useCallback(() => {
    const command = input;
    if (!command.trim()) return;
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
      let following = recall;
      if (event.key === "ArrowUp") following = recall === null ? history.length - 1 : Math.max(0, recall - 1);
      else following = recall === null ? null : recall + 1 >= history.length ? null : recall + 1;
      setRecall(following);
      setInput(following === null ? "" : history[following]);
    }
  }

  function add(kind: DeviceKind) {
    if (locked("device")) return;
    let after = addDevice(state, kind);
    const added = after.devices[after.devices.length - 1];
    const spot = project.standard?.place[kind];
    if (spot && !state.devices.some((entry) => entry.kind === kind && !entry.fixed)) after = moveDevice(after, added.id, spot.x, spot.y);
    setState(after);
    setSelected(added.id);
    setMessage(`Added ${added.name}.`);
  }

  function remove(id: string) {
    const target = state.devices.find((entry) => entry.id === id);
    if (!target || target.fixed || locked("device")) return;
    setState(removeDevice(state, id));
    setSelected(state.devices[0].id);
    setMessage(`Removed ${target.name} and its cables.`);
  }

  function chooseCable(type: CableType) {
    if (locked("cable")) return;
    setCableType(cableType === type ? null : type);
    setCableFrom(null);
    setEnds(null);
    setMessage(cableType === type ? "" : `${CABLES.find((entry) => entry.type === type)?.label} cable picked up. Drag from one device to the other.`);
  }

  function startCable(from: string, to: string) {
    if (!cableType || locked("cable")) return;
    if (!from) {
      setCableFrom(to);
      setMessage(`Cable started at ${state.devices.find((entry) => entry.id === to)?.name}. Now choose the device at the other end.`);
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

  function openConsole() {
    if (!learnerPc || locked("console")) return;
    setSelected(learnerPc.id);
    setConsoleOpen(true);
    inputRef.current?.focus();
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }

  function reset() {
    setState(fresh());
    setLines({});
    setSelected(project.devices[0].id);
    setCableType(null);
    setCableFrom(null);
    setConsoleOpen(false);
    setMessage("");
  }

  const occupied = (id: string, port: string) => state.cables.some((cable) => (cable.a.device === id && cable.a.port === port) || (cable.b.device === id && cable.b.port === port));
  const freePorts = (id: string) => {
    const found = state.devices.find((entry) => entry.id === id);
    return found ? portsOf(found.kind).filter((port) => !occupied(id, port)) : [];
  };

  // Escape puts the cable down
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape" || ends || ipFor) return;
      setCableType(null);
      setCableFrom(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ends, ipFor]);

  // The packet path the learner has proved, shown from the live network.
  const traced = useMemo(() => {
    if (!project.pathTarget) return null;
    const proof = state.tests.find((entry) => entry.to === project.pathTarget && entry.ok);
    const from = proof && state.devices.find((entry) => entry.id === proof.from);
    const dst = parseIp(project.pathTarget);
    if (!from || dst === null) return null;
    const outcome = send(state, from.id, dst);
    if (outcome.kind !== "reply") return null;
    return [from.name, ...outcome.hops.map((hop) => hop.name)];
  }, [state, project.pathTarget]);

  const learnerCables = state.cables.filter((cable) => !(state.devices.find((entry) => entry.id === cable.a.device)?.fixed && state.devices.find((entry) => entry.id === cable.b.device)?.fixed));
  const pointDevices = pointAt === "cable" ? state.devices.filter((entry) => !entry.fixed || entry.id === "r1").map((entry) => entry.id) : pointAt === "address" || pointAt === "console" ? (learnerPc ? [learnerPc.id] : []) : [];

  /** Everything the current task uses, under it in the ticket. */
  const workArea = (
    <div className="mt-2 space-y-3 border-l-2 border-[#0067c0] pl-3">
      <p className="text-[13px] leading-normal text-[#1b1b1b]">{current ? INSTRUCTION[current.id] : null}</p>
      {pointAt === "device" ? (
        <div role="group" aria-label="Devices to add" className="flex flex-wrap gap-1.5">
          {KINDS.filter((entry) => entry.kind === "pc" || entry.kind === "switch").map((entry) => {
            const have = state.devices.some((found) => found.kind === entry.kind && !found.fixed);
            return (
              <button key={entry.kind} type="button" onClick={() => add(entry.kind)} className={item}>
                {have ? <Check className="h-3.5 w-3.5 text-[#107c10]" aria-hidden="true" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                {entry.label}
                {have ? <span className="sr-only"> (added)</span> : null}
              </button>
            );
          })}
        </div>
      ) : null}
      {pointAt === "cable" ? (
        <div role="group" aria-label="Cables" className="flex flex-wrap gap-1.5">
          {CABLES.filter((entry) => entry.type === "straight" || entry.type === "crossover" || entry.type === "fibre").map((entry) => (
            <button key={entry.type} type="button" aria-pressed={cableType === entry.type} onClick={() => chooseCable(entry.type)} className={cableType === entry.type ? itemOn : item}>
              <CableIcon className="h-3.5 w-3.5" aria-hidden="true" />
              {entry.label}
            </button>
          ))}
        </div>
      ) : null}
      {pointAt === "address" ? (
        <button type="button" onClick={() => learnerPc && !locked("address") && (setSelected(learnerPc.id), setIpFor(learnerPc.id))} className={item}>
          <Settings className="h-3.5 w-3.5" aria-hidden="true" />
          {learnerPc ? `${learnerPc.name} IP settings` : "IP settings"}
        </button>
      ) : null}
      {pointAt === "console" ? (
        <button type="button" onClick={openConsole} className={item}>
          <SquareTerminal className="h-3.5 w-3.5" aria-hidden="true" />
          {learnerPc ? `Open ${learnerPc.name} command prompt` : "Open the PC's command prompt"}
        </button>
      ) : null}
      {pointAt === "cable" && learnerCables.length ? (
        <ul aria-label="Your cables" className="space-y-1 text-xs">
          {learnerCables.map((cable) => {
            const a = state.devices.find((entry) => entry.id === cable.a.device)!;
            const b = state.devices.find((entry) => entry.id === cable.b.device)!;
            const up = linkUp(state, cable.a);
            return (
              <li key={cable.id} className="flex items-center gap-2 rounded border border-[#e5e5e5] bg-[#f9f9f9] px-2 py-1">
                <span className={`h-2 w-2 shrink-0 rounded-full ${up ? "bg-[#22c55e]" : "bg-[#ef4444]"}`} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  {a.name} {shortPort(cable.a.port)} to {b.name} {shortPort(cable.b.port)}, {cable.type}, {up ? "up" : "down"}
                </span>
                <button type="button" aria-label={`Remove cable ${a.name} ${shortPort(cable.a.port)} to ${b.name} ${shortPort(cable.b.port)}`} onClick={() => !locked("cable") && setState((previous) => disconnect(previous, cable.id))} className="grid h-6 w-6 place-items-center rounded text-[#5f5f5f] outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-[#0067c0]">
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {pointAt === "device" && state.devices.some((entry) => !entry.fixed) ? (
        <ul aria-label="Your devices" className="flex flex-wrap gap-1.5 text-xs">
          {state.devices
            .filter((entry) => !entry.fixed)
            .map((entry) => (
              <li key={entry.id} className="inline-flex items-center gap-1 rounded border border-[#e5e5e5] bg-[#f9f9f9] py-0.5 pl-2 pr-0.5">
                {entry.name}
                <button type="button" aria-label={`Remove ${entry.name}`} onClick={() => remove(entry.id)} className="grid h-5 w-5 place-items-center rounded text-[#5f5f5f] outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-[#0067c0]">
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </li>
            ))}
        </ul>
      ) : null}
      {notes.length ? (
        <section aria-label="Things to check" className="rounded-lg border border-[#f7d87c] bg-[#fff4ce] p-2.5" role="status">
          {notes.map((note) => (
            <p key={note} className="mb-1 text-[13px] text-[#5c4400] last:mb-0">
              {note}
            </p>
          ))}
        </section>
      ) : null}
    </div>
  );

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#111318] text-white" style={{ fontFamily: simFont }}>
      {ready ? <RecordTasks project={project.slug} done={done} total={project.tasks.length} /> : null}
      <header className={chromeBar}>
        <span className="inline-flex items-center gap-2 font-semibold">
          <ShieldCheck className="h-5 w-5 text-[#60a5fa]" aria-hidden="true" />
          HackLynx
        </span>
        <h1 className="min-w-0 truncate text-sm font-semibold">{title}</h1>
        <p className="hidden text-sm text-[#a1a1aa] min-[1300px]:block">{eyebrow}</p>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button type="button" className={`${chromeButton} gap-1.5`} onClick={reset}>
            <RotateCcw size={14} aria-hidden="true" /> Start over
          </button>
          {next ? (
            <Link href={next.href} title={next.label} className={`${chromeButton} gap-1.5`}>
              Next module <ArrowRight size={14} aria-hidden="true" />
            </Link>
          ) : null}
          <Link href={backHref} className={chromeButton}>
            Back to learning path
          </Link>
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto min-[1000px]:flex-row min-[1000px]:overflow-hidden">
        <aside aria-label="Ticket" className="order-last shrink-0 p-3 min-[1000px]:order-none min-[1000px]:w-[360px] min-[1000px]:overflow-y-auto min-[1000px]:pr-0">
          <div className="rounded-xl bg-white text-[#1b1b1b] shadow-[0_16px_48px_rgba(0,0,0,0.28)]">
            <div className="flex items-center gap-2 border-b border-[#e5e5e5] px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold tracking-[0.08em] text-[#5f5f5f]">TICKET</p>
                <p className="text-sm font-semibold">{project.ticket.id}</p>
              </div>
              {complete ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#dff6dd] px-2 py-0.5 text-xs font-semibold text-[#107c10]">
                  <Check size={12} aria-hidden="true" /> Done
                </span>
              ) : null}
              <span className="rounded-full bg-[#f3f3f3] px-2 py-0.5 text-xs">{project.ticket.priority}</span>
            </div>
            <div className="px-3 py-3 text-sm">
              <h2 className="text-base font-semibold">{project.ticket.title}</h2>
              <blockquote className="mt-2">{project.ticket.request}</blockquote>
              <p className="mt-1 text-xs text-[#3f3f46]">{project.ticket.from}</p>
              <h3 className={`mt-4 ${label}`}>TASKS</h3>
              <ol className="mt-1 space-y-2">
                {project.tasks.map((task, index) => {
                  const taskDone = results[index];
                  const isCurrent = current?.id === task.id;
                  return (
                    <li key={task.id} aria-current={isCurrent ? "step" : undefined} className={isCurrent ? "-mx-2 rounded-lg bg-[#eff6fc] px-2 py-2" : ""}>
                      <div className="flex items-start gap-2">
                        <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full ${taskDone ? "bg-[#107c10] text-white" : isCurrent ? "border-2 border-[#0067c0]" : "border border-[#5f5f5f]"}`} aria-hidden="true">
                          {taskDone ? <Check className="h-3 w-3" /> : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="sr-only">{taskDone ? "Complete. " : isCurrent ? "Current task. " : "Not started. "}</span>
                          <span className={isCurrent ? "font-semibold" : ""}>{task.title}</span>
                          <a className={`mt-0.5 block ${link}`} href={lessonHref(path, projectSlug, `lesson-${task.lesson}`)} target="_blank" rel="noreferrer">
                            Review lesson {task.lesson}
                          </a>
                        </span>
                      </div>
                      {isCurrent ? workArea : null}
                    </li>
                  );
                })}
              </ol>
              <div className="mt-4" role="progressbar" aria-valuemin={0} aria-valuemax={project.tasks.length} aria-valuenow={done} aria-label={`${done} of ${project.tasks.length} tasks`}>
                <div className="h-1.5 overflow-hidden rounded-full bg-[#e5e5e5]">
                  <div className="h-full bg-[#107c10]" style={{ width: `${(done / project.tasks.length) * 100}%` }} />
                </div>
                <p className="mt-1 text-xs text-[#3f3f46]" role="status">
                  {complete ? "Every task passed. Well done." : `${done} of ${project.tasks.length} tasks done.`} Progress is saved in this browser.
                </p>
              </div>
              {traced ? (
                <div className="mt-3">
                  <h3 className={label}>PATH YOUR PING TOOK</h3>
                  <p className="mt-1 text-xs">{traced.join(" → ")}</p>
                  <p className="mt-1 text-xs text-[#5f5f5f]">Switches pass frames along inside a LAN without appearing as a hop; each router is one hop.</p>
                </div>
              ) : null}
              <div className="mt-4 flex items-start gap-2" aria-live="polite">
                <Mascot mood={complete ? "celebrate" : stuckHint ? "puzzled" : "idle"} size={52} />
                {complete ? (
                  <p className="rounded-lg border border-[#e5e5e5] bg-[#f9f9f9] p-2 text-sm">
                    Marta&apos;s desk is on the network and you showed the path an email takes to the mail service.
                    {next ? (
                      <Link href={next.href} className={`mt-1 block text-sm ${link}`}>
                        Go on to {next.label}
                      </Link>
                    ) : null}
                  </p>
                ) : stuckHint ? (
                  <p className="rounded-lg border border-[#e5e5e5] bg-[#f9f9f9] p-2 text-sm">
                    <span className="font-semibold">Stuck? </span>
                    {stuckHint}
                  </p>
                ) : (
                  <p className="p-2 text-xs text-[#5f5f5f]">Take your time. I will nudge you if you stall.</p>
                )}
              </div>
              <details className="mt-3 border-t border-[#e5e5e5] pt-2 text-xs">
                <summary className={`cursor-pointer ${label}`}>THE NETWORK</summary>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  {project.facts.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </details>
            </div>
          </div>
        </aside>

        <main className="flex min-h-[480px] min-w-0 flex-1 flex-col p-3">
          <LabCanvas
            nodes={nodes}
            links={links}
            zones={zones}
            packet={packet}
            cableMode={Boolean(cableType)}
            onCable={startCable}
            cableFrom={cableFrom}
            pointAt={pointDevices}
            onDoubleClick={(id) => {
              setSelected(id);
              const found = state.devices.find((entry) => entry.id === id);
              if (found && (found.kind === "pc" || found.kind === "server") && !found.fixed && !locked("address")) setIpFor(id);
            }}
            selected={device.id}
            onSelect={(id) => {
              setSelected(id);
              setInput("");
              setRecall(null);
            }}
            onMove={(id, x, y) => setState((previous) => moveDevice(previous, id, x, y))}
            label="Network diagram"
            className="min-h-[360px] flex-1"
          >
            <p className="pointer-events-none absolute bottom-3 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-full bg-white/95 px-4 py-1.5 text-xs text-[#1b1b1b] shadow-[0_8px_24px_rgba(0,0,0,0.18)] min-[1200px]:block">
              {cableType ? "Drag from one device to another to run the cable · Esc to put it down" : "Drag devices to move them · Double-click a PC for its IP settings"}
            </p>
          </LabCanvas>
          {showConsole ? (
            <section aria-label={`${device.name} command prompt`} className="mt-3 flex h-56 shrink-0 flex-col overflow-hidden rounded-xl border border-[#2a3140] bg-[#0c0c0c]" onClick={() => inputRef.current?.focus()}>
              <div className="flex items-center gap-2 border-b border-[#2a3140] bg-[#1b1f27] px-3 py-1.5 text-xs">
                <SquareTerminal className="h-3.5 w-3.5 text-[#93c5fd]" aria-hidden="true" />
                <span className="font-semibold">{device.name}</span>
                <span className="text-[#b4bac6]">{KINDS.find((entry) => entry.kind === device.kind)?.label} · command prompt</span>
                {pointAt !== "console" ? (
                  <button type="button" aria-label="Close command prompt" onClick={(event) => { event.stopPropagation(); setConsoleOpen(false); }} className="ml-auto grid h-6 w-6 place-items-center rounded outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#93c5fd]">
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
              <div ref={scroller} className="min-h-0 flex-1 overflow-auto px-4 py-3 font-mono text-[13px] leading-relaxed">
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
                    <span className="sr-only">Command prompt for {device.name}: </span>
                    {prompt(device)}
                  </label>
                  <input id="builder-input" ref={inputRef} value={input} autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false} onChange={(event) => setInput(event.target.value)} onKeyDown={onKeyDown} readOnly={!may("console")} placeholder={may("console") ? "" : FINISH_CURRENT} className="min-w-0 flex-1 bg-transparent font-mono text-[13px] text-[#e6e6e6] caret-[#e6e6e6] outline-none" />
                </div>
              </div>
            </section>
          ) : null}
          <p className="mt-2 min-h-5 text-sm text-[#b4bac6]" role="status" aria-live="polite">
            {ready ? message : "Loading your saved work…"}
          </p>
        </main>
      </div>
      {ends ? (
        <PortDialog
          state={state}
          ends={ends}
          cable={CABLES.find((entry) => entry.type === cableType)?.label ?? "copper"}
          occupied={occupied}
          onChange={setEnds}
          onCancel={() => setEnds(null)}
          onPlug={plugIn}
        />
      ) : null}
      {ipFor ? (
        <IpDialog
          key={ipFor}
          device={state.devices.find((entry) => entry.id === ipFor)!}
          onClose={() => setIpFor(null)}
          onSave={(ip, mask, gateway) => {
            setState((previous) => setHostAddress(previous, ipFor, ip, mask, gateway));
            setMessage("Saved the network settings.");
            setIpFor(null);
          }}
        />
      ) : null}
    </div>
  );
}

function PortDialog({
  state,
  ends,
  cable,
  occupied,
  onChange,
  onCancel,
  onPlug,
}: {
  state: BuilderState;
  ends: { a: string; b: string; aPort: string; bPort: string };
  cable: string;
  occupied: (id: string, port: string) => boolean;
  onChange: (ends: { a: string; b: string; aPort: string; bPort: string }) => void;
  onCancel: () => void;
  onPlug: () => void;
}) {
  const plug = useRef<HTMLButtonElement>(null);
  useEffect(() => plug.current?.focus(), []);
  return (
    <div role="dialog" aria-modal="true" aria-label="Choose the ports for this cable" onKeyDown={(event) => event.key === "Escape" && onCancel()} className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white p-4 text-sm text-[#1b1b1b] shadow-[0_16px_48px_rgba(0,0,0,0.35)]">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <CableIcon className="h-4 w-4" aria-hidden="true" />
          Plug in a {cable.toLowerCase()} cable
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {(["a", "b"] as const).map((end) => {
            const dev = state.devices.find((entry) => entry.id === ends[end])!;
            const port = end === "a" ? "aPort" : "bPort";
            return (
              <fieldset key={end}>
                <legend className={`mb-1 ${label}`}>{dev.name.toUpperCase()} PORT</legend>
                <div className="flex flex-wrap gap-1">
                  {portsOf(dev.kind).map((name) => {
                    const taken = occupied(dev.id, name);
                    return (
                      <button key={name} type="button" disabled={taken} aria-pressed={ends[port] === name} onClick={() => onChange({ ...ends, [port]: name })} className={`${ends[port] === name ? itemOn : item} font-mono disabled:cursor-not-allowed disabled:opacity-40`}>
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
          <button type="button" onClick={onCancel} className={dialogButton}>
            Cancel
          </button>
          <button ref={plug} type="button" disabled={!ends.aPort || !ends.bPort} onClick={onPlug} className={dialogPrimary}>
            Plug in
          </button>
        </div>
      </div>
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
    <div role="dialog" aria-modal="true" aria-label={`${device.name} Internet Protocol Version 4 (TCP/IPv4) Properties`} onKeyDown={(event) => event.key === "Escape" && onClose()} className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSave(ip.trim(), mask.trim(), gateway.trim());
        }}
        className="w-full max-w-md rounded-md border border-[#9a9a9a] bg-[#f0f0f0] text-[#1b1b1b] shadow-2xl"
      >
        <div className="rounded-t-md bg-white px-3 py-2 text-sm font-semibold">{device.name}: Internet Protocol Version 4 (TCP/IPv4) Properties</div>
        <div className="space-y-3 p-4 text-sm">
          <p className="text-xs">Enter the IP settings for this computer. Ask the network administrator which values to use.</p>
          {(
            [
              ["IP address", ip, setIp, true],
              ["Subnet mask", mask, setMask, false],
              ["Default gateway", gateway, setGateway, false],
            ] as const
          ).map(([name, value, set, first]) => (
            <label key={name} className="flex items-center justify-between gap-2">
              <span>{name}:</span>
              <input autoFocus={first} value={value} onChange={(event) => set(event.target.value)} inputMode="decimal" autoComplete="off" spellCheck={false} className={field} />
            </label>
          ))}
        </div>
        <div className="flex justify-end gap-2 border-t border-[#d0d0d0] px-4 py-3">
          <button type="submit" className="h-8 rounded border border-[#0067c0] bg-[#0067c0] px-4 text-sm text-white outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0] focus-visible:ring-offset-2">
            OK
          </button>
          <button type="button" onClick={onClose} className="h-8 rounded border border-[#7a7a7a] bg-[#e1e1e1] px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]">
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
