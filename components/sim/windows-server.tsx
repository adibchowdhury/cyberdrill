"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { chromeButton, simFont } from "./chrome";
import type { PointerEvent as ReactPointerEvent } from "react";
import {
  Bell,
  ChevronUp,
  FileText,
  Folder,
  LayoutGrid,
  Monitor,
  Search,
  Server,
  Settings,
  Shield,
  ShieldCheck,
  SquareTerminal,
  Terminal,
  Trash2,
  UserRound,
  Volume2,
  Wifi,
  Wrench,
  Power,
  ArrowRight,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { isFreshMachine } from "@/lib/sim/admin";
import { commit, reduce } from "@/lib/sim/engine";
import { binaryPreview, childrenOf, lookup, pathOf, uniqueName } from "@/lib/sim/fs";
import { createIndexedDbStore } from "@/lib/sim/persistence";
import { acceptAdministratorPassword } from "@/lib/sim/machines/windows-server-2025";
import { findSimProject } from "@/lib/sim/projects";
import type { SimProject } from "@/lib/sim/projects/types";
import type { Action, FsFailure, FsNode, MachineState, SimWindow, WindowPayload } from "@/lib/sim/types";
import { fitWindow, TASKBAR_HEIGHT, ticketHidden } from "@/lib/sim/window-layout";
import { AdminBody, RunDialog } from "./admin-windows";
import { Dialog, dialogButton, dialogFooter, menuPanel, menuRow } from "./dialog";
import { ExplorerWindow, RecycleWindow } from "./explorer-window";
import { FirmwareWindow } from "./firmware-window";
import { NotepadWindow } from "./notepad-window";
import { RegistryWindow } from "./registry-window";
import { WindowsSecurityWindow } from "./windows-security-window";
import { TaskManagerWindow } from "./task-manager-window";
import { SimContext, useDemoRun, useSim } from "./sim-context";
import type { Launch } from "./sim-context";
import { TerminalWindow } from "./terminal-window";
import { SetupScreen } from "./setup-screen";
import { menuPoint, SimStage } from "./sim-stage";
import { TicketPanel } from "./ticket-panel";
import { RecordTasks } from "@/components/path/record-tasks";

const HOME = "C:\\Users\\Administrator";
const DESKTOP = `${HOME}\\Desktop`;
const store = createIndexedDbStore();

export function WindowsServer({
  path,
  phase,
  module,
  project,
  title,
  eyebrow,
  backHref,
  next,
}: {
  path: string;
  phase: string;
  module: string;
  project: string;
  title: string;
  eyebrow: string;
  backHref: string;
  /** The next module's page, for the "Next module" link. */
  next?: { href: string; label: string };
}) {
  const definition = findSimProject(path, phase, module, project);
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  return (
    <div className="h-full">
      <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center text-white min-[900px]:hidden">
        <p className="max-w-sm text-base">This simulation needs a larger screen. Open it on a laptop or desktop to continue.</p>
        <Link href={backHref} className="text-sm font-medium text-[#93c5fd] underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#93c5fd]">
          Back to learning path
        </Link>
      </div>
      <div className="hidden h-full min-[900px]:block">
        {definition ? <Machine definition={definition} title={title} eyebrow={eyebrow} backHref={backHref} next={next} /> : null}
      </div>
    </div>
  );
}

const DEFAULT_BOUNDS = { width: 1056, height: 826 };

function Machine({ definition, title, eyebrow, backHref, next }: { definition: SimProject; title: string; eyebrow: string; backHref: string; next?: { href: string; label: string } }) {
  const [ready, setReady] = useState(false);
  const [state, rawDispatch] = useStateMachine(definition.machine.create);
  const [phase, setPhase] = useState<"lock" | "signin" | "desktop" | "restarting" | "shutdown" | "off">("lock");
  const [status, setStatus] = useState("Progress saved");
  const [saveInfo, setSaveInfo] = useState<{ bytes: number; ms: number } | null>(null);
  // Null until the simulated screen has been measured, so saved windows are never fitted to a guess.
  const [measured, setMeasured] = useState<{ width: number; height: number } | null>(null);
  const bounds = measured ?? DEFAULT_BOUNDS;
  const [reduced, setReduced] = useState(false);
  const [full, setFull] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLElement>(null);
  const closers = useRef(new Map<string, () => void>());
  const skipSave = useRef(true);
  const restartTimer = useRef<number | null>(null);

  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const dispatch = useCallback((action: Action): FsFailure | null => {
    const now = new Date().toISOString();
    const outcome = commit(stateRef.current, action, now);
    stateRef.current = outcome.state;
    rawDispatch({ action: { type: "replace", state: outcome.state }, now });
    return outcome.error;
  }, [rawDispatch]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void store.load(definition.machine.id).then((saved) => {
        if (saved) {
          stateRef.current = saved;
          rawDispatch({ action: { type: "replace", state: saved }, now: "" });
        }
        setReady(true);
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [definition.machine.id, rawDispatch]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(media.matches);
    const frame = window.requestAnimationFrame(onChange);
    media.addEventListener("change", onChange);
    return () => {
      window.cancelAnimationFrame(frame);
      media.removeEventListener("change", onChange);
    };
  }, []);

  useEffect(() => {
    const node = screenRef.current;
    if (!node) return;
    const measure = () => {
      // The simulator is not displayed below 900px, where it has no size to fit windows to.
      if (node.clientWidth > 0 && node.clientHeight > 0) setMeasured({ width: node.clientWidth, height: node.clientHeight });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    const frame = window.requestAnimationFrame(measure);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    const show = window.setTimeout(() => setStatus("Saving..."), 0);
    const timer = window.setTimeout(() => {
      void store.save(definition.machine.id, state).then((info) => {
        setSaveInfo(info);
        setStatus("Progress saved");
      });
    }, 500);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(timer);
    };
  }, [definition.machine.id, ready, state]);

  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === rootRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const registerCloser = useCallback((id: string, close: () => void) => {
    closers.current.set(id, close);
    return () => closers.current.delete(id);
  }, []);

  const requestClose = useCallback(
    (id: string) => {
      const close = closers.current.get(id);
      if (close) close();
      else dispatch({ type: "ui.close", id });
    },
    [dispatch],
  );

  const restart = useCallback(
    (alreadyApplied = false) => {
      if (!alreadyApplied) dispatch({ type: "computer.restart" });
      setPhase("restarting");
      if (restartTimer.current) window.clearTimeout(restartTimer.current);
      restartTimer.current = window.setTimeout(() => setPhase("lock"), reduced ? 0 : 3000);
    },
    [dispatch, reduced],
  );

  const signOut = useCallback(() => setPhase("lock"), []);
  const shutDown = useCallback(() => setPhase("shutdown"), []);
  const finishShutdown = useCallback(() => setPhase("off"), []);

  const openLaunch = useCallback(
    (launch: Launch) => {
      const existing = matchingWindow(state, launch);
      if (existing) {
        if (existing.payload) dispatch({ type: "ui.patch", id: existing.id, payload: existing.payload });
        dispatch({ type: "ui.focus", id: existing.id });
        return;
      }
      const opened = launchWindow(state, launch, bounds);
      dispatch({ type: "ui.open", ...opened });
    },
    [bounds, dispatch, state],
  );

  function enterDesktop() {
    setPhase("desktop");
    const current = stateRef.current;
    if (!isFreshMachine(current)) return;
    const opened = launchWindow(current, { kind: "server-manager" }, bounds);
    dispatch({ type: "ui.open", ...opened });
  }

  async function toggleFull() {
    const node = rootRef.current;
    if (!node) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await node.requestFullscreen();
    } catch {
      return;
    }
  }

  function resetMachine() {
    skipSave.current = true;
    void store.clear(definition.machine.id);
    dispatch({ type: "replace", state: definition.machine.create() });
    setPhase("lock");
    setResetOpen(false);
  }

  if (!ready) return <div className="h-full bg-[#111318]" />;

  const ticketAway = ticketHidden(state.workspace.ticket);
  const api = { state, dispatch, bounds, reduced, openLaunch, requestClose, registerCloser, restart, signOut, shutDown };
  return (
    <SimContext.Provider value={api}>
      <div ref={rootRef} className="flex h-full flex-col bg-[#111318] text-white" style={{ fontFamily: simFont }}>
        <header className="flex h-12 shrink-0 items-center gap-3 border-b border-[#2a3140] px-4">
          <span className="inline-flex items-center gap-2 font-semibold">
            <ShieldCheck className="h-5 w-5 text-[#60a5fa]" aria-hidden="true" />
            HackLynx
          </span>
          <h1 className="min-w-0 truncate text-sm font-semibold" title={title}>{title}</h1>
          <p className="hidden shrink-0 text-sm text-[#a1a1aa] min-[1700px]:block">{eyebrow}</p>
          <p className="hidden min-w-32 text-xs text-[#b4bac6] min-[760px]:block">HackLynx simulation · not affiliated with Microsoft</p>
          <span
            className="ml-auto shrink-0 whitespace-nowrap rounded-full border border-[#2e2e33] bg-[#27272a] px-2.5 py-1 text-xs text-[#d4d4d8] max-[1199px]:sr-only"
            role="status"
            aria-live="polite"
            title={saveInfo ? `${status}. ${saveInfo.bytes} bytes in ${Math.round(saveInfo.ms)} ms` : status}
          >
            {status}
          </span>
          <button type="button" className={`${topButton} max-[1199px]:ml-auto ${ticketAway ? "" : "bg-white/10"}`} aria-pressed={!ticketAway} title={ticketAway ? "Show the ticket" : "Hide the ticket for a wider screen"} onClick={() => dispatch({ type: "workspace.ticket", patch: { hidden: !ticketAway, docked: true } })}>
            Ticket
          </button>
          <button type="button" className={topButton} onClick={() => setResetOpen(true)}>
            Reset
          </button>
          <button type="button" className={topButton} onClick={() => void toggleFull()}>
            {full ? "Exit full screen" : "Full screen"}
          </button>
          {next ? (
            <Link href={next.href} title={next.label} className={`${topButton} gap-1.5`}>
              Next module <ArrowRight size={14} aria-hidden="true" />
            </Link>
          ) : null}
          <Link href={backHref} className={topButton}>
            Exit
          </Link>
        </header>
        <RecordTasks project={definition.slug} done={definition.tasks.filter((task) => task.check(state)).length} total={definition.tasks.length} complete={Boolean(state.workspace.ticket.completedAt)} />
        <SimStage screenRef={screenRef} ticket={<TicketPanel project={definition} backHref={backHref} />}>
          <Wallpaper src={definition.machine.wallpaper} />
          <style>{`@keyframes cyberdrill-rise{from{opacity:0;transform:translate(-50%,12px)}to{opacity:1;transform:translate(-50%,0)}}`}</style>
          <div className="absolute inset-0" data-desktop-live={phase === "desktop" ? "true" : "false"} inert={phase !== "desktop"}>
            {measured ? <Desktop key={state.hostname} /> : null}
          </div>
          {phase === "restarting" ? <Restarting /> : null}
          {phase === "shutdown" ? <Shutdown onDone={finishShutdown} reduced={reduced} /> : null}
          {phase === "off" ? <OffScreen onStart={() => setPhase("lock")} /> : null}
          {state.setup && !state.setup.done ? <SetupScreen setup={state.setup} onDone={() => setPhase("desktop")} /> : null}
          {phase === "lock" && !(state.setup && !state.setup.done) ? <LockScreen wallpaper={definition.machine.wallpaper} onContinue={() => setPhase("signin")} /> : null}
          {phase === "signin" ? <SignIn wallpaper={definition.machine.wallpaper} password={state.setup?.password ?? definition.machine.administratorPassword} onSuccess={enterDesktop} /> : null}
        </SimStage>
        {resetOpen ? (
          <Dialog title="Reset this project?" onClose={() => setResetOpen(false)}>
            <p className="mt-3 text-sm">Your progress will be erased and the server will start fresh.</p>
            <div className={dialogFooter}>
              <button type="button" className={dialogButton} onClick={() => setResetOpen(false)}>
                Cancel
              </button>
              <button type="button" className="inline-flex h-8 items-center rounded bg-[#c42b1c] px-4 text-sm font-semibold text-white outline-none hover:bg-[#a4262c] focus-visible:ring-2 focus-visible:ring-[#c42b1c]" onClick={resetMachine}>
                Reset project
              </button>
            </div>
          </Dialog>
        ) : null}
      </div>
    </SimContext.Provider>
  );
}

export function MachineScreen({ complete = false }: { complete?: boolean }) {
  const definition = findSimProject("windows-administration", "windows-server-infrastructure", "windows-server-deployment", "build-a-windows-server");
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const frame = window.requestAnimationFrame(() => {
      const scroller = root.querySelector("[data-ticket-body]");
      const tasks = root.querySelector("[data-ticket-tasks]");
      if (!(scroller instanceof HTMLElement) || !(tasks instanceof HTMLElement)) return;
      const top = tasks.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
      scroller.scrollTop = Math.max(0, top - 8);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);
  if (!definition) return null;
  return (
    <div ref={rootRef} className="flex h-full w-full overflow-hidden bg-[#111318]">
      <SimStage ticket={<TicketPanel project={definition} backHref="/projects" />}>
        <Wallpaper src={definition.machine.wallpaper} />
        <div className="absolute inset-0" data-desktop-live="false">
          <Desktop />
        </div>
        {complete ? (
          <div className="pointer-events-none absolute bottom-16 left-1/2 z-[70] -translate-x-1/2 rounded-md bg-[#107c10] px-3 py-1.5 text-xs font-semibold text-white shadow-lg">
            Project complete
          </div>
        ) : null}
      </SimStage>
    </div>
  );
}

function useStateMachine(create: () => MachineState) {
  return useReducerMachine(create);
}

function useReducerMachine(create: () => MachineState) {
  return useStateReducer(create);
}

function useStateReducer(create: () => MachineState) {
  const [state, setState] = useState<MachineState>(create);
  const dispatch = useCallback((command: { action: Action; now: string }) => {
    setState((current) => reduce(current, command.action, command.now || "2026-12-05T12:00:00.000Z"));
  }, []);
  return [state, dispatch] as const;
}

function launchWindow(state: MachineState, launch: Launch, bounds: { width: number; height: number }) {
  const preset = presetFor(state, launch);
  const width = Math.min(preset.width, Math.max(420, bounds.width - 16));
  const height = Math.min(preset.height, Math.max(260, bounds.height - 60));
  const slot = state.desktop.cascade % 8;
  const x = Math.min(24 + slot * 26, Math.max(0, bounds.width - width));
  const y = Math.min(24 + slot * 26, Math.max(0, bounds.height - TASKBAR_HEIGHT - height));
  return { title: preset.title, x, y, width, height, payload: preset.payload };
}

function presetFor(state: MachineState, launch: Launch): { title: string; width: number; height: number; payload: WindowPayload } {
  if (launch.kind === "powershell") return { title: "Windows PowerShell", width: 760, height: 460, payload: { app: "powershell", cwd: HOME } };
  if (launch.kind === "cmd") return { title: "Command Prompt", width: 720, height: 420, payload: { app: "cmd", cwd: HOME } };
  if (launch.kind === "explorer") {
    const title = launch.path === "This PC" ? "This PC" : launch.path.split("\\").filter(Boolean).pop() || "File Explorer";
    return {
      title,
      width: 900,
      height: 540,
      payload: { app: "explorer", path: launch.path, history: [launch.path], index: 0, sortKey: "name", sortAsc: true, showHidden: false, showSystem: false },
    };
  }
  if (launch.kind === "notepad") {
    if (!launch.path) return { title: "Untitled - Notepad", width: 680, height: 460, payload: { app: "notepad", path: null, name: "Untitled", content: "", saved: "" } };
    const node = lookup(state.fs, launch.path).node;
    return notepadPreset(launch.path, node);
  }
  if (launch.kind === "registry") return { title: "Registry Editor", width: 880, height: 520, payload: { app: "registry", selected: "HKLM:" } };
  if (launch.kind === "windows-security") return { title: "Windows Security", width: 860, height: 560, payload: { app: "windows-security" } };
  if (launch.kind === "firmware") return { title: "Firmware Setup (PC console)", width: 860, height: 560, payload: { app: "firmware", pc: null, tab: "main" } };
  if (launch.kind === "task-manager") return { title: "Task Manager", width: 860, height: 520, payload: { app: "task-manager", sort: "cpu", selected: null } };
  if (launch.kind === "recycle") return { title: "Recycle Bin", width: 520, height: 360, payload: { app: "recycle" } };
  if (launch.kind === "server-manager") return { title: "Server Manager", width: 980, height: 640, payload: { app: "server-manager", page: "dashboard" } };
  if (launch.kind === "roles") return { title: "Add Roles and Features Wizard", width: 860, height: 560, payload: { app: "roles" } };
  if (launch.kind === "network") return { title: "Network Connections", width: 720, height: 420, payload: { app: "network" } };
  if (launch.kind === "adapter") {
    const titles = { status: `${launch.alias} Status`, details: "Network Connection Details", properties: `${launch.alias} Properties`, ipv4: "Internet Protocol Version 4 (TCP/IPv4) Properties" };
    return { title: titles[launch.view], width: launch.view === "ipv4" ? 560 : 520, height: launch.view === "ipv4" ? 620 : 420, payload: { app: "adapter", view: launch.view, alias: launch.alias } };
  }
  if (launch.kind === "system") return { title: "System Properties", width: 560, height: 480, payload: { app: "system", tab: launch.tab } };
  if (launch.kind === "settings") return { title: "Settings", width: 900, height: 620, payload: { app: "settings", page: launch.page } };
  if (launch.kind === "mmc") return { title: "Console1 - [Console Root]", width: 820, height: 520, payload: { app: "mmc", snapins: launch.snapins ?? [], path: null, saved: JSON.stringify(launch.snapins ?? []) } };
  if (launch.kind === "control") return { title: "Control Panel", width: 760, height: 520, payload: { app: "control", page: launch.page } };
  return { title: launch.label, width: 480, height: 300, payload: { app: "coming-soon", label: launch.label } };
}

function matchingWindow(state: MachineState, launch: Launch): { id: string; payload?: WindowPayload } | null {
  const windows = state.desktop.windows;
  if (launch.kind === "server-manager") {
    const found = windows.find((win) => win.payload.app === "server-manager");
    return found ? { id: found.id } : null;
  }
  if (launch.kind === "settings") {
    const found = windows.find((win) => win.payload.app === "settings");
    return found ? { id: found.id, payload: { app: "settings", page: launch.page } } : null;
  }
  if (launch.kind === "system") {
    const found = windows.find((win) => win.payload.app === "system");
    return found ? { id: found.id, payload: { app: "system", tab: launch.tab } } : null;
  }
  if (launch.kind === "control") {
    const found = windows.find((win) => win.payload.app === "control");
    return found ? { id: found.id, payload: { app: "control", page: launch.page } } : null;
  }
  if (launch.kind === "network") {
    const found = windows.find((win) => win.payload.app === "network");
    return found ? { id: found.id } : null;
  }
  if (launch.kind === "roles") {
    const found = windows.find((win) => win.payload.app === "roles");
    return found ? { id: found.id } : null;
  }
  if (launch.kind === "registry") {
    const found = windows.find((win) => win.payload.app === "registry");
    return found ? { id: found.id } : null;
  }
  if (launch.kind === "windows-security") {
    const found = windows.find((win) => win.payload.app === "windows-security");
    return found ? { id: found.id } : null;
  }
  if (launch.kind === "task-manager") {
    const found = windows.find((win) => win.payload.app === "task-manager");
    return found ? { id: found.id } : null;
  }
  if (launch.kind === "firmware") {
    const found = windows.find((win) => win.payload.app === "firmware");
    return found ? { id: found.id } : null;
  }
  if (launch.kind === "coming-soon") {
    const found = windows.find((win) => win.payload.app === "coming-soon" && win.payload.label === launch.label);
    return found ? { id: found.id } : null;
  }
  return null;
}

function notepadPreset(path: string, node: FsNode | null): { title: string; width: number; height: number; payload: WindowPayload } {
  const name = path.split("\\").pop() || "Untitled";
  const content = node?.type === "file" ? (node.content ?? binaryPreview(node)) : "";
  return { title: `${name} - Notepad`, width: 680, height: 460, payload: { app: "notepad", path, name, content, saved: content } };
}

function Desktop() {
  const { state, openLaunch } = useSim();
  const demo = useDemoRun() !== null;
  const [selected, setSelected] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; submenu: "view" | "new" | null } | null>(null);
  const [smallIcons, setSmallIcons] = useState(false);
  const found = lookup(state.fs, DESKTOP);
  const files = found.node && found.node.type !== "file" ? childrenOf(state.fs, found.node).filter((node) => !node.attributes.hidden && !node.attributes.system) : [];
  const icons: Array<{ id: string; label: string; icon: LucideIcon; launch: Launch }> = [
    { id: "this-pc", label: "This PC", icon: Monitor, launch: { kind: "explorer", path: "This PC" } },
    { id: "recycle", label: "Recycle Bin", icon: Trash2, launch: { kind: "recycle" } },
    { id: "server", label: "Server Manager", icon: Server, launch: { kind: "server-manager" } },
    { id: "powershell", label: "Windows PowerShell", icon: Terminal, launch: { kind: "powershell" } },
    { id: "cmd", label: "Command Prompt", icon: SquareTerminal, launch: { kind: "cmd" } },
    { id: "explorer", label: "File Explorer", icon: Folder, launch: { kind: "explorer", path: "This PC" } },
    { id: "notepad", label: "Notepad", icon: FileText, launch: { kind: "notepad" } },
    ...files.map((node) => ({
      id: `file:${node.name}`,
      label: node.name,
      icon: node.type === "file" ? FileText : Folder,
      launch: node.type === "file" ? ({ kind: "notepad", path: `${DESKTOP}\\${node.name}` } as Launch) : ({ kind: "explorer", path: `${DESKTOP}\\${node.name}` } as Launch),
    })),
  ];

  useEffect(() => {
    if (demo || !menu) return;
    function onPointer(event: PointerEvent) {
      const target = event.target as HTMLElement;
      if (!target.closest("[data-desktop-menu]")) setMenu(null);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setMenu(null);
    }
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [demo, menu]);

  return (
    <div className="absolute inset-0" onMouseDown={() => setSelected(null)}>
      <div
        className="absolute inset-x-0 top-0 bottom-12 z-10"
        data-window-layer=""
        onContextMenu={(event) => {
          const target = event.target as HTMLElement;
          if (target.closest("[data-icon]") || target.closest("[data-window-layer] section")) return;
          event.preventDefault();
          setMenu({ ...menuPoint(event, { width: 224, height: 220 }), submenu: null });
        }}
      >
        <div className={`flex flex-col items-start gap-2 p-3 ${smallIcons ? "w-20" : "w-24"}`}>
          {icons.map((icon) => (
            <button
              key={icon.id}
              type="button"
              data-icon="true"
              aria-pressed={selected === icon.id}
              className={`flex w-full flex-col items-center gap-1 rounded px-1 py-1 text-center outline-none focus-visible:ring-2 focus-visible:ring-white ${selected === icon.id ? "bg-white/25" : "hover:bg-white/15"}`}
              onMouseDown={(event) => event.stopPropagation()}
              onClick={() => setSelected(icon.id)}
              onDoubleClick={() => openLaunch(icon.launch)}
              onKeyDown={(event) => {
                if (event.key === "Enter") openLaunch(icon.launch);
              }}
            >
              <AppGlyph icon={icon.icon} large={!smallIcons} />
              <span className="line-clamp-2 text-[11px] leading-tight text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.85)]">{icon.label}</span>
            </button>
          ))}
        </div>
        {state.desktop.windows
          .slice()
          .sort((left, right) => left.z - right.z)
          .map((win) => (
            <WindowFrame key={win.id} win={win} />
          ))}
      </div>
      <Taskbar />
      {menu ? <DesktopMenu menu={menu} setMenu={setMenu} smallIcons={smallIcons} setSmallIcons={setSmallIcons} /> : null}
    </div>
  );
}

function DesktopMenu({
  menu,
  setMenu,
  smallIcons,
  setSmallIcons,
}: {
  menu: { x: number; y: number; submenu: "view" | "new" | null };
  setMenu: (menu: { x: number; y: number; submenu: "view" | "new" | null } | null) => void;
  smallIcons: boolean;
  setSmallIcons: (value: boolean) => void;
}) {
  const { state, dispatch, openLaunch } = useSim();
  function create(item: "directory" | "file") {
    const found = lookup(state.fs, DESKTOP);
    if (!found.node || found.node.type === "file") return;
    const name = item === "directory" ? uniqueName(state.fs, found.node, "New folder") : uniqueName(state.fs, found.node, "New Text Document", ".txt");
    dispatch({ type: "fs.create", path: `${DESKTOP}\\${name}`, cwd: DESKTOP, item, content: "" });
    setMenu(null);
  }
  return (
    <div role="menu" data-desktop-menu="true" className={`fixed z-[70] min-w-56 ${menuPanel}`} style={{ left: menu.x, top: menu.y }}>
      <button type="button" role="menuitem" aria-expanded={menu.submenu === "view"} className={menuRow} onClick={() => setMenu({ ...menu, submenu: menu.submenu === "view" ? null : "view" })}>
        View
      </button>
      {menu.submenu === "view" ? (
        <div>
          <button type="button" role="menuitemradio" aria-checked={!smallIcons} className={menuRow} onClick={() => { setSmallIcons(false); setMenu(null); }}>
            Large icons
          </button>
          <button type="button" role="menuitemradio" aria-checked={smallIcons} className={menuRow} onClick={() => { setSmallIcons(true); setMenu(null); }}>
            Small icons
          </button>
        </div>
      ) : null}
      <div className="my-1 h-px bg-black/10" />
      <button type="button" role="menuitem" className={menuRow} onClick={() => setMenu(null)}>
        Refresh
      </button>
      <div className="my-1 h-px bg-black/10" />
      <button type="button" role="menuitem" aria-expanded={menu.submenu === "new"} className={menuRow} onClick={() => setMenu({ ...menu, submenu: menu.submenu === "new" ? null : "new" })}>
        New
      </button>
      {menu.submenu === "new" ? (
        <div>
          <button type="button" role="menuitem" className={menuRow} onClick={() => create("directory")}>
            Folder
          </button>
          <button type="button" role="menuitem" className={menuRow} onClick={() => create("file")}>
            Text Document
          </button>
        </div>
      ) : null}
      <div className="my-1 h-px bg-black/10" />
      <button
        type="button"
        role="menuitem"
        className={menuRow}
        onClick={() => {
          openLaunch({ kind: "coming-soon", label: "Display settings" });
          setMenu(null);
        }}
      >
        Display settings
      </button>
    </div>
  );
}

function Taskbar() {
  const { state, dispatch, openLaunch, restart, signOut, shutDown, reduced } = useSim();
  const demo = useDemoRun() !== null;
  const [startOpen, setStartOpen] = useState(false);
  const [powerOpen, setPowerOpen] = useState(false);
  const [taskView, setTaskView] = useState(false);
  const [query, setQuery] = useState("");
  const [startQuery, setStartQuery] = useState("");
  const [tray, setTray] = useState<null | "hidden" | "network" | "volume" | "bell" | "bar">(null);
  const [runOpen, setRunOpen] = useState(false);
  const [quick, setQuick] = useState(false);
  const [quickPower, setQuickPower] = useState(false);
  const [volume, setVolume] = useState(50);
  const [hiddenIds, setHiddenIds] = useState<string[] | null>(null);
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const active = state.desktop.windows.filter((win) => !win.minimized).sort((left, right) => right.z - left.z)[0];

  useEffect(() => {
    if (demo) return;
    function onKey(event: KeyboardEvent) {
      const live = document.querySelector("[data-desktop-live]")?.getAttribute("data-desktop-live") === "true";
      if (!live) return;
      if (event.ctrlKey && event.key === "Escape") {
        event.preventDefault();
        setTaskView(false);
        setStartOpen((open) => !open);
        return;
      }
      if (event.ctrlKey && !event.altKey && !event.metaKey && event.key.toLowerCase() === "r") {
        event.preventDefault();
        setStartOpen(false);
        setQuick(false);
        setRunOpen(true);
        return;
      }
      if (event.key === "Escape") {
        setStartOpen(false);
        setPowerOpen(false);
        setTaskView(false);
        setTray(null);
        setQuick(false);
        setRunOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [demo]);

  useEffect(() => {
    if (!startOpen && !tray && !taskView && !quick) return;
    function onPointer(event: PointerEvent) {
      const target = event.target as HTMLElement;
      if (target.closest("[data-flyout]") || target.closest("[data-taskbar]")) return;
      setStartOpen(false);
      setPowerOpen(false);
      setTray(null);
      setTaskView(false);
      setQuick(false);
    }
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [startOpen, tray, taskView, quick]);

  function launchApp(launch: Launch) {
    openLaunch(launch);
    setStartOpen(false);
    setQuery("");
    setStartQuery("");
    setTaskView(false);
  }

  function openEntry(entry: SearchEntry) {
    if (entry.kind === "app") launchApp(entry.launch);
    else if (entry.node.type === "file") launchApp({ kind: "notepad", path: entry.path });
    else launchApp({ kind: "explorer", path: entry.path });
  }

  function showDesktop() {
    if (hiddenIds) {
      for (const id of hiddenIds) dispatch({ type: "ui.focus", id });
      setHiddenIds(null);
      return;
    }
    const ids = state.desktop.windows.filter((win) => !win.minimized).map((win) => win.id);
    for (const id of ids) dispatch({ type: "ui.minimize", id });
    setHiddenIds(ids);
  }

  const startHits = filterEntries(state, startQuery);
  const taskHits = filterEntries(state, query);

  const buttons = taskbarButtons(state);
  return (
    <>
      <div data-taskbar="true" className="@container absolute inset-x-0 bottom-0 z-40 h-12 border-t border-black/10 bg-[rgba(243,243,243,0.9)] text-[#1a1a1a] backdrop-blur-xl backdrop-saturate-150" onContextMenu={(event) => { event.preventDefault(); setTray("bar"); }}>
        <div className="absolute top-1 left-1/2 flex h-10 max-w-[calc(100%-30rem)] -translate-x-1/2 items-center gap-0.5 @max-[860px]:left-1 @max-[860px]:max-w-[calc(100%-15.5rem)] @max-[860px]:translate-x-0">
          <button
            ref={buttonRef}
            type="button"
            aria-expanded={startOpen}
            aria-controls="start-menu"
            className={taskButton}
            onClick={() => { setStartOpen((open) => !open); setTaskView(false); setQuick(false); }}
            onContextMenu={(event) => { event.preventDefault(); setQuick(true); setStartOpen(false); setQuickPower(false); }}
          >
            <StartGlyph />
            <span className="sr-only">Start</span>
          </button>
          <form
            className="mx-1 min-w-20"
            onSubmit={(event) => {
              event.preventDefault();
              const top = taskHits[0];
              if (top) openEntry(top);
            }}
          >
            <label className="flex h-8 w-[230px] max-w-full items-center gap-2 rounded-full bg-white/80 px-3 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)] focus-within:ring-2 focus-within:ring-[#0067c0]">
              <Search className="h-4 w-4 shrink-0 text-[#5d5d5d]" aria-hidden="true" />
              <input
                ref={searchRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search"
                aria-label="Search"
                className="min-w-0 flex-1 bg-transparent text-sm text-[#1a1a1a] outline-none placeholder:text-[#5d5d5d]"
              />
            </label>
          </form>
          <button type="button" aria-pressed={taskView} aria-label="Task view" className={taskButton} onClick={() => { setTaskView((open) => !open); setStartOpen(false); }}>
            <LayoutGrid className="h-5 w-5" aria-hidden="true" />
          </button>
          {buttons.map((button) => {
            const open = button.windows.length > 0;
            const focused = button.windows.some((win) => win.id === active?.id);
            return (
              <div key={button.key} className="relative" onMouseEnter={() => setHoverKey(button.key)} onMouseLeave={() => setHoverKey(null)}>
                <button
                  type="button"
                  aria-label={button.label}
                  aria-pressed={focused}
                  className={taskButton}
                  onClick={() => {
                    if (!open) launchApp(button.launch);
                    else activateWindows(button.windows, active?.id, dispatch);
                  }}
                >
                  <button.icon className="h-5 w-5" aria-hidden="true" />
                </button>
                {open ? <span className={`absolute bottom-0.5 left-1/2 h-0.5 -translate-x-1/2 rounded-full ${focused ? "w-4 bg-[#0067c0]" : "w-1.5 bg-[#8a8a8a]"}`} /> : null}
                {hoverKey === button.key && button.windows.length > 1 ? (
                  <div className={`absolute bottom-12 left-1/2 z-50 w-56 -translate-x-1/2 p-1 ${menuPanel}`}>
                    {button.windows.map((win) => (
                      <button key={win.id} type="button" className={menuRow} onClick={() => dispatch({ type: "ui.focus", id: win.id })}>
                        <span className="truncate">{win.title}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
        <div className="absolute top-0 right-0 flex h-12 items-center">
          <button type="button" aria-expanded={tray === "hidden"} aria-label="Show hidden icons" className={trayButton} onClick={() => setTray(tray === "hidden" ? null : "hidden")}>
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" aria-expanded={tray === "network"} aria-label="Network, HQ-LAN" className={trayButton} onClick={() => setTray(tray === "network" ? null : "network")}>
            <Wifi className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" aria-expanded={tray === "volume"} aria-label="Volume" className={trayButton} onClick={() => setTray(tray === "volume" ? null : "volume")}>
            <Volume2 className="h-4 w-4" aria-hidden="true" />
          </button>
          <Clock />
          <button type="button" aria-expanded={tray === "bell"} aria-label="Notifications" className={trayButton} onClick={() => setTray(tray === "bell" ? null : "bell")}>
            <Bell className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" aria-label="Show desktop" className="h-full w-2 border-l border-black/10 outline-none hover:bg-black/10 focus-visible:ring-2 focus-visible:ring-[#0067c0]" onClick={showDesktop} />
        </div>
      </div>
      {query ? (
        <div data-flyout="true" className={`absolute bottom-14 left-1/2 z-50 w-80 -translate-x-1/2 p-2 ${menuPanel}`}>
          <ResultList entries={taskHits} onOpen={openEntry} />
        </div>
      ) : null}
      {tray === "hidden" ? (
        <div data-flyout="true" className={`absolute right-28 bottom-14 z-50 flex gap-1 p-2 ${menuPanel}`}>
          <span className="grid h-9 w-9 place-items-center" title="No devices connected" aria-label="No devices connected"><Shield className="h-4 w-4" /></span>
        </div>
      ) : null}
      {tray === "network" ? (
        <div data-flyout="true" className={`absolute right-16 bottom-14 z-50 w-56 p-3 text-sm ${menuPanel}`}>
          <p className="font-semibold">HQ-LAN, Connected</p>
          <p className="mt-1 text-[#3f3f46]">Internet access</p>
        </div>
      ) : null}
      {tray === "volume" ? (
        <div data-flyout="true" className={`absolute right-10 bottom-14 z-50 w-56 p-3 ${menuPanel}`}>
          <label className="block text-sm font-semibold" htmlFor="machine-volume">Volume</label>
          <input id="machine-volume" type="range" min={0} max={100} value={volume} onChange={(event) => setVolume(Number(event.target.value))} className="mt-2 w-full" />
        </div>
      ) : null}
      {tray === "bell" ? (
        <div data-flyout="true" className={`absolute right-4 bottom-14 z-50 w-64 p-3 text-sm ${menuPanel}`}>No new notifications</div>
      ) : null}
      {tray === "bar" ? (
        <div data-flyout="true" role="menu" className={`absolute right-2 bottom-14 z-50 min-w-52 ${menuPanel}`}>
          <button type="button" role="menuitem" className={menuRow} onClick={() => { setTray(null); showDesktop(); }}>Show the desktop</button>
          <button type="button" role="menuitem" className={menuRow} onClick={() => { setTray(null); launchApp({ kind: "coming-soon", label: "Task Manager" }); }}>Task Manager</button>
        </div>
      ) : null}
      {taskView ? (
        <div data-flyout="true" className="absolute inset-0 z-30 bg-black/45" onClick={() => setTaskView(false)}>
          <div className="grid max-h-full grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4 overflow-auto p-8" onClick={(event) => event.stopPropagation()}>
            {state.desktop.windows.length === 0 ? <p className="text-white">No open windows</p> : null}
            {state.desktop.windows.map((win) => {
              const Icon = iconFor(win);
              return (
                <button key={win.id} type="button" className="rounded-lg bg-[#f3f3f3] p-3 text-left text-[#1a1a1a] shadow outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]" onClick={() => { dispatch({ type: "ui.focus", id: win.id }); setTaskView(false); }}>
                  <span className="flex items-center gap-2 text-sm font-semibold"><Icon className="h-4 w-4 text-[#0f6cbd]" aria-hidden="true" />{win.title}</span>
                  <span className="mt-3 block h-24 rounded bg-white shadow-inner" />
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
      {quick ? (
        <div data-flyout="true" role="menu" className={`absolute bottom-14 left-3 z-50 min-w-64 ${menuPanel}`}>
          <button type="button" role="menuitem" className={menuRow} onClick={() => { setQuick(false); launchApp({ kind: "settings", page: "about" }); }}>System</button>
          <button type="button" role="menuitem" className={menuRow} onClick={() => { setQuick(false); launchApp({ kind: "network" }); }}>Network Connections</button>
          <button type="button" role="menuitem" className={menuRow} onClick={() => { setQuick(false); launchApp({ kind: "coming-soon", label: "Computer Management" }); }}>Computer Management (Coming soon)</button>
          <button type="button" role="menuitem" className={menuRow} onClick={() => { setQuick(false); launchApp({ kind: "powershell" }); }}>Windows PowerShell</button>
          <button type="button" role="menuitem" className={menuRow} onClick={() => { setQuick(false); launchApp({ kind: "powershell" }); }}>Windows PowerShell (Admin)</button>
          <button type="button" role="menuitem" className={menuRow} onClick={() => { setQuick(false); launchApp({ kind: "coming-soon", label: "Task Manager" }); }}>Task Manager (Coming soon)</button>
          <button type="button" role="menuitem" className={menuRow} onClick={() => { setQuick(false); launchApp({ kind: "settings", page: "home" }); }}>Settings</button>
          <button type="button" role="menuitem" className={menuRow} onClick={() => { setQuick(false); launchApp({ kind: "explorer", path: "This PC" }); }}>File Explorer</button>
          <button type="button" role="menuitem" className={menuRow} onClick={() => { setQuick(false); setRunOpen(true); }}>Run</button>
          <button type="button" role="menuitem" className={menuRow} aria-expanded={quickPower} onClick={() => setQuickPower((open) => !open)}>Shut down or sign out</button>
          {quickPower ? (
            <div role="menu">
              <button type="button" role="menuitem" className={menuRow} onClick={() => { setQuick(false); signOut(); }}>Sign out</button>
              <button type="button" role="menuitem" className={menuRow} onClick={() => { setQuick(false); restart(false); }}>Restart</button>
              <button type="button" role="menuitem" className={menuRow} onClick={() => { setQuick(false); shutDown(); }}>Shut down</button>
            </div>
          ) : null}
          <button type="button" role="menuitem" className={menuRow} onClick={() => { setQuick(false); showDesktop(); }}>Desktop</button>
        </div>
      ) : null}
      {runOpen ? <RunDialog onClose={() => setRunOpen(false)} /> : null}
      {startOpen ? (
        <div ref={menuRef} id="start-menu" data-flyout="true" className={`absolute bottom-14 left-1/2 z-50 flex w-[min(640px,calc(100%-1.5rem))] max-h-[min(720px,85%)] -translate-x-1/2 flex-col overflow-hidden rounded-lg border border-black/10 bg-[rgba(252,252,252,0.96)] text-[#1a1a1a] shadow-[0_16px_48px_rgba(0,0,0,0.22)] backdrop-blur-xl ${reduced ? "" : "motion-safe:animate-[cyberdrill-rise_160ms_ease-out]"}`}>
          <div className="min-h-0 flex-1 overflow-auto p-6">
            <form onSubmit={(event) => { event.preventDefault(); const top = startHits[0]; if (top) openEntry(top); }}>
              <label className="flex h-10 items-center gap-2 rounded-full bg-white px-3 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.1)] focus-within:ring-2 focus-within:ring-[#0067c0]">
                <Search className="h-4 w-4 text-[#5d5d5d]" aria-hidden="true" />
                <input value={startQuery} onChange={(event) => setStartQuery(event.target.value)} placeholder="Search for apps, settings, and documents" aria-label="Search for apps, settings, and documents" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
              </label>
            </form>
            <h2 className="mt-5 text-sm font-semibold">Pinned</h2>
            <div className="mt-2 grid grid-cols-5 gap-1">
              {(startQuery ? startApps(state).filter((app) => app.label.toLowerCase().includes(startQuery.toLowerCase())) : startApps(state)).map((app) => (
                <button key={app.label} type="button" className="flex flex-col items-center gap-1 rounded-md px-1 py-2 text-center outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-[#0067c0]" onClick={() => launchApp(app.launch)}>
                  <AppGlyph icon={app.icon} large />
                  <span className="line-clamp-2 text-xs leading-tight">{app.label}{app.soon ? " (Coming soon)" : ""}</span>
                </button>
              ))}
            </div>
            <h2 className="mt-5 text-sm font-semibold">{startQuery ? "Search results" : "Recommended"}</h2>
            <div className="mt-2">
              {startQuery ? <ResultList entries={startHits.filter((entry) => entry.kind === "item")} onOpen={openEntry} /> : <Recommended state={state} onOpen={(path, file) => launchApp(file ? { kind: "notepad", path } : { kind: "explorer", path })} />}
            </div>
          </div>
          <div className="flex h-14 shrink-0 items-center gap-2 border-t border-black/10 bg-[#f6f6f6] px-4">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-[#d6e7f7] text-[#0f6cbd]"><UserRound className="h-4 w-4" aria-hidden="true" /></span>
            <span className="text-sm">Administrator</span>
            <div className="relative ml-auto">
              <button type="button" aria-label="Power" aria-expanded={powerOpen} className={taskButton} onClick={() => setPowerOpen((open) => !open)}>
                <Power className="h-5 w-5" aria-hidden="true" />
              </button>
              {powerOpen ? (
                <div role="menu" className={`absolute right-0 bottom-12 min-w-40 ${menuPanel}`}>
                  <button type="button" role="menuitem" className={menuRow} onClick={() => { setStartOpen(false); signOut(); }}>Sign out</button>
                  <button type="button" role="menuitem" className={menuRow} onClick={() => { setStartOpen(false); restart(false); }}>Restart</button>
                  <button type="button" role="menuitem" className={menuRow} onClick={() => { setStartOpen(false); shutDown(); }}>Shut down</button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

const START_APPS: Array<{ label: string; icon: LucideIcon; launch: Launch; soon?: boolean }> = [
  { label: "Server Manager", icon: Server, launch: { kind: "server-manager" } },
  { label: "Settings", icon: Settings, launch: { kind: "settings", page: "home" } },
  { label: "Windows PowerShell", icon: Terminal, launch: { kind: "powershell" } },
  { label: "Command Prompt", icon: SquareTerminal, launch: { kind: "cmd" } },
  { label: "File Explorer", icon: Folder, launch: { kind: "explorer", path: "This PC" } },
  { label: "Notepad", icon: FileText, launch: { kind: "notepad" } },
  { label: "Registry Editor", icon: Wrench, launch: { kind: "registry" } },
  { label: "Task Manager", icon: Wrench, launch: { kind: "task-manager" } },
  { label: "Control Panel", icon: Wrench, launch: { kind: "control", page: "home" } },
];

function startApps(state: MachineState) {
  const apps = state.fleet ? [...START_APPS, { label: "Firmware Setup", icon: Wrench, launch: { kind: "firmware" } as Launch }] : START_APPS;
  return state.defender ? [...apps, { label: "Windows Security", icon: ShieldCheck, launch: { kind: "windows-security" } as Launch }] : apps;
}

type SearchEntry = { kind: "app"; label: string; launch: Launch } | { kind: "item"; label: string; path: string; node: FsNode };

function filterEntries(state: MachineState, query: string): SearchEntry[] {
  const text = query.trim().toLowerCase();
  if (!text) return [];
  const apps: SearchEntry[] = startApps(state).filter((app) => app.label.toLowerCase().includes(text)).map((app) => ({ kind: "app", label: app.label, launch: app.launch }));
  const items: SearchEntry[] = Object.values(state.fs.nodes)
    .filter((node) => node.parentId && !node.attributes.hidden && !node.attributes.system && node.name.toLowerCase().includes(text))
    .slice(0, 8)
    .map((node) => ({ kind: "item", label: node.name, path: pathOf(state.fs, node.id), node }));
  return [...apps, ...items];
}

function ResultList({ entries, onOpen }: { entries: SearchEntry[]; onOpen: (entry: SearchEntry) => void }) {
  if (entries.length === 0) return <p className="px-2 py-2 text-sm text-[#3f3f46]">No results</p>;
  return (
    <div>
      {entries.map((entry) => (
        <button key={entry.kind === "app" ? entry.label : entry.path} type="button" className={menuRow} onClick={() => onOpen(entry)}>
          <span className="truncate">{entry.label}</span>
        </button>
      ))}
    </div>
  );
}

function Recommended({ state, onOpen }: { state: MachineState; onOpen: (path: string, file: boolean) => void }) {
  const files = Object.values(state.fs.nodes)
    .filter((node) => node.type === "file" && node.parentId && !node.attributes.hidden && !node.attributes.system)
    .sort((left, right) => right.modified.localeCompare(left.modified))
    .slice(0, 6);
  if (files.length === 0) return <p className="px-1 py-2 text-sm text-[#3f3f46]">Your recent files will appear here</p>;
  return (
    <div>
      {files.map((node) => {
        const path = pathOf(state.fs, node.id);
        return (
          <button key={node.id} type="button" className={menuRow} onClick={() => onOpen(path, true)}>
            <FileText className="h-4 w-4 shrink-0 text-[#0f6cbd]" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block truncate text-sm">{node.name}</span>
              <span className="block truncate text-xs text-[#3f3f46]">{path}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function taskbarButtons(state: MachineState) {
  const pinned = [
    { key: "explorer", label: "File Explorer", icon: Folder, launch: { kind: "explorer", path: "This PC" } as Launch },
    { key: "server", label: "Server Manager", icon: Server, launch: { kind: "server-manager" } as Launch },
    { key: "powershell", label: "Windows PowerShell", icon: Terminal, launch: { kind: "powershell" } as Launch },
  ];
  const groups = new Map<string, SimWindow[]>();
  for (const win of state.desktop.windows) {
    const key = windowKey(win);
    groups.set(key, [...(groups.get(key) ?? []), win]);
  }
  const buttons = pinned.map((item) => ({ ...item, windows: groups.get(item.key) ?? [] }));
  for (const [key, windows] of groups) {
    if (pinned.some((item) => item.key === key)) continue;
    const sample = windows[0];
    buttons.push({ key, label: sample.title, icon: iconFor(sample), launch: launchFor(sample), windows });
  }
  return buttons;
}

function windowKey(win: SimWindow) {
  if (win.payload.app === "coming-soon") return `soon:${win.payload.label}`;
  if (win.payload.app === "server-manager") return "server";
  if (win.payload.app === "explorer") return "explorer";
  if (win.payload.app === "powershell") return "powershell";
  return win.payload.app;
}

function launchFor(win: SimWindow): Launch {
  if (win.payload.app === "powershell") return { kind: "powershell" };
  if (win.payload.app === "cmd") return { kind: "cmd" };
  if (win.payload.app === "notepad") return { kind: "notepad" };
  if (win.payload.app === "recycle") return { kind: "recycle" };
  if (win.payload.app === "registry") return { kind: "registry" };
  if (win.payload.app === "windows-security") return { kind: "windows-security" };
  if (win.payload.app === "firmware") return { kind: "firmware" };
  if (win.payload.app === "task-manager") return { kind: "task-manager" };
  if (win.payload.app === "explorer") return { kind: "explorer", path: "This PC" };
  if (win.payload.app === "server-manager") return { kind: "server-manager" };
  if (win.payload.app === "roles") return { kind: "roles" };
  if (win.payload.app === "network") return { kind: "network" };
  if (win.payload.app === "adapter") return { kind: "adapter", view: win.payload.view, alias: win.payload.alias };
  if (win.payload.app === "system") return { kind: "system", tab: win.payload.tab };
  if (win.payload.app === "settings") return { kind: "settings", page: win.payload.page };
  if (win.payload.app === "control") return { kind: "control", page: win.payload.page };
  if (win.payload.app === "mmc") return { kind: "mmc" };
  return { kind: "coming-soon", label: win.payload.app === "coming-soon" ? win.payload.label : win.title };
}

function iconFor(win: SimWindow): LucideIcon {
  if (win.payload.app === "powershell") return Terminal;
  if (win.payload.app === "cmd") return SquareTerminal;
  if (win.payload.app === "explorer") return Folder;
  if (win.payload.app === "notepad") return FileText;
  if (win.payload.app === "recycle") return Trash2;
  if (win.payload.app === "registry") return Wrench;
  if (win.payload.app === "windows-security") return ShieldCheck;
  if (win.payload.app === "firmware") return Wrench;
  if (win.payload.app === "task-manager") return Wrench;
  if (win.payload.app === "server-manager" || win.payload.app === "roles") return Server;
  if (win.payload.app === "settings") return Settings;
  if (win.payload.app === "network" || win.payload.app === "adapter") return Wifi;
  if (win.payload.app === "control") return Wrench;
  if (win.payload.app === "system") return Monitor;
  if (win.payload.app === "mmc") return Wrench;
  return Monitor;
}

function activateWindows(windows: SimWindow[], activeId: string | undefined, dispatch: (action: import("@/lib/sim/types").Action) => unknown) {
  if (windows.length === 1) {
    const only = windows[0];
    dispatch(only.id === activeId && !only.minimized ? { type: "ui.minimize", id: only.id } : { type: "ui.focus", id: only.id });
    return;
  }
  const index = windows.findIndex((win) => win.id === activeId);
  const next = windows[(index + 1) % windows.length];
  dispatch({ type: "ui.focus", id: next.id });
}

function Clock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = window.setTimeout(tick, 0);
    const interval = window.setInterval(tick, 60_000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
    };
  }, []);
  if (!now) return <span className="inline-block h-10 w-16" aria-hidden="true" />;
  const time = now.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const date = now.toLocaleDateString(undefined, { month: "numeric", day: "numeric", year: "numeric" });
  return (
    <div tabIndex={0} className="min-w-16 px-2 text-right text-[11px] leading-tight text-[#1a1a1a] outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]" aria-label={`${time}, ${date}`}>
      <div>{time}</div>
      <div>{date}</div>
    </div>
  );
}

function StartGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <rect x="1" y="1" width="6.5" height="6.5" rx="1.4" fill="#0067c0" />
      <rect x="10.5" y="1" width="6.5" height="6.5" rx="1.4" fill="#4da3e8" />
      <rect x="1" y="10.5" width="6.5" height="6.5" rx="1.4" fill="#4da3e8" />
      <rect x="10.5" y="10.5" width="6.5" height="6.5" rx="1.4" fill="#0067c0" />
    </svg>
  );
}

function AppGlyph({ icon: Icon, large }: { icon: LucideIcon; large?: boolean }) {
  return (
    <span className={`grid place-items-center rounded-md bg-[#e5f1fb] text-[#0f6cbd] ${large ? "h-8 w-8" : "h-6 w-6"}`}>
      <Icon className={large ? "h-5 w-5" : "h-4 w-4"} strokeWidth={1.75} aria-hidden="true" />
    </span>
  );
}

const topButton = `${chromeButton} shrink-0 whitespace-nowrap`;
const taskButton = "relative grid h-10 w-10 shrink-0 place-items-center rounded outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-[#0067c0]";
const trayButton = "grid h-10 w-10 place-items-center rounded outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-[#0067c0]";
function WindowFrame({ win }: { win: SimWindow }) {
  const { dispatch, requestClose, bounds } = useSim();
  const [snap, setSnap] = useState<null | "top" | "left" | "right">(null);
  const active = useSim().state.desktop.windows.filter((item) => !item.minimized).sort((left, right) => right.z - left.z)[0]?.id === win.id;
  const workHeight = Math.max(260, bounds.height - 48);

  // When the desktop changes size, or a window opens from an old save or stops being maximized, keep it in reach.
  const latest = useRef(win);
  useEffect(() => {
    latest.current = win;
  }, [win]);
  useEffect(() => {
    if (win.maximized) return;
    const box = fitWindow(latest.current, { width: bounds.width, height: bounds.height });
    if (box) dispatch({ type: "ui.bounds", id: win.id, ...box });
  }, [bounds.width, bounds.height, dispatch, win.id, win.maximized]);

  function focus() {
    dispatch({ type: "ui.focus", id: win.id });
  }

  function onDrag(event: ReactPointerEvent<HTMLElement>) {
    if (event.button !== 0 || (event.target as HTMLElement).closest("button")) return;
    focus();
    const layer = document.querySelector("[data-window-layer]")?.getBoundingClientRect();
    let originX = win.x;
    let originY = win.y;
    let width = win.width;
    const height = win.height;
    if (win.maximized) {
      width = Math.min(win.width, bounds.width);
      originX = Math.max(0, (layer ? event.clientX - layer.left : event.clientX) - width / 2);
      originY = 0;
      dispatch({ type: "ui.restore", id: win.id });
      dispatch({ type: "ui.bounds", id: win.id, x: originX, y: originY, width, height });
    }
    const startX = event.clientX;
    const startY = event.clientY;
    let edge: null | "top" | "left" | "right" = null;
    function move(next: PointerEvent) {
      const rect = document.querySelector("[data-window-layer]")?.getBoundingClientRect();
      if (rect) {
        if (next.clientY - rect.top < 10) edge = "top";
        else if (next.clientX - rect.left < 14) edge = "left";
        else if (rect.right - next.clientX < 14) edge = "right";
        else edge = null;
        setSnap(edge);
      }
      const x = Math.min(Math.max(0, originX + next.clientX - startX), Math.max(0, bounds.width - 80));
      const y = Math.min(Math.max(0, originY + next.clientY - startY), Math.max(0, bounds.height - 48 - 32));
      dispatch({ type: "ui.bounds", id: win.id, x, y, width, height });
    }
    function up() {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      setSnap(null);
      if (edge === "top") dispatch({ type: "ui.maximize", id: win.id });
      else if (edge === "left" || edge === "right") {
        dispatch({ type: "ui.restore", id: win.id });
        dispatch({
          type: "ui.bounds",
          id: win.id,
          x: edge === "left" ? 0 : Math.round(bounds.width / 2),
          y: 0,
          width: Math.round(bounds.width / 2),
          height: workHeight,
        });
      }
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  function onResize(event: ReactPointerEvent<HTMLElement>, direction: string) {
    event.stopPropagation();
    event.preventDefault();
    focus();
    const start = { x: event.clientX, y: event.clientY, boxX: win.x, boxY: win.y, width: win.width, height: win.height };
    function move(next: PointerEvent) {
      const dx = next.clientX - start.x;
      const dy = next.clientY - start.y;
      let { boxX: x, boxY: y, width, height } = start;
      if (direction.includes("e")) width = start.width + dx;
      if (direction.includes("s")) height = start.height + dy;
      if (direction.includes("w")) {
        width = start.width - dx;
        x = start.boxX + start.width - Math.max(420, width);
        width = start.boxX + start.width - x;
      }
      if (direction.includes("n")) {
        height = start.height - dy;
        y = start.boxY + start.height - Math.max(260, height);
        height = start.boxY + start.height - y;
      }
      width = Math.min(Math.max(420, width), Math.max(420, bounds.width - x));
      height = Math.min(Math.max(260, height), Math.max(260, bounds.height - 48 - y));
      x = Math.max(0, x);
      y = Math.max(0, y);
      dispatch({ type: "ui.bounds", id: win.id, x, y, width, height });
    }
    function up() {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  const style = win.maximized
    ? { left: 0, top: 0, right: 0, bottom: 0, width: "auto", height: "auto", zIndex: win.z }
    : { left: win.x, top: win.y, width: win.width, height: win.height, zIndex: win.z };

  return (
    <section
      hidden={win.minimized}
      aria-label={win.title}
      className={`absolute flex min-h-0 flex-col overflow-hidden border border-black/10 bg-[#f3f3f3] shadow-[0_12px_40px_rgba(0,0,0,0.28)] ${win.maximized ? "rounded-none" : "rounded-lg"}`}
      style={style}
      onPointerDown={focus}
    >
      {snap && typeof document !== "undefined" ? createPortal(
        <div
          className="pointer-events-none absolute z-[80] rounded-lg bg-[#0067c0]/25 ring-2 ring-[#0067c0]/50"
          style={snap === "top" ? { inset: 8 } : snap === "left" ? { left: 8, top: 8, bottom: 8, width: "calc(50% - 12px)" } : { right: 8, top: 8, bottom: 8, width: "calc(50% - 12px)" }}
        />,
        document.querySelector("[data-window-layer]") ?? document.body,
      ) : null}
      <header
        className={`flex h-8 shrink-0 cursor-default items-center gap-2 px-2 ${active ? "bg-[#f3f3f3] text-[#1a1a1a]" : "bg-[#ececec] text-[#5c5c5c]"}`}
        onPointerDown={onDrag}
        onDoubleClick={() => dispatch(win.maximized ? { type: "ui.restore", id: win.id } : { type: "ui.maximize", id: win.id })}
      >
        <AppGlyph icon={iconFor(win)} />
        {win.payload.app === "explorer" ? (
          <span className="truncate rounded-md bg-white px-3 py-0.5 text-xs shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]">{win.title}</span>
        ) : (
          <span className="min-w-0 flex-1 truncate text-xs">{win.title}</span>
        )}
        <span className="ml-auto flex">
          <button type="button" aria-label="Minimize" className={windowButton} onClick={() => dispatch({ type: "ui.minimize", id: win.id })}>
            <Caption kind="min" />
          </button>
          <button type="button" aria-label={win.maximized ? "Restore" : "Maximize"} className={windowButton} onClick={() => dispatch(win.maximized ? { type: "ui.restore", id: win.id } : { type: "ui.maximize", id: win.id })}>
            <Caption kind={win.maximized ? "restore" : "max"} />
          </button>
          <button type="button" aria-label="Close" className={`${windowButton} hover:bg-[#c42b1c] hover:text-white`} onClick={() => requestClose(win.id)}>
            <Caption kind="close" />
          </button>
        </span>
      </header>
      <div className="min-h-0 flex-1">
        <WindowBody win={win} />
      </div>
      {win.maximized
        ? null
        : (["n", "s", "e", "w", "ne", "nw", "se", "sw"] as const).map((direction) => (
            <div key={direction} className={resizeClass(direction)} onPointerDown={(event) => onResize(event, direction)} />
          ))}
    </section>
  );
}

function WindowBody({ win }: { win: SimWindow }) {
  if (win.payload.app === "powershell" || win.payload.app === "cmd") return <TerminalWindow win={win} />;
  if (win.payload.app === "explorer") return <ExplorerWindow win={win} />;
  if (win.payload.app === "notepad") return <NotepadWindow win={win} />;
  if (win.payload.app === "recycle") return <RecycleWindow />;
  if (win.payload.app === "registry") return <RegistryWindow win={win} />;
  if (win.payload.app === "windows-security") return <WindowsSecurityWindow />;
  if (win.payload.app === "firmware") return <FirmwareWindow win={win} />;
  if (win.payload.app === "task-manager") return <TaskManagerWindow win={win} />;
  if (win.payload.app === "server-manager" || win.payload.app === "roles" || win.payload.app === "network" || win.payload.app === "adapter" || win.payload.app === "system" || win.payload.app === "settings" || win.payload.app === "control" || win.payload.app === "mmc") return <AdminBody win={win} />;
  return <p className="grid h-full place-items-center bg-[#f8fafc] text-base text-[#1a1a1a]">Coming soon</p>;
}

function resizeClass(direction: string) {
  const base = "absolute z-10";
  if (direction === "n") return `${base} top-0 right-2 left-2 h-1.5 cursor-ns-resize`;
  if (direction === "s") return `${base} right-2 bottom-0 left-2 h-1.5 cursor-ns-resize`;
  if (direction === "e") return `${base} top-2 right-0 bottom-2 w-1.5 cursor-ew-resize`;
  if (direction === "w") return `${base} top-2 bottom-2 left-0 w-1.5 cursor-ew-resize`;
  if (direction === "ne") return `${base} top-0 right-0 h-3 w-3 cursor-nesw-resize`;
  if (direction === "nw") return `${base} top-0 left-0 h-3 w-3 cursor-nwse-resize`;
  if (direction === "se") return `${base} right-0 bottom-0 h-3 w-3 cursor-nwse-resize`;
  return `${base} bottom-0 left-0 h-3 w-3 cursor-nesw-resize`;
}

function Wallpaper({ src, blur = false }: { src: string; blur?: boolean }) {
  return (
    <div className={`absolute inset-0 ${wallpaperClass}`} aria-hidden="true">
      <div className={`absolute inset-0 bg-cover bg-center bg-no-repeat ${blur ? "scale-110 blur-2xl" : ""}`} style={{ backgroundImage: `url("${src}")` }} />
    </div>
  );
}

function LockScreen({ wallpaper, onContinue }: { wallpaper: string; onContinue: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    ref.current?.focus();
    const timer = window.setTimeout(() => setNow(new Date()), 0);
    const interval = window.setInterval(() => setNow(new Date()), 60_000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
    };
  }, []);
  const time = now?.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const date = now?.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  return (
    <button
      ref={ref}
      type="button"
      className="absolute inset-0 z-[60] flex w-full flex-col items-center pt-[16%] text-white outline-none focus-visible:ring-2 focus-visible:ring-white"
      onClick={onContinue}
      onKeyDown={(event) => {
        // Let Tab and Shift+Tab move focus on, so the lock screen is not a keyboard trap.
        if (event.key === "Tab") return;
        event.preventDefault();
        onContinue();
      }}
    >
      <Wallpaper src={wallpaper} />
      <span className="relative text-7xl font-semibold tracking-tight [text-shadow:0_2px_12px_rgba(0,0,0,0.45)]">{time ?? ""}</span>
      <span className="relative mt-2 text-xl [text-shadow:0_1px_6px_rgba(0,0,0,0.45)]">{date ?? ""}</span>
      <span className="relative mt-10 text-base [text-shadow:0_1px_4px_rgba(0,0,0,0.6)]">Press Ctrl+Alt+Delete to unlock</span>
    </button>
  );
}

function SignIn({ wallpaper, password: expected, onSuccess }: { wallpaper: string; password: string; onSuccess: () => void }) {
  const { state } = useSim();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [hint, setHint] = useState(false);
  const [focused, setFocused] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <form
      className="absolute inset-0 z-[60] flex flex-col items-center justify-center text-white"
      onSubmit={(event) => {
        event.preventDefault();
        if (!acceptAdministratorPassword(password, expected)) {
          setError("The password is incorrect. Try again.");
          setPassword("");
          return;
        }
        onSuccess();
      }}
    >
      <Wallpaper src={wallpaper} blur />
      <style>{`#server-password::placeholder { color: #5F5F5F; opacity: 1; }`}</style>
      <div className="relative flex w-80 flex-col items-center rounded-2xl bg-black/60 px-8 py-8">
        <span className="grid h-24 w-24 place-items-center rounded-full bg-white/90 text-[#0f6cbd]">
          <UserRound className="h-12 w-12" aria-hidden="true" />
        </span>
        <p className="mt-4 text-2xl">{state.setup?.accountName ?? "Administrator"}</p>
        <label className="sr-only" htmlFor="server-password">Password</label>
        <div className="relative mt-4 w-full">
          <input
            ref={ref}
            id="server-password"
            type="password"
            autoComplete="off"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Password"
            style={focused ? { outline: "2px solid #0067c0", outlineOffset: 1 } : undefined}
            className="h-9 w-full rounded-[6px] border border-[rgba(0,0,0,0.25)] bg-[rgba(255,255,255,0.92)] pr-10 pl-3 text-sm text-[#1B1B1B] outline-none placeholder:text-[#5F5F5F]"
          />
          <button type="submit" aria-label="Sign in" className="absolute top-1 right-1 grid h-7 w-7 place-items-center rounded bg-[#0067c0] text-white outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0]">
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {error ? (
          <p role="alert" className="mt-2 w-full text-center text-sm text-white">
            {error}
          </p>
        ) : null}
        <button type="button" className="mt-3 text-sm text-white underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-white" onClick={() => setHint(true)}>
          I forgot my password
        </button>
        {hint ? <p className="mt-2 text-center text-sm text-white">Check your ticket for the credentials.</p> : null}
      </div>
      <p className="absolute bottom-8 text-sm [text-shadow:0_1px_4px_rgba(0,0,0,0.8)]">{state.hostname}</p>
    </form>
  );
}

function Restarting() {
  return (
    <div className="absolute inset-0 z-[60] grid place-items-center bg-[#041525]/80 text-white" role="status">
      <p className="text-2xl font-semibold">Restarting</p>
    </div>
  );
}

function Shutdown({ onDone, reduced }: { onDone: () => void; reduced: boolean }) {
  useEffect(() => {
    const timer = window.setTimeout(onDone, reduced ? 0 : 1600);
    return () => window.clearTimeout(timer);
  }, [onDone, reduced]);
  return (
    <div className="absolute inset-0 z-[60] grid place-items-center bg-[#041525] text-white" role="status">
      <p className="text-2xl font-semibold">Shutting down</p>
    </div>
  );
}

function OffScreen({ onStart }: { onStart: () => void }) {
  return (
    <div className="absolute inset-0 z-[60] grid place-items-center bg-black text-white">
      <div className="text-center">
        <p className="text-2xl">This machine is off</p>
        <button type="button" className="mt-6 h-10 rounded-md bg-white px-4 text-sm font-semibold text-black outline-none focus-visible:ring-2 focus-visible:ring-white" onClick={onStart}>
          Start machine
        </button>
      </div>
    </div>
  );
}

function Caption({ kind }: { kind: "min" | "max" | "restore" | "close" }) {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1">
      {kind === "min" ? <path d="M1 8.5h8" /> : null}
      {kind === "max" ? <rect x="1.2" y="1.2" width="7.6" height="7.6" /> : null}
      {kind === "restore" ? <><rect x="2.2" y="1" width="6.2" height="6.2" /><path d="M1.5 3.2V9h5.6" /></> : null}
      {kind === "close" ? <path d="M1.5 1.5l7 7M8.5 1.5l-7 7" /> : null}
    </svg>
  );
}

const wallpaperClass = "bg-[#041525] bg-[radial-gradient(ellipse_at_18%_22%,rgba(56,189,248,0.55),transparent_46%),radial-gradient(ellipse_at_78%_18%,rgba(8,145,178,0.65),transparent_42%),radial-gradient(ellipse_at_60%_78%,rgba(37,99,235,0.45),transparent_48%),conic-gradient(from_140deg_at_42%_46%,#041525,#0c4a6e,#083344,#164e63,#041525)]";
const windowButton = "inline-flex h-8 w-11 items-center justify-center text-[#1a1a1a] outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0067c0]";
