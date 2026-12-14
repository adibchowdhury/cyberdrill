"use client";

import dynamic from "next/dynamic";
import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HqPanel } from "@/components/hq/hq-panel";
import type { HoverInfo, Selection } from "@/components/hq/office-scene";
import { AGENTS, type AgentId } from "@/lib/hq/agents";
import { agentStatus, formatClock, loadHqData, type AgentStatus, type HqData } from "@/lib/hq/data";

const HqCanvas = dynamic(() => import("@/components/hq/hq-canvas").then((mod) => mod.HqCanvas), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-muted">Opening the office…</div>,
});

const REFRESH_MS = 5 * 60 * 1000;
/** Shown until the clock starts on the client: a fixed midday, so the first frame is daylight. */
const NOON_TODAY = Date.UTC(2026, 5, 21, 18);

export function HqShell() {
  const [data, setData] = useState<HqData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [now, setNow] = useState(0);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [hovered, setHovered] = useState<HoverInfo | null>(null);
  const tooltip = useRef<HTMLDivElement>(null);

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

  const statuses = useMemo(() => {
    const runs = data?.runs ?? [];
    return Object.fromEntries(AGENTS.map((agent) => [agent.id, agentStatus(agent.id, agent.hour, runs, now)])) as Record<AgentId, AgentStatus>;
  }, [data, now]);

  const backlog = useMemo(() => Object.values(data?.backlog ?? {}).flat(), [data]);
  const ready = data?.prs.filter((pr) => pr.ready).length ?? 0;

  return (
    <div className="fixed inset-x-0 top-16 bottom-0 flex flex-col bg-background">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line px-4 py-2">
        <div>
          <h1 className="text-base font-semibold">Agent HQ</h1>
          <p className="text-xs text-muted">{now ? `Arlington, TX · ${formatClock(now)}` : "Connecting to GitHub…"}</p>
        </div>
        <div className="ml-auto flex items-center gap-3 text-xs">
          <button type="button" onClick={() => setSelection({ kind: "report" })} className="text-accent hover:underline">
            Daily report
          </button>
          <span className={ready ? "font-medium text-success-text" : "text-muted"}>{ready} ready to merge</span>
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={loading}
            aria-label="Refresh from GitHub"
            className="grid h-8 w-8 place-items-center rounded-lg border border-line outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </header>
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
          selection={selection}
          onSelect={setSelection}
          onHover={setHovered}
          now={now || NOON_TODAY}
        />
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
            Hover over an office for its agent&apos;s status; click for details. Drag to move around, scroll to zoom.
          </p>
        )}
        {selection && data ? <HqPanel selection={selection} data={data} statuses={statuses} onClose={() => setSelection(null)} /> : null}
      </div>
    </div>
  );
}
