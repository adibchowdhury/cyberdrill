"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import Link from "next/link";
import { Check, ChevronDown, ChevronUp, RotateCcw } from "lucide-react";
import { Mascot } from "@/components/brand/mascot";
import { pressKey, prompt, runCommand } from "@/lib/sims/linux/engine";
import { linuxOwnerId, linuxStorageKey, parseLinux, serializeLinux } from "@/lib/sims/linux/persistence";
import { findLinuxProject, startingMachine } from "@/lib/sims/linux/projects";
import type { MachineState } from "@/lib/sims/linux/types";
import { lessonHref } from "@/lib/path/data";
import type { SimulatorProps } from "@/lib/sims/registry";
import { EditorScreen } from "./editor-screen";
import { findDesktopProject } from "@/lib/sims/linux/desktop";
import { LinuxDesktop } from "./desktop/linux-desktop";
import { whenProgressReady, writeLocal } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

type Line = { prompt: string; command: string; output: string };

const BANNER = "Welcome to Ubuntu 24.04.1 LTS (GNU/Linux 6.8.0-45-generic x86_64)\n\nType commands at the prompt. This is a HackLynx simulation, not a real server.";

/** Projects that need several machines and tools get the lab desktop; the rest get one terminal. */
export function LinuxServer(props: SimulatorProps) {
  const desktop = findDesktopProject(props.path, props.module, props.project);
  if (desktop) return <LinuxDesktop project={desktop} slug={props.project} path={props.path} title={props.title} eyebrow={props.eyebrow} backHref={props.backHref} next={props.next} />;
  return <LinuxTerminal {...props} />;
}

function LinuxTerminal({ path, module, project: projectSlug, title, eyebrow, backHref }: SimulatorProps) {
  const project = useMemo(() => findLinuxProject(path, module, projectSlug), [path, module, projectSlug]);
  const [state, setState] = useState<MachineState>(() => startingMachine(findLinuxProject(path, module, projectSlug)));
  const [lines, setLines] = useState<Line[]>([]);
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
    // Wait for account sync so the latest saved machine loads, not an older copy from this browser.
    void whenProgressReady().then(() => {
      if (cancelled) return;
      owner.current = linuxOwnerId();
      let saved: MachineState | null = null;
      try {
        saved = parseLinux(localStorage.getItem(linuxStorageKey(owner.current, projectSlug)));
      } catch {
        saved = null;
      }
      // Loading the saved machine happens once, after the page is in the browser.
      if (saved) setState(saved);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [projectSlug]);

  useEffect(() => {
    if (!ready) return;
    // Saving is best effort; the simulation still works without it.
    writeLocal(linuxStorageKey(owner.current, projectSlug), serializeLinux(state));
  }, [state, ready, projectSlug]);

  useEffect(() => {
    const box = scroller.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [lines]);

  const submit = useCallback(() => {
    const command = input;
    const result = runCommand(state, command);
    const shown = result.output;
    setState(result.state);
    setRecall(null);
    setInput("");
    if (shown === "\u001bc") setLines([]);
    else setLines((previous) => [...previous, { prompt: prompt(state), command, output: shown }]);
  }, [input, state]);

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      submit();
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const history = state.history;
      if (!history.length) return;
      let next = recall;
      if (event.key === "ArrowUp") next = recall === null ? history.length - 1 : Math.max(0, recall - 1);
      else next = recall === null ? null : recall + 1 >= history.length ? null : recall + 1;
      setRecall(next);
      setInput(next === null ? "" : history[next]);
    } else if (event.ctrlKey && event.key.toLowerCase() === "l") {
      event.preventDefault();
      setLines([]);
    } else if (event.ctrlKey && event.key.toLowerCase() === "c") {
      event.preventDefault();
      setLines((previous) => [...previous, { prompt: prompt(state), command: `${input}^C`, output: "" }]);
      setInput("");
      // Ctrl+C leaves fdisk or parted; anything not written is dropped.
      if (state.session) setState({ ...state, session: undefined });
    }
  }

  function reset() {
    if (!window.confirm("Reset the server to its starting state? Your work in this project will be lost.")) return;
    setState(startingMachine(project));
    setLines([]);
    setSubmitted(false);
  }

  if (!project) return null;
  const done = project.tasks.filter((task) => task.check(state)).length;
  const complete = done === project.tasks.length;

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
        <p className="text-xs text-[#b4bac6]">HackLynx simulation · not affiliated with Canonical, Ubuntu or the Linux Foundation</p>
        <button type="button" onClick={reset} className="inline-flex h-8 items-center gap-1 rounded border border-white/25 px-2 text-xs outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#9ecbff]">
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset server
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <section aria-label="Terminal for server lab01" className="flex min-h-0 flex-1 flex-col" onClick={() => field.current?.focus()}>
          {state.editor ? (
            <EditorScreen editor={state.editor} onKey={(key) => setState((current) => pressKey(current, key))} />
          ) : (
            <div ref={scroller} role="log" aria-live="polite" aria-label="Terminal output" className="min-h-0 flex-1 overflow-auto p-4 font-mono text-sm leading-relaxed">
              <pre className="whitespace-pre-wrap break-words text-[#b4bac6]">{BANNER}</pre>
              {lines.map((line, index) => (
                <div key={index} className="mt-1">
                  <pre className="whitespace-pre-wrap break-words">
                    <span className="text-[#7ee787]">{line.prompt}</span> {line.command}
                  </pre>
                  {line.output ? <pre className="whitespace-pre-wrap break-words">{line.output.replace(/\n$/, "")}</pre> : null}
                </div>
              ))}
              <div className="mt-1 flex items-center gap-2">
                <label htmlFor="linux-input" className="shrink-0 text-[#7ee787]">
                  <span className="sr-only">Command prompt: </span>
                  {prompt(state)}
                </label>
                <input
                  id="linux-input"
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
          )}
        </section>
        <aside aria-label="Ticket" className="max-h-[45vh] shrink-0 overflow-auto border-t border-white/15 bg-[#fff] p-0 text-[#1b1b1b] md:max-h-none md:w-80 md:border-l md:border-t-0">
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
              <p className="mt-3 text-xs text-[#3f3f46]">You are signed in to lab01 as student.</p>
              <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">REQUIREMENTS</h3>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                {project.ticket.requirements.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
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
                <div role="status" className="mt-2 text-sm font-semibold text-[#0b6a0b]">
                  <Mascot mood="celebrate" size={64} />
                  <p className="mt-1">All tasks are complete. Nice work.</p>
                </div>
              ) : null}
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
