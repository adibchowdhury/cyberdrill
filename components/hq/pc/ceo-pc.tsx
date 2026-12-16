"use client";

import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BarChart3,
  CalendarDays,
  ChevronRight,
  FileText,
  Folder,
  KanbanSquare,
  LayoutDashboard,
  Mail,
  Network,
  Power,
  Rocket,
  ScrollText,
  Search,
  Trash2,
  UserRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { HQ_TIME_ZONE, agentInfo, type AgentId } from "@/lib/hq/agents";
import type { AgentStatus, HqData } from "@/lib/hq/data";
import { LIGHT_CSS, CalendarApp, CommandCenterApp, DocumentApp, MailApp, OrgChartApp, PerformanceApp, ProfileApp, TasksApp, UsageApp, type AppProps } from "./apps";
import { LaunchProgressApp } from "./launch-app";
import { buildDesktop, folderAt, type PcApp, type PcIcon, type PcItem } from "./files";

const WALLPAPER = "/sim/wallpapers/default.png";
const FONT = '"Segoe UI Variable", "Segoe UI", system-ui, sans-serif';

const ICONS: Record<PcIcon, { icon: LucideIcon; tint: string }> = {
  folder: { icon: Folder, tint: "text-[#d9a400]" },
  doc: { icon: FileText, tint: "text-[#2b579a]" },
  log: { icon: ScrollText, tint: "text-[#5c5c5c]" },
  command: { icon: LayoutDashboard, tint: "text-[#b45309]" },
  launch: { icon: Rocket, tint: "text-[#c2410c]" },
  calendar: { icon: CalendarDays, tint: "text-[#0f6cbd]" },
  mail: { icon: Mail, tint: "text-[#0f6cbd]" },
  tasks: { icon: KanbanSquare, tint: "text-[#7c3aed]" },
  chart: { icon: BarChart3, tint: "text-[#107c10]" },
  budget: { icon: Wallet, tint: "text-[#0e7490]" },
  org: { icon: Network, tint: "text-[#0f6cbd]" },
  person: { icon: UserRound, tint: "text-[#0f6cbd]" },
  recycle: { icon: Trash2, tint: "text-[#5c5c5c]" },
};

function iconOf(item: PcItem): PcIcon {
  return item.kind === "folder" ? (item.icon ?? "folder") : item.icon;
}

function appIcon(app: PcApp): PcIcon {
  const map: Record<PcApp["app"], PcIcon> = {
    explorer: "folder",
    document: "doc",
    "command-center": "command",
    launch: "launch",
    calendar: "calendar",
    mail: "mail",
    tasks: "tasks",
    performance: "chart",
    usage: "budget",
    "org-chart": "org",
    profile: "person",
    recycle: "recycle",
  };
  return map[app.app];
}

function appTitle(app: PcApp): string {
  switch (app.app) {
    case "explorer":
      return app.path.at(-1) ?? "Desktop";
    case "document":
      return app.title;
    case "command-center":
      return "Command Center";
    case "launch":
      return "Launch Progress";
    case "calendar":
      return "Company Calendar";
    case "mail":
      return "Messages";
    case "tasks":
      return "Task Board";
    case "performance":
      return "Performance";
    case "usage":
      return "Budget and Usage";
    case "org-chart":
      return "Org chart";
    case "profile":
      return `${agentInfo(app.id).first}, ${agentInfo(app.id).name}`;
    case "recycle":
      return "Recycle Bin";
  }
}

const SIZES: Partial<Record<PcApp["app"], [number, number]>> = {
  explorer: [820, 500],
  document: [820, 600],
  "command-center": [560, 640],
  launch: [760, 680],
  calendar: [960, 560],
  mail: [980, 580],
  tasks: [1120, 580],
  performance: [980, 520],
  usage: [820, 480],
  "org-chart": [900, 600],
  profile: [560, 600],
  recycle: [520, 340],
};

type Win = { id: number; app: PcApp; x: number; y: number; w: number; h: number; z: number; min: boolean; max: boolean };

/** One kind of window per app, except documents, profiles and folders, which open one per item. */
function sameWindow(a: PcApp, b: PcApp) {
  if (a.app !== b.app) return false;
  if (a.app === "document" && b.app === "document") return a.title === b.title;
  if (a.app === "profile" && b.app === "profile") return a.id === b.id;
  if (a.app === "explorer") return false;
  return true;
}

function chicago(instant: number, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-US", { timeZone: HQ_TIME_ZONE, ...options }).format(new Date(instant));
}

/**
 * The founder's computer: a Windows desktop on the monitor in the owner's office. Sign in (no
 * password) to reach the command center, the briefings, the employee directory, the calendar,
 * messages, the task board, performance, budget and the knowledge base, all from the live data.
 */
export function CeoPc({
  data,
  statuses,
  now,
  onRefresh,
  onLeave,
}: {
  data: HqData | null;
  statuses: Record<AgentId, AgentStatus>;
  now: number;
  onRefresh: () => void;
  onLeave: () => void;
}) {
  const [phase, setPhase] = useState<"lock" | "signin" | "welcome" | "desktop">("lock");
  const [windows, setWindows] = useState<Win[]>([]);
  const [startOpen, setStartOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const screen = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);
  const desktop = useMemo(() => buildDesktop(data), [data]);

  const open = useCallback((app: PcApp) => {
    setStartOpen(false);
    setWindows((current) => {
      const top = Math.max(0, ...current.map((win) => win.z)) + 1;
      const existing = current.find((win) => sameWindow(win.app, app));
      if (existing) return current.map((win) => (win.id === existing.id ? { ...win, app, min: false, z: top } : win));
      const box = screen.current?.getBoundingClientRect();
      const width = box?.width ?? 1200;
      const height = (box?.height ?? 800) - 48;
      const [w, h] = SIZES[app.app] ?? [720, 480];
      const slot = current.length % 6;
      const id = nextId.current++;
      return [
        ...current,
        {
          id,
          app,
          w: Math.min(w, width - 24),
          h: Math.min(h, height - 24),
          x: Math.max(0, Math.min(140 + slot * 28, width - w - 12)),
          y: Math.max(0, Math.min(20 + slot * 28, height - h - 12)),
          z: top,
          min: false,
          max: width < 900,
        },
      ];
    });
  }, []);

  const update = useCallback((id: number, patch: Partial<Win>) => setWindows((current) => current.map((win) => (win.id === id ? { ...win, ...patch } : win))), []);
  const focus = useCallback(
    (id: number) =>
      setWindows((current) => {
        const top = Math.max(0, ...current.map((win) => win.z));
        return current.map((win) => (win.id === id ? { ...win, min: false, z: win.z === top ? win.z : top + 1 } : win));
      }),
    [],
  );
  const close = useCallback((id: number) => setWindows((current) => current.filter((win) => win.id !== id)), []);

  // Escape closes the Start menu.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setStartOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (phase !== "welcome") return;
    const timer = window.setTimeout(() => {
      setPhase("desktop");
      open({ app: "command-center" });
    }, 900);
    return () => window.clearTimeout(timer);
  }, [phase, open]);

  const signOut = () => {
    setWindows([]);
    setStartOpen(false);
    setPhase("lock");
  };

  const appProps: AppProps = { data, statuses, now, open, onRefresh };
  const active = windows.filter((win) => !win.min).sort((a, b) => b.z - a.z)[0]?.id;

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-[#0b0b0c] p-[clamp(6px,1vw,14px)] pb-0">
      <style>{LIGHT_CSS}</style>
      {/* the monitor's screen */}
      <div ref={screen} className="relative min-h-0 flex-1 overflow-hidden rounded-[6px] bg-[#041525] text-[#1a1a1a] select-none" style={{ fontFamily: FONT }}>
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url("${WALLPAPER}")` }} aria-hidden />
        {phase === "desktop" ? (
          <>
            <div className="absolute inset-x-0 top-0 bottom-12" onPointerDown={() => setSelected(null)}>
              <div className="flex h-full flex-col flex-wrap content-start items-start gap-1 p-2">
                {desktop.map((item) => (
                  <DesktopIcon
                    key={item.name}
                    item={item}
                    selected={selected === item.name}
                    onSelect={() => setSelected(item.name)}
                    onOpen={() => open(item.kind === "folder" ? { app: "explorer", path: [item.name] } : item.open)}
                  />
                ))}
                <DesktopIcon
                  item={{ kind: "file", name: "Recycle Bin", type: "", icon: "recycle", open: { app: "recycle" } }}
                  selected={selected === "Recycle Bin"}
                  onSelect={() => setSelected("Recycle Bin")}
                  onOpen={() => open({ app: "recycle" })}
                />
              </div>
              {windows.map((win) => (
                <Window key={win.id} win={win} active={win.id === active} onFocus={() => focus(win.id)} onUpdate={(patch) => update(win.id, patch)} onClose={() => close(win.id)}>
                  <WindowBody app={win.app} desktop={desktop} props={appProps} navigate={(path) => update(win.id, { app: { app: "explorer", path } })} />
                </Window>
              ))}
            </div>
            <Taskbar
              windows={windows}
              active={active}
              now={now}
              startOpen={startOpen}
              onStart={() => setStartOpen((value) => !value)}
              onWindow={(win) => (win.id === active ? update(win.id, { min: true }) : focus(win.id))}
              onOpen={open}
            />
            {startOpen ? <StartMenu desktop={desktop} onOpen={open} onSignOut={signOut} onLeave={onLeave} onClose={() => setStartOpen(false)} /> : null}
          </>
        ) : null}
        {phase === "lock" ? <LockScreen now={now} onUnlock={() => setPhase("signin")} /> : null}
        {phase === "signin" || phase === "welcome" ? <SignIn welcome={phase === "welcome"} onSignIn={() => setPhase("welcome")} /> : null}
      </div>
      {/* the bezel's bottom edge, with the way back */}
      <div className="flex h-9 shrink-0 items-center justify-center gap-4 text-[11px] text-[#8a8a8a]">
        <span className="tracking-[0.3em] uppercase">CyberDrill</span>
        <button
          type="button"
          onClick={onLeave}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#3a3a3e] px-2.5 py-1 text-xs text-[#e4e4e7] outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#60a5fa]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          Back to the office
        </button>
      </div>
    </div>
  );
}

/* ---------- sign-in ---------- */

function LockScreen({ now, onUnlock }: { now: number; onUnlock: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const instant = now;
  return (
    <button
      ref={ref}
      type="button"
      onClick={onUnlock}
      onKeyDown={(event) => {
        if (event.key !== "Tab") {
          event.preventDefault();
          onUnlock();
        }
      }}
      className="absolute inset-0 z-[60] flex w-full flex-col items-center pt-[14%] text-white outline-none"
      aria-label="Unlock: click or press any key"
    >
      <span className="text-[clamp(48px,8vw,96px)] font-semibold tracking-tight [text-shadow:0_2px_12px_rgba(0,0,0,0.45)]">{chicago(instant, { hour: "numeric", minute: "2-digit" }).replace(/\s?[AP]M$/, "")}</span>
      <span className="mt-1 text-xl [text-shadow:0_1px_6px_rgba(0,0,0,0.45)]">{chicago(instant, { weekday: "long", month: "long", day: "numeric" })}</span>
      <span className="mt-auto mb-10 text-sm [text-shadow:0_1px_4px_rgba(0,0,0,0.6)]">Click or press any key to sign in</span>
    </button>
  );
}

function SignIn({ welcome, onSignIn }: { welcome: boolean; onSignIn: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="absolute inset-0 z-[60] flex flex-col items-center justify-center text-white">
      <div className="absolute inset-0 scale-110 bg-cover bg-center blur-2xl" style={{ backgroundImage: `url("${WALLPAPER}")` }} aria-hidden />
      <div className="absolute inset-0 bg-black/30" aria-hidden />
      <div className="relative flex flex-col items-center">
        <span className="grid h-28 w-28 place-items-center rounded-full bg-[#f59e0b] text-5xl font-semibold text-white shadow-lg">F</span>
        <p className="mt-4 text-3xl">Founder</p>
        {welcome ? (
          <p className="mt-6 flex items-center gap-3 text-lg" role="status">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden />
            Welcome
          </p>
        ) : (
          <button
            ref={ref}
            type="button"
            onClick={onSignIn}
            className="mt-6 inline-flex h-9 items-center gap-2 rounded-[6px] bg-white/90 px-6 text-sm font-semibold text-[#1a1a1a] outline-none hover:bg-white focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black/40"
          >
            Sign in
            <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
      <p className="absolute bottom-6 text-sm [text-shadow:0_1px_4px_rgba(0,0,0,0.8)]">CYBERDRILL-HQ</p>
    </div>
  );
}

/* ---------- desktop ---------- */

function Glyph({ icon, size = "large" }: { icon: PcIcon; size?: "large" | "small" }) {
  const { icon: Icon, tint } = ICONS[icon];
  return <Icon className={`${size === "large" ? "h-9 w-9" : "h-4 w-4"} shrink-0 ${tint}`} strokeWidth={1.6} fill={icon === "folder" ? "#ffd65c" : "none"} aria-hidden />;
}

function DesktopIcon({ item, selected, onSelect, onOpen }: { item: PcItem; selected: boolean; onSelect: () => void; onOpen: () => void }) {
  return (
    <button
      type="button"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={onSelect}
      onDoubleClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter") onOpen();
      }}
      aria-pressed={selected}
      className={`flex w-[84px] flex-col items-center gap-1 rounded px-1 py-1.5 text-center outline-none focus-visible:ring-2 focus-visible:ring-white ${selected ? "bg-white/25" : "hover:bg-white/15"}`}
    >
      <span className="grid h-11 w-11 place-items-center rounded-lg bg-white/85 shadow-sm">
        <Glyph icon={iconOf(item)} />
      </span>
      <span className="line-clamp-2 text-[11px] leading-tight text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.85)]">{item.name}</span>
    </button>
  );
}

function Window({
  win,
  active,
  children,
  onFocus,
  onUpdate,
  onClose,
}: {
  win: Win;
  active: boolean;
  children: React.ReactNode;
  onFocus: () => void;
  onUpdate: (patch: Partial<Win>) => void;
  onClose: () => void;
}) {
  const drag = (event: ReactPointerEvent<HTMLElement>, mode: "move" | "resize") => {
    if (event.button !== 0 || (mode === "move" && (event.target as HTMLElement).closest("button"))) return;
    event.preventDefault();
    onFocus();
    if (win.max) {
      if (mode === "resize") return;
      onUpdate({ max: false, x: Math.max(0, event.clientX - win.w / 2 - 20), y: 0 });
    }
    const start = { x: event.clientX, y: event.clientY, left: win.max ? Math.max(0, event.clientX - win.w / 2 - 20) : win.x, top: win.max ? 0 : win.y, w: win.w, h: win.h };
    const move = (next: PointerEvent) => {
      const dx = next.clientX - start.x;
      const dy = next.clientY - start.y;
      if (mode === "move") onUpdate({ x: Math.max(-start.w + 120, start.left + dx), y: Math.max(0, start.top + dy) });
      else onUpdate({ w: Math.max(380, start.w + dx), h: Math.max(240, start.h + dy) });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const style = win.max ? { inset: 0, zIndex: win.z } : { left: win.x, top: win.y, width: win.w, height: win.h, zIndex: win.z };
  return (
    <section
      hidden={win.min}
      aria-label={appTitle(win.app)}
      onPointerDown={(event) => {
        event.stopPropagation();
        onFocus();
      }}
      className={`absolute flex flex-col overflow-hidden border border-black/15 bg-[#f3f3f3] shadow-[0_12px_40px_rgba(0,0,0,0.35)] ${win.max ? "" : "rounded-lg"}`}
      style={style}
    >
      <header
        onPointerDown={(event) => drag(event, "move")}
        onDoubleClick={() => onUpdate({ max: !win.max })}
        className={`flex h-8 shrink-0 items-center gap-2 pl-3 text-xs ${active ? "bg-[#f3f3f3] text-[#1a1a1a]" : "bg-[#ebebeb] text-[#6b6b6b]"}`}
      >
        <Glyph icon={appIcon(win.app)} size="small" />
        <span className="min-w-0 flex-1 truncate">{appTitle(win.app)}</span>
        <span className="flex">
          <button type="button" aria-label="Minimize" className={captionButton} onClick={() => onUpdate({ min: true })}>
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" aria-hidden>
              <path d="M1 8.5h8" />
            </svg>
          </button>
          <button type="button" aria-label={win.max ? "Restore" : "Maximize"} className={captionButton} onClick={() => onUpdate({ max: !win.max })}>
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" aria-hidden>
              {win.max ? (
                <>
                  <rect x="2.2" y="1" width="6.2" height="6.2" />
                  <path d="M1.5 3.2V9h5.6" />
                </>
              ) : (
                <rect x="1.2" y="1.2" width="7.6" height="7.6" />
              )}
            </svg>
          </button>
          <button type="button" aria-label="Close" className={`${captionButton} hover:!bg-[#c42b1c] hover:text-white`} onClick={onClose}>
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" aria-hidden>
              <path d="M1.5 1.5l7 7M8.5 1.5l-7 7" />
            </svg>
          </button>
        </span>
      </header>
      <div className="min-h-0 flex-1 select-text">{children}</div>
      {win.max ? null : <div className="absolute right-0 bottom-0 h-3.5 w-3.5 cursor-nwse-resize" onPointerDown={(event) => drag(event, "resize")} aria-hidden />}
    </section>
  );
}

const captionButton = "inline-flex h-8 w-11 items-center justify-center outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0067c0]";

function WindowBody({ app, desktop, props, navigate }: { app: PcApp; desktop: PcItem[]; props: AppProps; navigate: (path: string[]) => void }) {
  switch (app.app) {
    case "explorer":
      return <Explorer path={app.path} desktop={desktop} onNavigate={navigate} onOpen={props.open} />;
    case "document":
      return <DocumentApp app={app} />;
    case "command-center":
      return <CommandCenterApp {...props} />;
    case "launch":
      return <LaunchProgressApp />;
    case "calendar":
      return <CalendarApp {...props} />;
    case "mail":
      return <MailApp {...props} />;
    case "tasks":
      return <TasksApp {...props} />;
    case "performance":
      return <PerformanceApp {...props} />;
    case "usage":
      return <UsageApp {...props} />;
    case "org-chart":
      return <OrgChartApp {...props} />;
    case "profile":
      return <ProfileApp {...props} app={app} />;
    case "recycle":
      return <p className="grid h-full place-items-center bg-white text-sm text-[#5c5c5c]">The Recycle Bin is empty.</p>;
  }
}

/* ---------- file explorer ---------- */

function Explorer({ path, desktop, onNavigate, onOpen }: { path: string[]; desktop: PcItem[]; onNavigate: (path: string[]) => void; onOpen: (app: PcApp) => void }) {
  const [history, setHistory] = useState<{ stack: string[][]; index: number }>({ stack: [path], index: 0 });
  const [selected, setSelected] = useState<string | null>(null);
  const items = folderAt(desktop, path);
  const go = (next: string[]) => {
    setHistory((current) => ({ stack: [...current.stack.slice(0, current.index + 1), next], index: current.index + 1 }));
    setSelected(null);
    onNavigate(next);
  };
  const step = (by: number) => {
    const index = history.index + by;
    if (index < 0 || index >= history.stack.length) return;
    setHistory({ ...history, index });
    setSelected(null);
    onNavigate(history.stack[index]);
  };
  const openItem = (item: PcItem) => (item.kind === "folder" ? go([...path, item.name]) : onOpen(item.open));
  const navButton = "grid h-7 w-7 place-items-center rounded outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-[#0067c0] disabled:opacity-35";
  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-10 shrink-0 items-center gap-1 border-b border-[#e5e5e5] bg-[#f9f9f9] px-2">
        <button type="button" aria-label="Back" className={navButton} disabled={history.index === 0} onClick={() => step(-1)}>
          <ArrowLeft className="h-4 w-4" aria-hidden />
        </button>
        <button type="button" aria-label="Forward" className={navButton} disabled={history.index >= history.stack.length - 1} onClick={() => step(1)}>
          <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
        <button type="button" aria-label="Up" className={navButton} disabled={path.length === 0} onClick={() => go(path.slice(0, -1))}>
          <ArrowUp className="h-4 w-4" aria-hidden />
        </button>
        <nav aria-label="Address" className="ml-1 flex h-7 min-w-0 flex-1 items-center gap-0.5 overflow-hidden rounded border border-[#e1e1e1] bg-white px-2 text-xs">
          {["Desktop", ...path].map((name, index) => (
            <span key={`${index}-${name}`} className="flex shrink-0 items-center gap-0.5">
              {index > 0 ? <ChevronRight className="h-3 w-3 text-[#8a8a8a]" aria-hidden /> : null}
              <button type="button" className="rounded px-1 hover:bg-black/5" onClick={() => go(path.slice(0, index))}>
                {name}
              </button>
            </span>
          ))}
        </nav>
      </div>
      <div className="flex min-h-0 flex-1">
        <nav aria-label="Quick access" className="w-44 shrink-0 overflow-y-auto border-r border-[#e5e5e5] bg-[#fbfbfb] p-1.5 text-xs">
          <button type="button" className={`flex w-full items-center gap-2 rounded px-2 py-1 text-left hover:bg-black/5 ${path.length === 0 ? "bg-[#e5f1fb]" : ""}`} onClick={() => go([])}>
            <Glyph icon="folder" size="small" /> Desktop
          </button>
          {desktop
            .filter((item) => item.kind === "folder")
            .map((item) => (
              <button
                key={item.name}
                type="button"
                className={`flex w-full items-center gap-2 rounded py-1 pr-2 pl-5 text-left hover:bg-black/5 ${path[0] === item.name ? "bg-[#e5f1fb]" : ""}`}
                onClick={() => go([item.name])}
              >
                <Glyph icon="folder" size="small" />
                <span className="truncate">{item.name}</span>
              </button>
            ))}
        </nav>
        <div className="min-w-0 flex-1 overflow-auto" onPointerDown={() => setSelected(null)}>
          {items === null ? (
            <p className="p-4 text-sm text-[#5c5c5c]">This folder no longer exists.</p>
          ) : items.length === 0 ? (
            <p className="p-4 text-sm text-[#5c5c5c]">This folder is empty.</p>
          ) : (
            <table className="w-full border-collapse text-xs">
              <thead className="sticky top-0 bg-white text-left text-[#5c5c5c]">
                <tr>
                  <th className="px-3 py-1.5 font-normal">Name</th>
                  <th className="px-3 py-1.5 font-normal">Date modified</th>
                  <th className="px-3 py-1.5 font-normal">Type</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr
                    key={item.name}
                    tabIndex={0}
                    aria-selected={selected === item.name}
                    onPointerDown={(event) => {
                      event.stopPropagation();
                      setSelected(item.name);
                    }}
                    onDoubleClick={() => openItem(item)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") openItem(item);
                    }}
                    className={`cursor-default outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#0067c0] ${selected === item.name ? "bg-[#cce8ff]" : "hover:bg-[#e5f3ff]"}`}
                  >
                    <td className="px-3 py-1">
                      <span className="flex items-center gap-2">
                        <Glyph icon={iconOf(item)} size="small" />
                        <span className="truncate">{item.name}</span>
                      </span>
                    </td>
                    <td className="px-3 py-1 whitespace-nowrap text-[#5c5c5c]">{item.kind === "file" ? (item.modified ?? "") : ""}</td>
                    <td className="px-3 py-1 whitespace-nowrap text-[#5c5c5c]">{item.kind === "folder" ? "File folder" : item.type}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      <p className="shrink-0 border-t border-[#e5e5e5] bg-[#f9f9f9] px-3 py-1 text-[11px] text-[#5c5c5c]">{items ? `${items.length} item${items.length === 1 ? "" : "s"}` : ""}</p>
    </div>
  );
}

/* ---------- taskbar and Start ---------- */

const PINNED: PcApp[] = [{ app: "explorer", path: [] }, { app: "command-center" }, { app: "launch" }, { app: "mail" }, { app: "calendar" }, { app: "tasks" }];

function Taskbar({
  windows,
  active,
  now,
  startOpen,
  onStart,
  onWindow,
  onOpen,
}: {
  windows: Win[];
  active: number | undefined;
  now: number;
  startOpen: boolean;
  onStart: () => void;
  onWindow: (win: Win) => void;
  onOpen: (app: PcApp) => void;
}) {
  const instant = now;
  const unpinned = windows.filter((win) => !PINNED.some((app) => app.app === win.app.app));
  const button = "relative grid h-10 w-10 place-items-center rounded outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-[#0067c0]";
  return (
    <div data-pc-taskbar className="absolute inset-x-0 bottom-0 z-[50] flex h-12 items-center border-t border-black/10 bg-[rgba(243,243,243,0.92)] backdrop-blur-xl">
      <div className="mx-auto flex items-center gap-0.5">
        <button type="button" aria-label="Start" aria-expanded={startOpen} className={button} onClick={onStart}>
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
            <rect x="1" y="1" width="6.5" height="6.5" rx="1.4" fill="#0067c0" />
            <rect x="10.5" y="1" width="6.5" height="6.5" rx="1.4" fill="#4da3e8" />
            <rect x="1" y="10.5" width="6.5" height="6.5" rx="1.4" fill="#4da3e8" />
            <rect x="10.5" y="10.5" width="6.5" height="6.5" rx="1.4" fill="#0067c0" />
          </svg>
        </button>
        {PINNED.map((app) => {
          const mine = windows.filter((win) => win.app.app === app.app);
          const focused = mine.some((win) => win.id === active);
          return (
            <button
              key={app.app}
              type="button"
              aria-label={appTitle(app) === "Desktop" ? "File Explorer" : appTitle(app)}
              title={appTitle(app) === "Desktop" ? "File Explorer" : appTitle(app)}
              className={button}
              onClick={() => (mine.length ? onWindow(mine.find((win) => win.id === active) ?? mine[0]) : onOpen(app))}
            >
              <Glyph icon={appIcon(app)} size="small" />
              {mine.length ? <span className={`absolute bottom-0.5 h-0.5 rounded-full ${focused ? "w-4 bg-[#0067c0]" : "w-1.5 bg-[#8a8a8a]"}`} /> : null}
            </button>
          );
        })}
        {unpinned.map((win) => (
          <button key={win.id} type="button" aria-label={appTitle(win.app)} title={appTitle(win.app)} className={button} onClick={() => onWindow(win)}>
            <Glyph icon={appIcon(win.app)} size="small" />
            <span className={`absolute bottom-0.5 h-0.5 rounded-full ${win.id === active ? "w-4 bg-[#0067c0]" : "w-1.5 bg-[#8a8a8a]"}`} />
          </button>
        ))}
      </div>
      <div className="absolute right-2 text-right text-[11px] leading-tight text-[#1a1a1a]">
        <div>{chicago(instant, { hour: "numeric", minute: "2-digit" })}</div>
        <div>{chicago(instant, { month: "numeric", day: "numeric", year: "numeric" })}</div>
      </div>
    </div>
  );
}

function StartMenu({ desktop, onOpen, onSignOut, onLeave, onClose }: { desktop: PcItem[]; onOpen: (app: PcApp) => void; onSignOut: () => void; onLeave: () => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [power, setPower] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      const target = event.target as HTMLElement;
      if (!ref.current?.contains(target) && !target.closest("[data-pc-taskbar]")) onClose();
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [onClose]);
  // Everything on the PC, flattened, for search.
  const everything = useMemo(() => {
    const found: { item: PcItem; path: string[] }[] = [];
    const walk = (items: PcItem[], path: string[]) => {
      for (const item of items) {
        found.push({ item, path });
        if (item.kind === "folder") walk(item.children, [...path, item.name]);
      }
    };
    walk(desktop, []);
    return found;
  }, [desktop]);
  const text = query.trim().toLowerCase();
  const hits = text ? everything.filter(({ item }) => item.name.toLowerCase().includes(text)).slice(0, 10) : [];
  const pinned = desktop.filter((item) => item.kind === "file");
  const openItem = (item: PcItem, path: string[]) => onOpen(item.kind === "folder" ? { app: "explorer", path: [...path, item.name] } : item.open);
  return (
    <div
      ref={ref}
      className="absolute bottom-14 left-1/2 z-[55] flex max-h-[85%] w-[min(600px,calc(100%-1.5rem))] -translate-x-1/2 flex-col overflow-hidden rounded-lg border border-black/10 bg-[rgba(252,252,252,0.97)] shadow-[0_16px_48px_rgba(0,0,0,0.25)] backdrop-blur-xl"
    >
      <div className="min-h-0 flex-1 overflow-auto p-5">
        <label className="flex h-9 items-center gap-2 rounded-full bg-white px-3 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.1)] focus-within:ring-2 focus-within:ring-[#0067c0]">
          <Search className="h-4 w-4 text-[#5d5d5d]" aria-hidden />
          <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search apps, people and files" aria-label="Search apps, people and files" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
        </label>
        {text ? (
          <div className="mt-4">
            {hits.length === 0 ? <p className="px-2 text-sm text-[#5c5c5c]">No results</p> : null}
            {hits.map(({ item, path }) => (
              <button key={[...path, item.name].join("/")} type="button" className="flex w-full items-center gap-3 rounded px-2 py-1.5 text-left text-sm hover:bg-black/5" onClick={() => openItem(item, path)}>
                <Glyph icon={iconOf(item)} size="small" />
                <span className="min-w-0">
                  <span className="block truncate">{item.name}</span>
                  <span className="block truncate text-xs text-[#5c5c5c]">{["Desktop", ...path].join(" › ")}</span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <>
            <h2 className="mt-5 text-sm font-semibold">Pinned</h2>
            <div className="mt-2 grid grid-cols-4 gap-1 min-[560px]:grid-cols-5">
              {pinned.map((item) => (
                <button key={item.name} type="button" className="flex flex-col items-center gap-1.5 rounded-md px-1 py-2 text-center hover:bg-black/5" onClick={() => openItem(item, [])}>
                  <Glyph icon={iconOf(item)} />
                  <span className="line-clamp-2 text-xs leading-tight">{item.name}</span>
                </button>
              ))}
              <button type="button" className="flex flex-col items-center gap-1.5 rounded-md px-1 py-2 text-center hover:bg-black/5" onClick={() => onOpen({ app: "explorer", path: [] })}>
                <Glyph icon="folder" />
                <span className="text-xs leading-tight">File Explorer</span>
              </button>
            </div>
          </>
        )}
      </div>
      <div className="flex h-14 shrink-0 items-center gap-2 border-t border-black/10 bg-[#f6f6f6] px-5">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-[#f59e0b] text-sm font-semibold text-white">F</span>
        <span className="text-sm">Founder</span>
        <div className="relative ml-auto">
          <button type="button" aria-label="Power" aria-expanded={power} className="grid h-9 w-9 place-items-center rounded outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-[#0067c0]" onClick={() => setPower((value) => !value)}>
            <Power className="h-4 w-4" aria-hidden />
          </button>
          {power ? (
            <div role="menu" className="absolute right-0 bottom-11 min-w-48 rounded-md border border-black/10 bg-white p-1 text-sm shadow-lg">
              <button type="button" role="menuitem" className="block w-full rounded px-3 py-1.5 text-left hover:bg-black/5" onClick={onSignOut}>
                Sign out
              </button>
              <button type="button" role="menuitem" className="block w-full rounded px-3 py-1.5 text-left hover:bg-black/5" onClick={onLeave}>
                Back to the office
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
