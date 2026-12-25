"use client";

import dynamic from "next/dynamic";
import { ChevronDown, CloudRain, Moon, RefreshCw, SlidersHorizontal, Sun, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HqPanel } from "@/components/hq/hq-panel";
import type { HoverInfo, Selection } from "@/components/hq/office-scene";
import { AGENTS, type AgentId } from "@/lib/hq/agents";
import { ownerTodos } from "@/lib/hq/todos";
import { useResolvedTodos } from "@/lib/hq/resolved";
import { CLEAR_WEATHER, loadWeather, type Weather } from "@/components/hq/ambient";
import { DEFAULT_SOUNDS, loadSoundChoices, saveSoundChoices, useHqSound, type SoundChoices } from "@/components/hq/hq-sound";
import { SoundPanel } from "@/components/hq/sound-panel";
import { AgentSwitch, readSwitch } from "@/components/hq/agent-switch";
import { DESK_FLIGHT_MS } from "@/lib/hq/life";
import { agentStatus, isLive, formatClock, formatMinutes, formatTime, loadHqData, minuteOfDay, sunPosition, type AgentStatus, type HqData } from "@/lib/hq/data";

const CeoPc = dynamic(() => import("@/components/hq/pc/ceo-pc").then((mod) => mod.CeoPc), { ssr: false });

const HqCanvas = dynamic(() => import("@/components/hq/hq-canvas").then((mod) => mod.HqCanvas), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-muted">Opening the office…</div>,
});

/** Each refresh makes four GitHub API calls; unauthenticated callers get 60 an hour. */
const REFRESH_MS = 6 * 60 * 1000;
/** Shown until the clock starts on the client: a fixed midday, so the first frame is daylight. */
const NOON_TODAY = Date.UTC(2026, 5, 21, 18);

export function HqShell() {
  const [data, setData] = useState<HqData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [now, setNow] = useState(0);
  /** A time of day picked on the slider to preview the light, in minutes since midnight; null follows the clock. */
  const [preview, setPreview] = useState<number | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [hovered, setHovered] = useState<HoverInfo | null>(null);
  const tooltip = useRef<HTMLDivElement>(null);
  const [weather, setWeather] = useState<Weather>(CLEAR_WEATHER);
  const [sound, setSound] = useState(false);
  // Which sounds are on and how loud, as the owner last left them (only read in the browser; the panel starts closed).
  const [soundChoices, setSoundChoices] = useState<{ choices: SoundChoices; volume: number }>(() =>
    typeof window === "undefined" ? { choices: DEFAULT_SOUNDS, volume: 1 } : loadSoundChoices(),
  );
  const [soundsOpen, setSoundsOpen] = useState(false);
  // Clicking the owner's office sits them at their desk: the camera flies to the monitor, then the PC opens on it.
  const seated = selection?.kind === "owner";
  const [landedFor, setLandedFor] = useState<Selection | null>(null);
  const atDesk = seated && landedFor === selection;
  useEffect(() => {
    if (!seated) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => setLandedFor(selection), reduced ? 0 : DESK_FLIGHT_MS);
    return () => window.clearTimeout(timer);
  }, [seated, selection]);
  const [cardOpen, setCardOpen] = useState(false);
  // Whether the agents' schedules are on, as the switch on the agent-reports branch says (null until read).
  const [agentsOn, setAgentsOn] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    void readSwitch().then((value) => {
      if (live) setAgentsOn(value);
    });
    return () => {
      live = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setData(await loadHqData());
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not reach GitHub.");
    } finally {
      setLoading(false);
      setNow(Date.now());
    }
  }, []);

  useEffect(() => {
    // Initial load and periodic refresh from GitHub; state is set after the fetch resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
    const dataTimer = window.setInterval(refresh, REFRESH_MS);
    const clockTimer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => {
      window.clearInterval(dataTimer);
      window.clearInterval(clockTimer);
    };
  }, [refresh]);

  // Arlington's weather, every 15 minutes; the office stays clear if it cannot be reached.
  useEffect(() => {
    let cancelled = false;
    const update = () =>
      loadWeather()
        .then((next) => {
          if (!cancelled) setWeather(next);
        })
        .catch(() => undefined);
    void update();
    const timer = window.setInterval(update, 15 * 60 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const statuses = useMemo(() => {
    const runs = data?.runs ?? [];
    return Object.fromEntries(AGENTS.map((agent) => [agent.id, agentStatus(agent.id, runs, now, data?.live[agent.id])])) as Record<AgentId, AgentStatus>;
  }, [data, now]);

  // The light follows the slider when it has been moved: today's date at the picked time.
  const clock = now || NOON_TODAY;
  const liveMinute = minuteOfDay(clock);
  const sceneNow = preview === null ? clock : clock + (preview - liveMinute) * 60_000;
  const shownMinute = preview ?? liveMinute;

  const backlog = useMemo(() => data?.backlog ?? {}, [data]);
  const { resolved } = useResolvedTodos();
  const todoCount = useMemo(() => ownerTodos(data, statuses, resolved).length, [data, statuses, resolved]);
  // What each working agent says it is doing: the newest step of its live status.
  const bubbles = useMemo(() => {
    const result: Partial<Record<AgentId, string>> = {};
    for (const agent of AGENTS) {
      const live = data?.live[agent.id];
      if (isLive(live, now)) result[agent.id] = live.steps.at(-1)?.text ?? live.task;
    }
    return result;
  }, [data, now]);
  const working = AGENTS.filter((agent) => statuses[agent.id].state === "working").length;
  // Every active agent, the one working or due soonest first.
  const lineup = AGENTS.filter((agent) => Number.isFinite(statuses[agent.id].nextRun)).sort((a, b) => {
    const rank = (id: AgentId) => (statuses[id].state === "working" ? 0 : statuses[id].nextRun);
    return rank(a.id) - rank(b.id);
  });
  const raining = weather.kind === "rain" || weather.kind === "storm" ? weather.intensity : 0;
  // Night by the sun (or by the time slider), for crickets instead of phones.
  const night = sceneNow ? sunPosition(sceneNow).altitude < -0.05 : false;
  // At night someone off shift is always tapping away on a laptop in the lounge, on top of whoever is working.
  const previewSound = useHqSound({
    enabled: sound,
    typing: working + (night ? 1 : 0),
    night,
    sleeping: night ? AGENTS.length - working : 0,
    raining,
    printing: statuses.manager.state === "working",
    ready: 0,
    choices: soundChoices.choices,
    volume: soundChoices.volume,
  });
  const updateSounds = (next: { choices: SoundChoices; volume: number }) => {
    setSoundChoices(next);
    saveSoundChoices(next.choices, next.volume);
  };

  return (
    <div className="fixed inset-x-0 top-(--bar-height) bottom-0 flex flex-col bg-background">
      <div
        className="relative min-h-0 flex-1 overflow-hidden"
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const x = event.clientX - box.left;
          const y = event.clientY - box.top;
          // Keep the card on screen: flip it to the left of the pointer near the right edge.
          const left = x > box.width - 300 ? x - 14 - (tooltip.current?.offsetWidth ?? 0) : x + 14;
          if (tooltip.current) tooltip.current.style.transform = `translate(${left}px, ${y + 14}px)`;
        }}
      >
        <HqCanvas
          statuses={statuses}
          prs={data?.prs ?? []}
          backlog={backlog}
          todoCount={todoCount}
          liveNow={now || NOON_TODAY}
          weather={weather}
          bubbles={bubbles}
          merged={data?.merged ?? []}
          selection={selection}
          onSelect={setSelection}
          onHover={setHovered}
          now={sceneNow}
          seated={seated}
        />
        {atDesk ? (
          <div className="absolute inset-0 z-30 motion-safe:animate-[hq-pc-on_400ms_ease-out]">
            <style>{`@keyframes hq-pc-on{from{opacity:0}to{opacity:1}}`}</style>
            <CeoPc data={data} statuses={statuses} now={now} onRefresh={() => void refresh()} onLeave={() => setSelection(null)} />
          </div>
        ) : null}
        {seated ? null : <TimeSlider minute={shownMinute} live={preview === null} onChange={setPreview} />}
        <div
          hidden={seated}
          className={`absolute top-3 z-20 w-72 rounded-xl border border-line bg-background/95 text-xs shadow-lg backdrop-blur transition-[right] ${
            // Beside the detail panel on wide screens; out of the way on narrow ones.
            selection ? "right-[calc(420px+1.5rem)] hidden min-[1100px]:block" : "right-3"
          }`}
        >
          <button
            type="button"
            onClick={() => setCardOpen((open) => !open)}
            aria-expanded={cardOpen}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span className="font-semibold text-sm">Agent HQ</span>
            <span className="truncate text-muted">
              {now ? formatClock(now) : "Connecting…"}
              {todoCount ? ` · ${todoCount} to do` : ""}
              {agentsOn === false ? " · agents off" : ""}
            </span>
            <ChevronDown className={`ml-auto h-4 w-4 shrink-0 text-muted transition-transform ${cardOpen ? "rotate-180" : ""}`} aria-hidden />
          </button>
          {cardOpen ? (
            <div className="space-y-3 border-t border-line px-3 py-3">
              <p className="flex flex-wrap items-center gap-1 text-muted">
                {now ? `Arlington, TX · ${formatClock(now)}` : "Connecting to GitHub…"}
                {weather.temperature !== null ? (
                  <span className="inline-flex items-center gap-1">
                    · {weather.kind === "rain" || weather.kind === "storm" ? <CloudRain className="h-3 w-3" aria-hidden /> : null}
                    {Math.round(weather.temperature)}°F {weather.kind === "clear" ? "" : weather.kind}
                  </span>
                ) : null}
              </p>
              <AgentSwitch onChange={setAgentsOn} />
              <p>
                {working ? `${working} agent${working === 1 ? "" : "s"} working now` : "Nobody is working right now"}
              </p>
              {now ? (
                <div>
                  <p className="mb-1 text-xs text-muted">Next runs (Chicago time)</p>
                  <ul className="grid grid-cols-2 gap-x-3 gap-y-0.5">
                    {lineup.map((agent) => {
                      const status = statuses[agent.id];
                      const busy = status.state === "working";
                      return (
                        <li key={agent.id}>
                          <button
                            type="button"
                            onClick={() => setSelection({ kind: "agent", id: agent.id })}
                            title={`${agent.first}, ${agent.name}`}
                            className="flex w-full items-center gap-1.5 rounded px-1 py-0.5 text-left outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent"
                          >
                            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: agent.color }} aria-hidden />
                            <span className="min-w-0 flex-1 truncate">{agent.first}</span>
                            <span className={`shrink-0 tabular-nums ${busy ? "font-medium text-accent" : "text-muted"}`}>{busy ? "Working" : formatTime(status.nextRun)}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelection({ kind: "owner" })}
                  className="rounded-md bg-accent px-2.5 py-1 font-medium text-white outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
                >
                  Command center{todoCount ? ` · ${todoCount} to do` : ""}
                </button>
                <button
                  type="button"
                  onClick={() => setSelection({ kind: "report" })}
                  className="rounded-md border border-line px-2.5 py-1 outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent"
                >
                  Daily report
                </button>
                <button
                  type="button"
                  onClick={() => setSound((on) => !on)}
                  aria-label={sound ? "Turn office sound off" : "Turn office sound on"}
                  aria-pressed={sound}
                  className="ml-auto grid h-7 w-7 place-items-center rounded-md border border-line outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {sound ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setSoundsOpen((open) => !open)}
                  aria-label="Choose which sounds play"
                  aria-expanded={soundsOpen}
                  title="Sounds"
                  className={`grid h-7 w-7 place-items-center rounded-md border border-line outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent ${
                    soundsOpen ? "bg-raised" : ""
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void refresh()}
                  disabled={loading}
                  aria-label="Refresh from GitHub"
                  className="grid h-7 w-7 place-items-center rounded-md border border-line outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                </button>
              </div>
              {soundsOpen ? (
                <SoundPanel
                  enabled={sound}
                  choices={soundChoices.choices}
                  volume={soundChoices.volume}
                  onToggle={() => setSound((on) => !on)}
                  onChoose={(id, on) => updateSounds({ ...soundChoices, choices: { ...soundChoices.choices, [id]: on } })}
                  onVolume={(volume) => updateSounds({ ...soundChoices, volume })}
                  onPreview={(id) => {
                    // Playing one turns the sound on, so the owner hears it.
                    setSound(true);
                    previewSound(id);
                  }}
                  onReset={() => updateSounds({ choices: { ...DEFAULT_SOUNDS }, volume: 1 })}
                />
              ) : null}
            </div>
          ) : null}
        </div>

        <div ref={tooltip} className="pointer-events-none absolute top-0 left-0 z-10">
          {hovered ? (
            <div className="max-w-72 rounded-lg border border-line bg-background/95 px-3 py-2 text-xs shadow-lg">
              <p className="flex items-center gap-2 font-semibold">
                {hovered.color ? <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: hovered.color }} /> : null}
                {hovered.title}
              </p>
              {hovered.detail ? <p className="mt-0.5 text-muted">{hovered.detail}</p> : null}
            </div>
          ) : null}
        </div>
        {error || data?.errors.length ? (
          <p className="absolute bottom-3 left-3 max-w-sm rounded-lg border border-warning/40 bg-background/90 px-3 py-2 text-xs text-warning-text">
            Some live data could not be loaded: {error ?? data?.errors.join("; ")}
          </p>
        ) : (
          <p className="pointer-events-none absolute bottom-3 left-3 text-xs text-muted">
            Hover over an office for its agent&apos;s status; click for details. Your office is the gold one on the west side, marked Founder. Drag to move around, scroll to zoom.
          </p>
        )}
        {selection && selection.kind !== "owner" && data ? <HqPanel selection={selection} data={data} statuses={statuses} now={now} onClose={() => setSelection(null)} onSelect={setSelection} onRefresh={() => void refresh()} /> : null}
      </div>
    </div>
  );
}

/** Drag to preview the office at any time of day; Live returns to the real time. */
function TimeSlider({ minute, live, onChange }: { minute: number; live: boolean; onChange: (minute: number | null) => void }) {
  const daytime = minute >= 7 * 60 && minute < 18 * 60;
  return (
    <div className="absolute top-3 left-3 z-10 flex w-72 flex-col gap-1.5 rounded-lg border border-line bg-background/90 px-3 py-2 text-xs shadow-lg backdrop-blur">
      <div className="flex items-center gap-2">
        {daytime ? <Sun className="h-3.5 w-3.5 text-warning-text" /> : <Moon className="h-3.5 w-3.5 text-accent" />}
        <span className="font-medium tabular-nums">{formatMinutes(minute)}</span>
        <span className="text-muted">{live ? "Live" : "Preview"}</span>
        <button
          type="button"
          onClick={() => onChange(null)}
          disabled={live}
          className="ml-auto rounded-md border border-line px-2 py-0.5 outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-40"
        >
          Back to live
        </button>
      </div>
      <input
        type="range"
        min={0}
        max={1439}
        step={5}
        value={minute}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-label="Time of day"
        className="w-full accent-amber-400"
      />
      <div className="flex justify-between text-[10px] text-muted">
        <span>12 AM</span>
        <span>6 AM</span>
        <span>12 PM</span>
        <span>6 PM</span>
        <span>12 AM</span>
      </div>
    </div>
  );
}
