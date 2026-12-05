"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import {
  FileText,
  Folder,
  Grid2x2,
  Minus,
  Monitor,
  Server,
  ShieldCheck,
  Square,
  SquareTerminal,
  Terminal,
  Trash2,
  Wifi,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { commit, reduce } from "@/lib/sim/engine";
import { binaryPreview, childrenOf, lookup, uniqueName } from "@/lib/sim/fs";
import { createWindowsServer2025 } from "@/lib/sim/machines/windows-server-2025";
import { createIndexedDbStore } from "@/lib/sim/persistence";
import { MACHINE_ID } from "@/lib/sim/types";
import type { Action, FsFailure, FsNode, MachineState, SimWindow, WindowPayload } from "@/lib/sim/types";
import { Dialog } from "./dialog";
import { ExplorerWindow, RecycleWindow } from "./explorer-window";
import { NotepadWindow } from "./notepad-window";
import { SimContext, useSim } from "./sim-context";
import type { Launch } from "./sim-context";
import { TerminalWindow } from "./terminal-window";

const HOME = "C:\\Users\\Administrator";
const DESKTOP = `${HOME}\\Desktop`;
const store = createIndexedDbStore();

export function WindowsServer() {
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
        <Link href="/path?domain=windows-administration" className="text-sm font-medium text-[#93c5fd] underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#93c5fd]">
          Back to learning path
        </Link>
      </div>
      <div className="hidden h-full min-[900px]:block">
        <Machine />
      </div>
    </div>
  );
}

function Machine() {
  const [ready, setReady] = useState(false);
  const [state, rawDispatch] = useStateMachine();
  const [phase, setPhase] = useState<"lock" | "signin" | "desktop" | "restarting">("lock");
  const [status, setStatus] = useState("Progress saved");
  const [saveInfo, setSaveInfo] = useState<{ bytes: number; ms: number } | null>(null);
  const [bounds, setBounds] = useState({ width: 1100, height: 700 });
  const [reduced, setReduced] = useState(false);
  const [full, setFull] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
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
      void store.load(MACHINE_ID).then((saved) => {
        if (saved) {
          stateRef.current = saved;
          rawDispatch({ action: { type: "replace", state: saved }, now: "" });
        }
        setReady(true);
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [rawDispatch]);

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
    const measure = () => setBounds({ width: node.clientWidth, height: node.clientHeight });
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
      void store.save(MACHINE_ID, state).then((info) => {
        setSaveInfo(info);
        setStatus("Progress saved");
      });
    }, 500);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(timer);
    };
  }, [ready, state]);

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

  const openLaunch = useCallback(
    (launch: Launch) => {
      if (launch.kind === "coming-soon" && launch.label === "Server Manager") {
        const existing = state.desktop.windows.find((win) => win.payload.app === "coming-soon" && win.payload.label === "Server Manager");
        if (existing) {
          dispatch({ type: "ui.focus", id: existing.id });
          return;
        }
      }
      const opened = launchWindow(state, launch, bounds);
      dispatch({ type: "ui.open", ...opened });
    },
    [bounds, dispatch, state],
  );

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
    void store.clear(MACHINE_ID);
    dispatch({ type: "replace", state: createWindowsServer2025() });
    setPhase("lock");
    setResetOpen(false);
  }

  if (!ready) return <div className="h-full bg-[#0c3b66]" />;

  const api = { state, dispatch, bounds, reduced, openLaunch, requestClose, registerCloser, restart, signOut };
  return (
    <SimContext.Provider value={api}>
      <div ref={rootRef} className="flex h-full flex-col bg-[#111318] text-white">
        <header className="flex h-12 shrink-0 items-center gap-3 border-b border-[#2a3140] px-4">
          <span className="inline-flex items-center gap-2 font-semibold">
            <ShieldCheck className="h-5 w-5 text-[#60a5fa]" aria-hidden="true" />
            CyberDrill
          </span>
          <h1 className="text-sm font-semibold">2.1 Build a Windows Server</h1>
          <p className="hidden text-sm text-[#a1a1aa] min-[1100px]:block">Windows Administration · Project</p>
          <span
            className="ml-auto rounded-full border border-[#2e2e33] bg-[#27272a] px-2.5 py-1 text-xs text-[#d4d4d8]"
            role="status"
            aria-live="polite"
            title={saveInfo ? `${status}. ${saveInfo.bytes} bytes in ${Math.round(saveInfo.ms)} ms` : status}
          >
            {status}
          </span>
          <button type="button" className={chromeButton} onClick={() => setResetOpen(true)}>
            Reset
          </button>
          <button type="button" className={chromeButton} onClick={() => void toggleFull()}>
            {full ? "Exit full screen" : "Full screen"}
          </button>
          <Link href="/path?domain=windows-administration" className={chromeButton}>
            Exit
          </Link>
        </header>
        <div ref={screenRef} className="relative min-h-0 flex-1 bg-[#0c3b66]">
          <div className="absolute inset-0" inert={phase !== "desktop"}>
            <Desktop key={state.hostname} />
          </div>
          {phase === "restarting" ? <Restarting /> : null}
          {phase === "lock" ? <LockScreen onContinue={() => setPhase("signin")} /> : null}
          {phase === "signin" ? <SignIn onSuccess={() => setPhase("desktop")} /> : null}
        </div>
      </div>
      {resetOpen ? (
        <Dialog title="Reset this machine?" onClose={() => setResetOpen(false)}>
          <p className="mt-3 text-sm text-[#e4e4e7]">Everything you changed on this server will be erased and it will start fresh.</p>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" className={chromeButton} onClick={() => setResetOpen(false)}>
              Cancel
            </button>
            <button type="button" className="rounded-md bg-[#dc2626] px-3 py-1.5 text-sm font-semibold text-white outline-none hover:bg-[#b91c1c] focus-visible:ring-2 focus-visible:ring-[#fca5a5]" onClick={resetMachine}>
              Reset machine
            </button>
          </div>
        </Dialog>
      ) : null}
    </SimContext.Provider>
  );
}

function useStateMachine() {
  return useReducerMachine();
}

function useReducerMachine() {
  return useStateReducer();
}

function useStateReducer() {
  const [state, setState] = useState<MachineState>(() => createWindowsServer2025());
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
  const y = Math.min(24 + slot * 26, Math.max(0, bounds.height - 44 - height));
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
  if (launch.kind === "recycle") return { title: "Recycle Bin", width: 520, height: 360, payload: { app: "recycle" } };
  return { title: launch.label, width: 480, height: 300, payload: { app: "coming-soon", label: launch.label } };
}

function notepadPreset(path: string, node: FsNode | null): { title: string; width: number; height: number; payload: WindowPayload } {
  const name = path.split("\\").pop() || "Untitled";
  const content = node?.type === "file" ? (node.content ?? binaryPreview(node)) : "";
  return { title: `${name} - Notepad`, width: 680, height: 460, payload: { app: "notepad", path, name, content, saved: content } };
}

function Desktop() {
  const { state, openLaunch } = useSim();
  const [selected, setSelected] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; submenu: "view" | "new" | null } | null>(null);
  const [smallIcons, setSmallIcons] = useState(false);
  const found = lookup(state.fs, DESKTOP);
  const files = found.node && found.node.type !== "file" ? childrenOf(state.fs, found.node).filter((node) => !node.attributes.hidden && !node.attributes.system) : [];
  const icons: Array<{ id: string; label: string; icon: LucideIcon; launch: Launch }> = [
    { id: "this-pc", label: "This PC", icon: Monitor, launch: { kind: "explorer", path: "This PC" } },
    { id: "recycle", label: "Recycle Bin", icon: Trash2, launch: { kind: "recycle" } },
    { id: "server", label: "Server Manager", icon: Server, launch: { kind: "coming-soon", label: "Server Manager" } },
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
    if (!menu) return;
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
  }, [menu]);

  return (
    <div className="absolute inset-0" onMouseDown={() => setSelected(null)}>
      <div
        className="absolute inset-x-0 top-0 bottom-11"
        onContextMenu={(event) => {
          const target = event.target as HTMLElement;
          if (target.closest("[data-icon]") || target.closest("section")) return;
          event.preventDefault();
          setMenu({ x: event.clientX, y: event.clientY, submenu: null });
        }}
      >
        <div className={`flex flex-col items-start gap-2 p-3 ${smallIcons ? "w-20" : "w-24"}`}>
          {icons.map((icon) => (
            <button
              key={icon.id}
              type="button"
              data-icon="true"
              aria-pressed={selected === icon.id}
              className={`flex w-full flex-col items-center gap-1 rounded px-1 py-1 text-center outline-none focus-visible:ring-2 focus-visible:ring-[#93c5fd] ${selected === icon.id ? "bg-white/20" : "hover:bg-white/10"}`}
              onMouseDown={(event) => event.stopPropagation()}
              onClick={() => setSelected(icon.id)}
              onDoubleClick={() => openLaunch(icon.launch)}
              onKeyDown={(event) => {
                if (event.key === "Enter") openLaunch(icon.launch);
              }}
            >
              <icon.icon className={smallIcons ? "h-5 w-5" : "h-8 w-8"} aria-hidden="true" />
              <span className="line-clamp-2 text-[11px] leading-tight text-white drop-shadow">{icon.label}</span>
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
  const left = Math.min(menu.x, window.innerWidth - 220);
  const top = Math.min(menu.y, window.innerHeight - 220);
  function create(item: "directory" | "file") {
    const found = lookup(state.fs, DESKTOP);
    if (!found.node || found.node.type === "file") return;
    const name = item === "directory" ? uniqueName(state.fs, found.node, "New folder") : uniqueName(state.fs, found.node, "New Text Document", ".txt");
    dispatch({ type: "fs.create", path: `${DESKTOP}\\${name}`, cwd: DESKTOP, item, content: "" });
    setMenu(null);
  }
  return (
    <div role="menu" data-desktop-menu="true" className="fixed z-[70] min-w-48 rounded-md border border-[#d4d4d8] bg-white py-1 text-sm text-[#1a1a1a] shadow-lg" style={{ left, top }}>
      <button type="button" role="menuitem" aria-expanded={menu.submenu === "view"} className={menuItem} onClick={() => setMenu({ ...menu, submenu: menu.submenu === "view" ? null : "view" })}>
        View
      </button>
      {menu.submenu === "view" ? (
        <div className="px-2 pb-1">
          <button type="button" role="menuitemradio" aria-checked={!smallIcons} className={menuItem} onClick={() => { setSmallIcons(false); setMenu(null); }}>
            Large icons
          </button>
          <button type="button" role="menuitemradio" aria-checked={smallIcons} className={menuItem} onClick={() => { setSmallIcons(true); setMenu(null); }}>
            Small icons
          </button>
        </div>
      ) : null}
      <button type="button" role="menuitem" className={menuItem} onClick={() => setMenu(null)}>
        Refresh
      </button>
      <button type="button" role="menuitem" aria-expanded={menu.submenu === "new"} className={menuItem} onClick={() => setMenu({ ...menu, submenu: menu.submenu === "new" ? null : "new" })}>
        New
      </button>
      {menu.submenu === "new" ? (
        <div className="px-2 pb-1">
          <button type="button" role="menuitem" className={menuItem} onClick={() => create("directory")}>
            Folder
          </button>
          <button type="button" role="menuitem" className={menuItem} onClick={() => create("file")}>
            Text Document
          </button>
        </div>
      ) : null}
      <button
        type="button"
        role="menuitem"
        className={menuItem}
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
  const { state, dispatch, openLaunch, restart, signOut } = useSim();
  const [startOpen, setStartOpen] = useState(false);
  const [powerOpen, setPowerOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const active = state.desktop.windows.filter((win) => !win.minimized).sort((left, right) => right.z - left.z)[0];

  useEffect(() => {
    if (!startOpen) return;
    function onPointer(event: PointerEvent) {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) setStartOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setStartOpen(false);
        setPowerOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [startOpen]);

  return (
    <>
      <div className="absolute inset-x-0 bottom-0 z-40 flex h-11 items-center gap-2 border-t border-[#243044] bg-[#172033] px-2">
        <button
          ref={buttonRef}
          type="button"
          aria-expanded={startOpen}
          aria-controls="start-menu"
          className="inline-flex h-8 w-10 items-center justify-center rounded outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#93c5fd]"
          onClick={() => setStartOpen((open) => !open)}
        >
          <Grid2x2 className="h-5 w-5" aria-hidden="true" />
          <span className="sr-only">Start</span>
        </button>
        <div className="flex min-w-0 flex-1 gap-1 overflow-hidden">
          {state.desktop.windows.map((win) => (
            <button
              key={win.id}
              type="button"
              aria-pressed={active?.id === win.id}
              className={`flex h-8 min-w-0 max-w-44 items-center rounded px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-[#93c5fd] ${active?.id === win.id ? "bg-[#2563eb] text-white" : "bg-white/10 text-[#e4e4e7]"}`}
              onClick={() => dispatch(active?.id === win.id ? { type: "ui.minimize", id: win.id } : { type: "ui.focus", id: win.id })}
            >
              <span className="truncate">{win.title}</span>
            </button>
          ))}
        </div>
        <span title="HQ-LAN, Internet access" aria-label="HQ-LAN, Internet access" className="inline-flex h-8 w-8 items-center justify-center">
          <Wifi className="h-4 w-4" aria-hidden="true" />
        </span>
        <Clock />
      </div>
      {startOpen ? (
        <div ref={menuRef} id="start-menu" role="menu" className="absolute bottom-12 left-2 z-50 w-72 rounded-lg border border-[#d4d4d8] bg-[#f8fafc] p-2 text-sm text-[#1a1a1a] shadow-2xl">
          {START_APPS.map((app) => (
            <button
              key={app.label}
              type="button"
              role="menuitem"
              className={menuItem}
              onClick={() => {
                openLaunch(app.launch);
                setStartOpen(false);
              }}
            >
              {app.label}
            </button>
          ))}
          <div className="relative mt-1 border-t border-[#e4e4e7] pt-1">
            <button type="button" className={menuItem} aria-expanded={powerOpen} onClick={() => setPowerOpen((open) => !open)}>
              Power
            </button>
            {powerOpen ? (
              <div className="px-2">
                <button
                  type="button"
                  role="menuitem"
                  className={menuItem}
                  onClick={() => {
                    setStartOpen(false);
                    signOut();
                  }}
                >
                  Sign out
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={menuItem}
                  onClick={() => {
                    setStartOpen(false);
                    restart(false);
                  }}
                >
                  Restart
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}

const START_APPS: Array<{ label: string; launch: Launch }> = [
  { label: "Server Manager", launch: { kind: "coming-soon", label: "Server Manager" } },
  { label: "Windows PowerShell", launch: { kind: "powershell" } },
  { label: "Windows PowerShell ISE (Coming soon)", launch: { kind: "coming-soon", label: "Windows PowerShell ISE" } },
  { label: "Command Prompt", launch: { kind: "cmd" } },
  { label: "File Explorer", launch: { kind: "explorer", path: "This PC" } },
  { label: "Notepad", launch: { kind: "notepad" } },
  { label: "Task Manager (Coming soon)", launch: { kind: "coming-soon", label: "Task Manager" } },
  { label: "Control Panel (Coming soon)", launch: { kind: "coming-soon", label: "Control Panel" } },
];

function Clock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const timer = window.setInterval(tick, 60_000);
    return () => window.clearInterval(timer);
  }, []);
  if (!now) return <span className="inline-block h-8 w-16" aria-hidden="true" />;
  const time = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const date = now.toLocaleDateString("en-US", { month: "numeric", day: "numeric", year: "numeric" });
  return (
    <div className="min-w-16 text-right text-[11px] leading-tight" aria-label={`${time}, ${date}`}>
      <div>{time}</div>
      <div>{date}</div>
    </div>
  );
}

function WindowFrame({ win }: { win: SimWindow }) {
  const { dispatch, requestClose, bounds } = useSim();
  const active = useSim().state.desktop.windows.filter((item) => !item.minimized).sort((left, right) => right.z - left.z)[0]?.id === win.id;

  function focus() {
    dispatch({ type: "ui.focus", id: win.id });
  }

  function onDrag(event: ReactPointerEvent<HTMLElement>) {
    if (win.maximized || event.button !== 0 || (event.target as HTMLElement).closest("button")) return;
    focus();
    const startX = event.clientX;
    const startY = event.clientY;
    const originX = win.x;
    const originY = win.y;
    function move(next: PointerEvent) {
      const x = Math.min(Math.max(0, originX + next.clientX - startX), Math.max(0, bounds.width - 80));
      const y = Math.min(Math.max(0, originY + next.clientY - startY), Math.max(0, bounds.height - 44 - 36));
      dispatch({ type: "ui.bounds", id: win.id, x, y, width: win.width, height: win.height });
    }
    function up() {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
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
      height = Math.min(Math.max(260, height), Math.max(260, bounds.height - 44 - y));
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
      className="absolute flex min-h-0 flex-col overflow-hidden rounded-md border border-[#314158] bg-[#f8fafc] shadow-2xl"
      style={style}
      onPointerDown={focus}
    >
      <header
        className={`flex h-9 shrink-0 cursor-default items-center gap-2 px-2 text-white ${active ? "bg-[#243044]" : "bg-[#1b2838]"}`}
        onPointerDown={onDrag}
        onDoubleClick={() => dispatch(win.maximized ? { type: "ui.restore", id: win.id } : { type: "ui.maximize", id: win.id })}
      >
        <span className="min-w-0 flex-1 truncate text-sm">{win.title}</span>
        <button type="button" aria-label="Minimize" className={windowButton} onClick={() => dispatch({ type: "ui.minimize", id: win.id })}>
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={win.maximized ? "Restore" : "Maximize"}
          className={windowButton}
          onClick={() => dispatch(win.maximized ? { type: "ui.restore", id: win.id } : { type: "ui.maximize", id: win.id })}
        >
          <Square className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button type="button" aria-label="Close" className={`${windowButton} hover:bg-[#dc2626]`} onClick={() => requestClose(win.id)}>
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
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

function LockScreen({ onContinue }: { onContinue: () => void }) {
  const { state } = useSim();
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <button
      ref={ref}
      type="button"
      className="absolute inset-0 z-[60] flex flex-col items-center justify-center gap-3 bg-[#0c3b66] text-white outline-none focus-visible:ring-2 focus-visible:ring-[#93c5fd]"
      onClick={onContinue}
      onKeyDown={(event) => {
        event.preventDefault();
        onContinue();
      }}
    >
      <span className="text-3xl font-semibold">{state.hostname}</span>
      <span className="text-base">Press Ctrl+Alt+Delete to unlock</span>
    </button>
  );
}

function SignIn({ onSuccess }: { onSuccess: () => void }) {
  const { state } = useSim();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <form
      className="absolute inset-0 z-[60] flex flex-col items-center justify-center bg-[#0c3b66] text-white"
      onSubmit={(event) => {
        event.preventDefault();
        if (!password) {
          setError("The password is incorrect. Try again.");
          return;
        }
        onSuccess();
      }}
    >
      <h2 className="text-3xl font-semibold">{state.hostname}</h2>
      <p className="mt-6 text-lg">Administrator</p>
      <label className="mt-4 text-sm" htmlFor="server-password">
        Password
      </label>
      <input
        ref={ref}
        id="server-password"
        type="password"
        autoComplete="off"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        className="mt-1 h-10 w-64 rounded border border-[#93c5fd] bg-[#071526] px-3 outline-none focus-visible:ring-2 focus-visible:ring-[#93c5fd]"
      />
      {error ? (
        <p role="alert" className="mt-3 max-w-sm text-center text-sm text-[#fecaca]">
          {error}
        </p>
      ) : null}
      <button type="submit" className="mt-4 h-10 rounded-md bg-[#2563eb] px-4 text-sm font-semibold text-white outline-none hover:bg-[#1d4ed8] focus-visible:ring-2 focus-visible:ring-[#93c5fd]">
        Sign in
      </button>
    </form>
  );
}

function Restarting() {
  return (
    <div className="absolute inset-0 z-[60] grid place-items-center bg-[#0c3b66] text-white" role="status">
      <p className="text-2xl font-semibold">Restarting</p>
    </div>
  );
}

const chromeButton = "inline-flex h-8 items-center rounded-md border border-[#3a4558] px-3 text-sm outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#93c5fd]";
const windowButton = "inline-flex h-7 w-7 items-center justify-center rounded outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#93c5fd]";
const menuItem = "block w-full rounded px-3 py-1.5 text-left outline-none hover:bg-[#e4e4e7] focus-visible:bg-[#dbeafe] focus-visible:ring-2 focus-visible:ring-[#2563eb]";
