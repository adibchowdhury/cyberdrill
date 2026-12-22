"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Link from "next/link";
import { Check, Circle, Download, RotateCcw } from "lucide-react";
import { Mascot } from "@/components/brand/mascot";
import { IsoScene } from "@/components/scenes/iso-scene";
import { lessonHref } from "@/lib/path/data";
import { project as projectXY } from "@/lib/scenes/iso";
import { allTasksDone, applyAction, effectsOf, notes } from "@/lib/sims/cyber/office/engine";
import { createBrowserStore } from "@/lib/sims/cyber/office/persistence";
import { buildReport } from "@/lib/sims/cyber/office/report";
import { INSPECT, ITEMS, OFFICE_SCENE, COMPANY, controlInfo, itemInfo } from "@/lib/sims/cyber/office/scenario";
import type { OfficeAction, OfficeProject, OfficeState } from "@/lib/sims/cyber/office/types";
import { whenProgressReady } from "@/lib/progress/account";

const store = createBrowserStore();
const IDLE_MS = 45_000;

const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";

const TAGS = ITEMS.filter((item) => item.kind === "tag");
const CONTROL_ITEMS = ITEMS.filter((item) => item.kind === "control");

/** The camera's view: a cone on the lobby floor, drawn only when the camera is in place. */
function cameraCone() {
  const from = projectXY(0.2, 3.4, 0.2);
  const a = projectXY(5.5, 4.2, 0);
  const b = projectXY(4.2, 7.8, 0);
  return <polygon points={`${from.sx},${from.sy} ${a.sx},${a.sy} ${b.sx},${b.sy}`} fill="rgb(37 99 235 / 22%)" stroke="rgb(37 99 235 / 60%)" strokeDasharray="5 4" pointerEvents="none" />;
}

export function OfficeWorkbench({ definition, title, eyebrow, backHref }: { definition: OfficeProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<OfficeState>(() => definition.initial());
  const [loaded, setLoaded] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [armed, setArmed] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [hintOpen, setHintOpen] = useState(false);
  const [ghost, setGhost] = useState<{ id: string; x: number; y: number } | null>(null);
  const stateRef = useRef(state);
  const drag = useRef<{ id: string; sx: number; sy: number; moved: boolean } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void whenProgressReady().then(() => {
      if (cancelled) return;
      const saved = store.load(definition.slug);
      if (saved) {
        stateRef.current = saved;
        setState(saved);
      }
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [definition]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  const dispatch = useCallback(
    (action: OfficeAction) => {
      const next = applyAction(definition, stateRef.current, action);
      stateRef.current = next;
      setState(next);
      setHintOpen(false);
      if (action.type === "reset") {
        store.clear(definition.slug);
        setSelected(null);
        setArmed(null);
        setMessage("");
      } else store.save(definition.slug, next);
    },
    [definition],
  );

  // The lynx offers a hint when the learner has been on the same task for a while.
  const results = definition.tasks.map((task) => task.check(state));
  const firstOpen = results.findIndex((done) => !done);
  const everythingDone = firstOpen === -1;
  useEffect(() => {
    if (!loaded || everythingDone) return;
    const timer = window.setTimeout(() => setHintOpen(true), IDLE_MS);
    return () => window.clearTimeout(timer);
  }, [state, loaded, everythingDone]);

  const place = useCallback(
    (itemId: string, slotId: string) => {
      const item = itemInfo(itemId);
      const slot = OFFICE_SCENE.slots.find((entry) => entry.id === slotId);
      if (!item || !slot) return;
      const before = stateRef.current.placements;
      if (!slot.accepts.includes(item.kind)) {
        setMessage(item.kind === "tag" ? "A property tag goes on an asset, not on a safeguard spot." : "Safeguards go on the spots marked with a dashed outline on the object they act on, not on the tag spots.");
        return;
      }
      const occupied = Object.entries(before).filter(([id, at]) => at === slotId && id !== itemId).length;
      if (occupied >= (slot.capacity ?? 1)) {
        setMessage(`${slot.label} is already taken. Pick up what is there first (click it), then drop yours.`);
        return;
      }
      dispatch({ type: "place", item: itemId, slot: slotId });
      setArmed(null);
      const control = controlInfo(itemId);
      setMessage(control ? `Placed: ${item.label} at ${slot.label.toLowerCase()}.` : `Tagged ${slot.label.replace(": property tag", "").toLowerCase()} as ${item.label.toLowerCase()}.`);
    },
    [dispatch],
  );

  // Pointer dragging from the tray. Dropping is found through the slot's data attribute.
  const onTrayPointerDown = (event: React.PointerEvent, id: string) => {
    if (event.button !== 0) return;
    drag.current = { id, sx: event.clientX, sy: event.clientY, moved: false };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  };
  const onTrayPointerMove = (event: React.PointerEvent) => {
    const current = drag.current;
    if (!current) return;
    if (!current.moved && Math.hypot(event.clientX - current.sx, event.clientY - current.sy) < 6) return;
    current.moved = true;
    setGhost({ id: current.id, x: event.clientX, y: event.clientY });
  };
  const onTrayPointerUp = (event: React.PointerEvent) => {
    const current = drag.current;
    drag.current = null;
    setGhost(null);
    if (!current) return;
    if (!current.moved) return; // a plain click is handled by onClick
    const target = document.elementsFromPoint(event.clientX, event.clientY).map((el) => el.closest("[data-slot-id]")).find(Boolean) as HTMLElement | null;
    if (target?.dataset.slotId) place(current.id, target.dataset.slotId);
  };

  const onSlot = (slotId: string) => {
    const occupants = Object.entries(state.placements).filter(([, at]) => at === slotId).map(([id]) => id);
    if (armed) return place(armed, slotId);
    if (occupants.length) {
      const id = occupants[occupants.length - 1];
      dispatch({ type: "unplace", item: id });
      setArmed(id);
      setMessage(`Picked up ${itemInfo(id)?.label.toLowerCase()}. Choose a spot to put it down.`);
    } else setMessage("Choose an item from the tray first, then this spot.");
  };

  const onBox = (id: string) => {
    setSelected(id);
    dispatch({ type: "inspect", id });
  };

  const heldItem = armed ?? ghost?.id ?? null;
  const validSlots = useMemo(() => {
    const item = heldItem ? itemInfo(heldItem) : null;
    return item ? OFFICE_SCENE.slots.filter((slot) => slot.accepts.includes(item.kind)).map((slot) => slot.id) : [];
  }, [heldItem]);

  const marks = useMemo(() => {
    const out: Record<string, { color: string; text: string }> = {};
    for (const [id, kind] of Object.entries(state.logged)) out[id] = kind === "threat" ? { color: "#b91c1c", text: "THREAT" } : { color: "#c2410c", text: "WEAKNESS" };
    return out;
  }, [state.logged]);

  const underlay = state.placements.camera === "c-lobby" ? cameraCone() : null;
  const gentle = notes(state);
  const effects = effectsOf(state);
  const ready = allTasksDone(definition, state);
  const inspector = selected ? INSPECT[selected] : null;

  const downloadReport = () => {
    const at = new Date().toISOString();
    const scene = (placements: OfficeState["placements"], cone: boolean) =>
      renderToStaticMarkup(<IsoScene spec={OFFICE_SCENE} items={ITEMS} placements={placements} interactive={false} marks={marks} underlay={cone ? cameraCone() : null} label="Office scene" />);
    const stateAtDownload = applyAction(definition, stateRef.current, { type: "report.download", at });
    const html = buildReport(definition, stateAtDownload, { beforeSvg: scene({}, false), afterSvg: scene(stateAtDownload.placements, stateAtDownload.placements.camera === "c-lobby") }, at);
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${definition.ticket.id}-security-report.html`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    dispatch({ type: "report.download", at });
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-background text-foreground">
      <style>{`.iso-hit{cursor:pointer;outline:none}.iso-hit:hover{filter:brightness(1.08)}.iso-hit:focus-visible{filter:drop-shadow(0 0 4px #2563eb) drop-shadow(0 0 2px #2563eb)}@keyframes iso-ping{0%,100%{opacity:1}50%{opacity:.35}}.iso-ping{animation:iso-ping 1.8s ease-in-out infinite}@media (prefers-reduced-motion:reduce){.iso-ping{animation:none}}`}</style>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line bg-surface px-4 py-2">
        <Link href={backHref} className="text-sm text-accent underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent">
          Back to learning path
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-xs uppercase tracking-wide text-muted">{eyebrow}</p>
          <h1 className="truncate text-base font-semibold">{title}</h1>
        </div>
        <p className="text-xs text-muted">HackLynx simulation · not affiliated with any security vendor</p>
        <button type="button" className={`${button} inline-flex items-center gap-1`} onClick={() => dispatch({ type: "reset" })}>
          <RotateCcw size={14} aria-hidden="true" /> Start over
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto min-[1000px]:flex-row min-[1000px]:overflow-hidden">
        <main className="flex min-w-0 flex-1 flex-col gap-3 overflow-y-auto bg-raised p-3 min-[1000px]:flex-row">
          <section aria-label={`${COMPANY} office`} className="flex min-w-0 flex-1 flex-col">
            <div className="rounded-lg border border-line bg-[#e7ecf3] p-2 shadow-inner">
              <IsoScene spec={OFFICE_SCENE} items={ITEMS} placements={state.placements} selectedBox={selected} inspected={state.inspected} marks={marks} validSlots={validSlots} armedItem={armed} underlay={underlay} onBox={onBox} onSlot={onSlot} label={`${COMPANY} office, isometric view`} />
            </div>
            <p className="mt-2 min-h-5 text-sm text-muted" role="status" aria-live="polite">
              {loaded ? message || "Click an object to read about it. Drag items from the tray onto the scene, or pick one and press Enter on a spot." : "Loading your saved work…"}
            </p>
          </section>
          <div className="flex w-full shrink-0 flex-col gap-3 min-[1000px]:w-72">
            <section aria-label="Inspector" className="rounded-lg border border-line bg-surface p-3">
              {inspector ? (
                <>
                  <h2 className="text-sm font-semibold">{inspector.title}</h2>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-sm">
                    {inspector.lines.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                  <fieldset className="mt-3">
                    <legend className="text-xs font-semibold uppercase tracking-wide text-muted">Log in your findings</legend>
                    <div className="mt-1 flex flex-wrap gap-2">
                      {(["vulnerability", "threat"] as const).map((kind) => (
                        <button key={kind} type="button" aria-pressed={state.logged[inspector.id] === kind} onClick={() => dispatch(state.logged[inspector.id] === kind ? { type: "unlog", id: inspector.id } : { type: "log", id: inspector.id, kind })} className={`${button} ${state.logged[inspector.id] === kind ? "!border-accent !bg-accent/15" : ""}`}>
                          {kind === "vulnerability" ? "A weakness" : "A threat"}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                </>
              ) : (
                <>
                  <h2 className="text-sm font-semibold">Inspector</h2>
                  <p className="mt-1 text-sm text-muted">Click an object in the office. Objects with a blue dot have not been read yet.</p>
                </>
              )}
            </section>
            <section aria-label="Tray" className="rounded-lg border border-line bg-surface p-3">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Property tags</h2>
              <TrayRow items={TAGS} state={state} armed={armed} setArmed={setArmed} onDown={onTrayPointerDown} onMove={onTrayPointerMove} onUp={onTrayPointerUp} />
              <h2 className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted">Safeguards</h2>
              <TrayRow items={CONTROL_ITEMS} state={state} armed={armed} setArmed={setArmed} onDown={onTrayPointerDown} onMove={onTrayPointerMove} onUp={onTrayPointerUp} />
            </section>
            {effects.length > 0 || gentle.length > 0 ? (
              <section aria-label="What changed" className="rounded-lg border border-line bg-surface p-3" role="status">
                {gentle.map((note) => (
                  <p key={note.id} className="mb-1 text-sm text-warning">
                    {note.text}
                  </p>
                ))}
                {effects.map((effect) => (
                  <p key={effect.id} className="mb-1 text-xs text-muted">
                    {effect.text}
                  </p>
                ))}
              </section>
            ) : null}
          </div>
        </main>
        <aside aria-label="Ticket" className="shrink-0 overflow-y-auto border-t border-line bg-surface p-4 min-[1000px]:w-80 min-[1000px]:border-l min-[1000px]:border-t-0">
          <p className="text-xs text-muted">
            {definition.ticket.id} · {definition.ticket.priority} priority
          </p>
          <h2 className="mt-1 text-sm font-semibold">{definition.ticket.title}</h2>
          <p className="mt-1 text-xs text-muted">From {definition.ticket.from}</p>
          <p className="mt-2 text-sm">{definition.ticket.request}</p>
          <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted">Tasks</h3>
          <ul className="mt-1 space-y-2">
            {definition.tasks.map((task, index) => (
              <li key={task.id} className="flex items-start gap-2 text-sm">
                {results[index] ? <Check size={16} className="mt-0.5 shrink-0 text-success" aria-hidden="true" /> : <Circle size={16} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />}
                <span>
                  <span className="sr-only">{results[index] ? "Done: " : "Not done: "}</span>
                  {task.title}
                  <a className="block text-xs text-accent underline-offset-2 hover:underline" href={lessonHref(definition.path, definition.slug, task.lessonSlug)} target="_blank" rel="noreferrer">
                    Lesson {task.lesson}
                  </a>
                </span>
              </li>
            ))}
          </ul>
          <button type="button" className={`${primary} mt-3 inline-flex items-center gap-1`} disabled={!ready} onClick={downloadReport}>
            <Download size={14} aria-hidden="true" /> {state.reportDownloaded ? "Download the report again" : "Download the report"}
          </button>
          <p className="mt-2 text-xs text-muted" role="status">
            {everythingDone ? "Every task passed. Well done." : `${results.filter(Boolean).length} of ${results.length} tasks done. Progress is saved in this browser.`}
          </p>
          <div className="mt-4 flex items-start gap-2" aria-live="polite">
            <Mascot mood={everythingDone ? "celebrate" : hintOpen ? "puzzled" : "idle"} size={56} />
            {everythingDone ? (
              <p className="rounded-lg border border-line bg-background p-2 text-sm">You walked the office, found what was wrong and layered the fix. Dana has her report.</p>
            ) : hintOpen && firstOpen >= 0 ? (
              <p className="rounded-lg border border-line bg-background p-2 text-sm">
                <span className="font-semibold">Stuck? </span>
                {definition.tasks[firstOpen].hint}
              </p>
            ) : (
              <p className="p-2 text-xs text-muted">Take your time. I will nudge you if you stall.</p>
            )}
          </div>
        </aside>
      </div>
      {ghost ? (
        <div aria-hidden="true" className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 rounded px-2 py-1 text-xs font-bold text-white shadow-lg" style={{ left: ghost.x, top: ghost.y, background: itemInfo(ghost.id)?.color }}>
          {itemInfo(ghost.id)?.label}
        </div>
      ) : null}
    </div>
  );
}

function TrayRow({
  items,
  state,
  armed,
  setArmed,
  onDown,
  onMove,
  onUp,
}: {
  items: typeof ITEMS;
  state: OfficeState;
  armed: string | null;
  setArmed: (id: string | null) => void;
  onDown: (event: React.PointerEvent, id: string) => void;
  onMove: (event: React.PointerEvent) => void;
  onUp: (event: React.PointerEvent) => void;
}) {
  return (
    <ul className="mt-1 flex flex-wrap gap-1.5">
      {items.map((item) => {
        const placed = state.placements[item.id];
        return (
          <li key={item.id}>
            <button
              type="button"
              aria-pressed={armed === item.id}
              aria-label={`${item.label}${placed ? ", placed" : ""}. Press to pick up, then choose a spot.`}
              onPointerDown={(event) => onDown(event, item.id)}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onClick={() => setArmed(armed === item.id ? null : item.id)}
              style={{ touchAction: "none", borderColor: armed === item.id ? "#2563eb" : undefined }}
              className={`flex cursor-grab items-center gap-1.5 rounded border border-line bg-background px-2 py-1 text-xs outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent ${placed ? "opacity-60" : ""}`}
            >
              <span className="inline-flex h-5 min-w-6 items-center justify-center rounded px-1 text-[10px] font-bold text-white" style={{ background: item.color }}>
                {item.glyph}
              </span>
              {item.label}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
