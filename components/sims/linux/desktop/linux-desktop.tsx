"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Check, Download, Globe, NotebookPen, RotateCcw, SquareTerminal, LayoutGrid } from "lucide-react";
import { Mascot } from "@/components/brand/mascot";
import { pressKey, prompt } from "@/lib/sims/linux/engine";
import type { DesktopProject } from "@/lib/sims/linux/desktop/distro-project";
import { createLab, labStorageKey, openPage, parseLab, replaceMachine, runOn, saveDoc, serializeLab, VM_LABELS } from "@/lib/sims/linux/desktop/lab";
import type { LabState, VmId } from "@/lib/sims/linux/desktop/lab";
import { lessonHref } from "@/lib/path/data";
import { linuxOwnerId } from "@/lib/sims/linux/persistence";
import { whenProgressReady, writeLocal } from "@/lib/progress/account";
import type { SimulatorProps } from "@/lib/sims/registry";
import { BrowserWindow } from "./browser-window";
import { TerminalWindow } from "./terminal-window";
import type { TermLine } from "./terminal-window";
import { TextEditorWindow } from "./text-editor-window";
import { WindowFrame } from "./window-frame";
import type { Frame } from "./window-frame";

type AppId = "terminal" | "browser" | "editor";
type Win = { frame: Frame; z: number; minimized: boolean; maximized: boolean };

const TITLES: Record<AppId, string> = { terminal: "Terminal", browser: "Web Browser", editor: "Text Editor" };
const ICONS: Record<AppId, React.ReactNode> = {
  terminal: <SquareTerminal className="h-4 w-4" />,
  browser: <Globe className="h-4 w-4" />,
  editor: <NotebookPen className="h-4 w-4" />,
};

const LAYOUT: Record<AppId, Frame> = {
  terminal: { x: 1.5, y: 2, w: 54, h: 94 },
  browser: { x: 57, y: 2, w: 41.5, h: 52 },
  editor: { x: 57, y: 56, w: 41.5, h: 40 },
};
const arranged = (): Record<AppId, Win> => ({
  terminal: { frame: LAYOUT.terminal, z: 3, minimized: false, maximized: false },
  browser: { frame: LAYOUT.browser, z: 2, minimized: false, maximized: false },
  editor: { frame: LAYOUT.editor, z: 1, minimized: false, maximized: false },
});

const emptyLines = (): Record<VmId, TermLine[]> => ({ ubuntu: [], rocky: [] });
/** How long a learner can go without finishing a task before the lynx offers a hint. */
const HINT_AFTER_MS = 75_000;

export function LinuxDesktop({ project, path, slug, title, eyebrow, backHref }: Pick<SimulatorProps, "path" | "title" | "eyebrow" | "backHref"> & { project: DesktopProject; slug: string }) {
  const [lab, setLab] = useState<LabState>(() => createLab());
  const [lines, setLines] = useState<Record<VmId, TermLine[]>>(emptyLines);
  const [wins, setWins] = useState<Record<AppId, Win>>(arranged);
  const [ready, setReady] = useState(false);
  const [compact, setCompact] = useState(false);
  const [front, setFront] = useState<AppId>("terminal");
  const [hintOpen, setHintOpen] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const owner = useRef("guest");
  const area = useRef<HTMLDivElement>(null);
  const zTop = useRef(3);

  useEffect(() => {
    let cancelled = false;
    // Wait for account sync so the latest saved lab loads, not an older copy from this browser.
    void whenProgressReady().then(() => {
      if (cancelled) return;
      owner.current = linuxOwnerId();
      let saved: LabState | null = null;
      try {
        saved = parseLab(localStorage.getItem(labStorageKey(owner.current, slug)));
      } catch {
        saved = null;
      }
      if (saved) setLab(saved);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    if (!ready) return;
    // Saving is best effort; the simulation still works without it.
    writeLocal(labStorageKey(owner.current, slug), serializeLab(lab));
  }, [lab, ready, slug]);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 900px)");
    const update = () => setCompact(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const results = useMemo(() => project.tasks.map((task) => task.check(lab)), [project, lab]);
  const done = results.filter(Boolean).length;
  const complete = done === project.tasks.length;
  const next = project.tasks.find((_, index) => !results[index]);

  // The lynx offers a hint when no task has been finished for a while.
  const progressMark = useRef({ done: -1, at: 0 });
  useEffect(() => {
    if (progressMark.current.done !== done) {
      progressMark.current = { done, at: Date.now() };
      setHintOpen(false);
    }
  }, [done]);
  useEffect(() => {
    if (!ready || complete) return;
    const timer = window.setInterval(() => {
      if (Date.now() - progressMark.current.at >= HINT_AFTER_MS) setHintOpen(true);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [ready, complete]);

  const focus = useCallback((app: AppId) => {
    zTop.current += 1;
    setFront(app);
    setWins((previous) => ({ ...previous, [app]: { ...previous[app], z: zTop.current, minimized: false } }));
  }, []);

  const run = useCallback(
    (vm: VmId, command: string) => {
      const result = runOn(lab, vm, command);
      setLab(result.lab);
      setLines((previous) => {
        if (result.output === "\u001bc") return { ...previous, [vm]: [] };
        return { ...previous, [vm]: [...previous[vm], { prompt: prompt(lab.machines[vm]), command, output: result.output }] };
      });
    },
    [lab],
  );

  function reset() {
    if (!window.confirm("Reset both test machines, the browser and your documents? Your work in this project will be lost.")) return;
    setLab(createLab());
    setLines(emptyLines());
    setShowReport(false);
  }

  function arrange() {
    zTop.current = 3;
    setWins(arranged());
  }

  function download() {
    const blob = new Blob([project.reportHtml(lab)], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${project.ticket.id}-report.html`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const apps: AppId[] = ["terminal", "browser", "editor"];

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#0b0d12] text-[#e6e6e6]">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-white/15 bg-[#171a21] px-4 py-2">
        <Link href={backHref} className="text-sm text-[#9ecbff] underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#9ecbff]">
          Back to path
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-[#b4bac6]">{eyebrow}</p>
          <h1 className="truncate text-sm font-semibold">{title}</h1>
        </div>
        <p className="text-xs text-[#b4bac6]">HackLynx simulation · not affiliated with Canonical, Ubuntu, Rocky Enterprise Software Foundation or Red Hat</p>
        {compact ? null : (
          <button type="button" onClick={arrange} className="inline-flex h-8 items-center gap-1 rounded border border-white/25 px-2 text-xs outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#9ecbff]">
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            Arrange windows
          </button>
        )}
        <button type="button" onClick={reset} className="inline-flex h-8 items-center gap-1 rounded border border-white/25 px-2 text-xs outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#9ecbff]">
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset lab
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div ref={area} className="relative min-h-0 flex-1 overflow-hidden bg-[radial-gradient(ellipse_at_20%_10%,#26324a_0%,#141826_55%,#0b0d12_100%)]">
            {apps.map((app) => {
              const win = wins[app];
              if (win.minimized || (compact && front !== app)) return null;
              return (
                <WindowFrame
                  key={app}
                  title={app === "terminal" ? `Terminal: ${VM_LABELS[lab.vm]}` : TITLES[app]}
                  icon={ICONS[app]}
                  frame={win.frame}
                  z={win.z}
                  maximized={win.maximized}
                  active={front === app}
                  compact={compact}
                  area={area}
                  onMove={(frame) => setWins((previous) => ({ ...previous, [app]: { ...previous[app], frame } }))}
                  onFocus={() => front !== app && focus(app)}
                  onMinimize={() => setWins((previous) => ({ ...previous, [app]: { ...previous[app], minimized: true } }))}
                  onToggleMaximize={() => setWins((previous) => ({ ...previous, [app]: { ...previous[app], maximized: !previous[app].maximized } }))}
                >
                  {app === "terminal" ? (
                    <TerminalWindow
                      machines={lab.machines}
                      active={lab.vm}
                      lines={lines}
                      onSwitch={(vm) => setLab((current) => ({ ...current, vm }))}
                      onRun={run}
                      onKey={(vm, key) => setLab((current) => replaceMachine(current, vm, pressKey(current.machines[vm], key)))}
                      onClear={(vm) => setLines((previous) => ({ ...previous, [vm]: [] }))}
                      onInterrupt={(vm, input) => {
                        setLines((previous) => ({ ...previous, [vm]: [...previous[vm], { prompt: prompt(lab.machines[vm]), command: `${input}^C`, output: "" }] }));
                        if (lab.machines[vm].session) setLab((current) => replaceMachine(current, vm, { ...current.machines[vm], session: undefined }));
                      }}
                    />
                  ) : app === "browser" ? (
                    <BrowserWindow page={lab.page} visited={lab.visited} onOpen={(id) => setLab((current) => openPage(current, id))} />
                  ) : (
                    <TextEditorWindow docs={lab.docs} onSave={(name, text) => setLab((current) => saveDoc(current, name, text))} />
                  )}
                </WindowFrame>
              );
            })}
            {hintOpen && next ? (
              <div role="status" className="absolute bottom-3 left-3 z-[100] flex max-w-sm items-start gap-3 rounded-xl border border-[#f0c36d]/60 bg-[#2a2416] p-3 text-sm text-[#fbe9c0] shadow-xl">
                <Mascot mood="puzzled" size={52} />
                <div className="min-w-0">
                  <p className="font-semibold">A hint from the lynx</p>
                  <p className="mt-1">{next.hint}</p>
                  <button type="button" onClick={() => { progressMark.current.at = Date.now(); setHintOpen(false); }} className="mt-2 rounded border border-[#f0c36d]/60 px-2 py-0.5 text-xs outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#f0c36d]">
                    Thanks, I&apos;ll try
                  </button>
                </div>
              </div>
            ) : null}
          </div>
          <nav aria-label="Applications" className="flex h-12 shrink-0 items-center gap-2 border-t border-white/15 bg-[#171a21] px-3">
            {apps.map((app) => {
              const win = wins[app];
              return (
                <button
                  key={app}
                  type="button"
                  onClick={() => (front === app && !win.minimized && !compact ? setWins((previous) => ({ ...previous, [app]: { ...previous[app], minimized: true } })) : focus(app))}
                  aria-pressed={front === app && !win.minimized}
                  className={`inline-flex h-8 items-center gap-2 rounded px-3 text-xs outline-none focus-visible:ring-2 focus-visible:ring-[#9ecbff] ${front === app && !win.minimized ? "bg-white/15" : "hover:bg-white/10"}`}
                >
                  {ICONS[app]}
                  {TITLES[app]}
                </button>
              );
            })}
            <span className="ml-auto hidden text-xs text-[#9aa3b2] sm:inline">workstation · Mon 21 Dec 2026</span>
          </nav>
        </div>
        <aside aria-label="Ticket" className="max-h-[42vh] shrink-0 overflow-auto border-t border-white/15 bg-white text-[#1b1b1b] md:max-h-none md:w-80 md:border-l md:border-t-0">
          <div className="border-b border-[#e5e5e5] px-3 py-2">
            <p className="text-[11px] font-semibold tracking-[0.08em] text-[#5f5f5f]">TICKET</p>
            <p className="text-sm font-semibold">
              {project.ticket.id} · {done} of {project.tasks.length} tasks
            </p>
          </div>
          <div className="px-3 py-3 text-sm">
            <h2 className="text-base font-semibold">{project.ticket.title}</h2>
            <p className="mt-1 text-xs text-[#3f3f46]">
              {project.ticket.priority} priority · {project.ticket.from}
            </p>
            <blockquote className="mt-2">{project.ticket.request}</blockquote>
            <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">REQUIREMENTS</h3>
            <ul className="mt-1 list-disc space-y-1 pl-4">
              {project.ticket.requirements.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">TASKS</h3>
            <ul className="mt-1 space-y-2">
              {project.tasks.map((task, index) => {
                const taskDone = results[index];
                const note = taskDone ? null : task.note?.(lab);
                return (
                  <li key={task.id} className="flex items-start gap-2">
                    <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full ${taskDone ? "bg-[#107c10] text-white" : "border border-[#5f5f5f]"}`} aria-hidden="true">
                      {taskDone ? <Check className="h-3 w-3" /> : null}
                    </span>
                    <span>
                      <span className="sr-only">{taskDone ? "Complete. " : "Not complete. "}</span>
                      {task.title}
                      {note ? (
                        <span role="status" className="mt-1 block rounded bg-[#fff4d6] px-2 py-1 text-xs text-[#5a3d00]">
                          {note}
                        </span>
                      ) : null}
                      <a className="mt-0.5 block text-xs text-[#0067c0] underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#0067c0]" href={lessonHref(path, slug, `lesson-${task.lesson}`)} target="_blank" rel="noreferrer">
                        Review lesson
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
            {complete ? (
              <div role="status" className="mt-3 text-sm font-semibold text-[#0b6a0b]">
                <Mascot mood="celebrate" size={64} />
                <p className="mt-1">All tasks are complete. Nice work.</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" onClick={download} className="inline-flex h-8 items-center gap-1 rounded bg-[#0067c0] px-3 text-sm font-semibold text-white outline-none hover:bg-[#005a9e] focus-visible:ring-2 focus-visible:ring-[#0067c0] focus-visible:ring-offset-1">
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Download report
                  </button>
                  <button type="button" onClick={() => setShowReport((open) => !open)} aria-haspopup="dialog" className="h-8 rounded border border-[#8a8a8a] px-3 text-sm font-semibold text-[#1b1b1b] outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-[#0067c0]">
                    Preview report
                  </button>
                </div>
                {showReport ? (
                  <div role="dialog" aria-modal="true" aria-label="Report preview" className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 p-4" onKeyDown={(event) => event.key === "Escape" && setShowReport(false)}>
                    <div className="flex h-full max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg bg-white text-[#1b1b1b] shadow-2xl">
                      <div className="flex items-center justify-between border-b border-[#e5e5e5] px-4 py-2">
                        <p className="text-sm font-semibold">Report preview</p>
                        <button type="button" autoFocus onClick={() => setShowReport(false)} className="h-8 rounded border border-[#8a8a8a] px-3 text-sm font-semibold outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-[#0067c0]">
                          Close
                        </button>
                      </div>
                      <iframe title="Report preview" sandbox="" srcDoc={project.reportHtml(lab)} className="min-h-0 flex-1 bg-white" />
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
