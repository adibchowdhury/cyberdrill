"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Globe, NotebookPen, RotateCcw, ShieldCheck, SquareTerminal } from "lucide-react";
import { chromeBar, chromeButton, simFont } from "@/components/sim/chrome";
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
import { RecordTasks } from "@/components/path/record-tasks";

type AppId = "terminal" | "browser" | "editor";
type Win = { frame: Frame; z: number; minimized: boolean; maximized: boolean };

const TITLES: Record<AppId, string> = { terminal: "Terminal", browser: "Web Browser", editor: "Text Editor" };
const ICONS: Record<AppId, React.ReactNode> = {
  terminal: <SquareTerminal className="h-4 w-4" />,
  browser: <Globe className="h-4 w-4" />,
  editor: <NotebookPen className="h-4 w-4" />,
};

/** Window positions for the apps the current task needs: one app fills the desktop, two share it. */
const frameFor = (app: AppId, apps: AppId[]): Frame => {
  if (apps.length === 1) return { x: 2, y: 3, w: 96, h: 93 };
  return app === "browser" ? { x: 2, y: 3, w: 47, h: 93 } : { x: 50, y: 3, w: 48, h: 93 };
};
const arranged = (apps: AppId[]): Record<AppId, Win> => ({
  terminal: { frame: frameFor("terminal", apps), z: 3, minimized: false, maximized: false },
  browser: { frame: frameFor("browser", apps), z: 2, minimized: false, maximized: false },
  editor: { frame: frameFor("editor", apps), z: 1, minimized: false, maximized: false },
});

const emptyLines = (): Record<VmId, TermLine[]> => ({ ubuntu: [], rocky: [] });
/** How long a learner can go without finishing a task before the lynx offers a hint. */
const HINT_AFTER_MS = 75_000;

export function LinuxDesktop({ project, path, slug, title, eyebrow, backHref, next: nextModule }: Pick<SimulatorProps, "path" | "title" | "eyebrow" | "backHref" | "next"> & { project: DesktopProject; slug: string }) {
  const [lab, setLab] = useState<LabState>(() => createLab());
  const [lines, setLines] = useState<Record<VmId, TermLine[]>>(emptyLines);
  const [wins, setWins] = useState<Record<AppId, Win>>(() => arranged(["terminal"]));
  const [ready, setReady] = useState(false);
  const [compact, setCompact] = useState(false);
  const [front, setFront] = useState<AppId>("terminal");
  const [hintOpen, setHintOpen] = useState(false);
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

  // Tasks unlock one at a time: a task counts once every task before it is done.
  const results = useMemo(() => {
    const checks = project.tasks.map((task) => task.check(lab));
    return checks.map((_, index) => checks.slice(0, index + 1).every(Boolean));
  }, [project, lab]);
  const done = results.filter(Boolean).length;
  const complete = done === project.tasks.length;
  const next = project.tasks.find((_, index) => !results[index]);
  const nowIndex = complete ? -1 : done;
  const apps: AppId[] = next ? next.apps : ["terminal"];
  const appsKey = apps.join();

  // Show only the apps the current task needs, arranged to fit (state reset while rendering, when the task changes).
  const [shownKey, setShownKey] = useState(appsKey);
  if (shownKey !== appsKey) {
    setShownKey(appsKey);
    setWins(arranged(appsKey.split(",") as AppId[]));
    setFront(appsKey.split(",")[0] as AppId);
  }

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
    if (!window.confirm("Start over? Both test machines, the browser and your documents go back to how they began, and your progress in this project is lost.")) return;
    setLab(createLab());
    setLines(emptyLines());
    setHintOpen(false);
  }

  const link = "text-xs text-[#0067c0] underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#0067c0]";

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#111318] text-white" style={{ fontFamily: simFont }}>
      {ready ? <RecordTasks project={slug} done={done} total={project.tasks.length} /> : null}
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
          {nextModule ? (
            <Link href={nextModule.href} title={nextModule.label} className={`${chromeButton} gap-1.5`}>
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
              <details className="mt-2">
                <summary className="cursor-pointer rounded outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0] text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">REQUIREMENTS</summary>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  {project.ticket.requirements.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </details>
              <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">TASKS</h3>
              <ol className="mt-1 space-y-2">
                {project.tasks.map((task, index) => {
                  const taskDone = results[index];
                  const current = index === nowIndex;
                  const note = current ? task.note?.(lab) : null;
                  return (
                    <li key={task.id} aria-current={current ? "step" : undefined} className={current ? "-mx-2 rounded-lg bg-[#eff6fc] px-2 py-2" : ""}>
                      <div className="flex items-start gap-2">
                        <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full ${taskDone ? "bg-[#107c10] text-white" : current ? "border-2 border-[#0067c0]" : "border border-[#5f5f5f]"}`} aria-hidden="true">
                          {taskDone ? <Check className="h-3 w-3" /> : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="sr-only">{taskDone ? "Complete. " : current ? "Current task. " : "Not started. "}</span>
                          <span className={current ? "font-semibold" : ""}>{task.title}</span>
                          <a className={`mt-0.5 block ${link}`} href={lessonHref(path, slug, `lesson-${task.lesson}`)} target="_blank" rel="noreferrer">
                            Review lesson {task.lesson}
                          </a>
                        </span>
                      </div>
                      {current ? (
                        <div className="mt-2 space-y-2 border-l-2 border-[#0067c0] pl-3">
                          <p className="text-[13px] leading-normal text-[#1b1b1b]">{task.where}</p>
                          {note ? (
                            <p role="status" className="rounded-lg border border-[#f7d87c] bg-[#fff4ce] p-2 text-[13px] text-[#5c4400]">
                              {note}
                            </p>
                          ) : null}
                        </div>
                      ) : null}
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
              <div className="mt-4 flex items-start gap-2" aria-live="polite">
                <Mascot mood={complete ? "celebrate" : hintOpen ? "puzzled" : "idle"} size={52} />
                {complete ? (
                  <p className="rounded-lg border border-[#e5e5e5] bg-[#f9f9f9] p-2 text-sm">
                    You compared both families on real machines and made the call. Priya can take it from here.
                    {nextModule ? (
                      <Link href={nextModule.href} className={`mt-1 block text-sm ${link}`}>
                        Go on to {nextModule.label}
                      </Link>
                    ) : null}
                  </p>
                ) : hintOpen && next ? (
                  <p className="rounded-lg border border-[#e5e5e5] bg-[#f9f9f9] p-2 text-sm">
                    <span className="font-semibold">Stuck? </span>
                    {next.hint}
                  </p>
                ) : (
                  <p className="p-2 text-xs text-[#5f5f5f]">Take your time. I will nudge you if you stall.</p>
                )}
              </div>
            </div>
          </div>
        </aside>
        <main className="flex min-h-[460px] min-w-0 flex-1 flex-col p-3">
          <div className="flex min-h-[380px] flex-1 flex-col overflow-hidden rounded-xl border border-[#2a3140] bg-[#0b0d12]">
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
        </main>
      </div>
    </div>
  );
}
