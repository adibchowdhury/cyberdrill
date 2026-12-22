"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, Check, Minus, Plus, RotateCcw, X } from "lucide-react";
import { Mascot } from "@/components/brand/mascot";
import type { OfficeStageHandle } from "@/components/scenes/hacklynx-office/stage";
import { lessonHref } from "@/lib/path/data";
import { allTasksDone, applyAction, currentTask, effectsOf, gate, notes } from "@/lib/sims/cyber/office/engine";
import { createBrowserStore } from "@/lib/sims/cyber/office/persistence";
import { INSPECT, ITEMS, OBJECTS, OFFICE_SCENE, COMPANY, ASSET_IDS, controlInfo, itemInfo } from "@/lib/sims/cyber/office/scenario";
import type { OfficeAction, OfficeProject, OfficeState } from "@/lib/sims/cyber/office/types";
import { whenProgressReady } from "@/lib/progress/account";

const OfficeScene3D = dynamic(() => import("./office-scene3d").then((mod) => mod.OfficeScene3D), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center text-sm text-white/70">Building the office…</div>,
});

const store = createBrowserStore();
const IDLE_MS = 45_000;

const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent";

const TAGS = ITEMS.filter((item) => item.kind === "tag");
const CONTROL_ITEMS = ITEMS.filter((item) => item.kind === "control");

/** What the learner should do right now, in a sentence. Points the way without giving answers. */
function nextStep(task: number, state: OfficeState): string {
  if (task === -1) return "Every task is done. Look around the office: the safeguards you chose are in place.";
  if (task === 0) {
    const unread = ASSET_IDS.filter((id) => !state.inspected.includes(id));
    return unread.length ? "Start here: click the numbered pins to read about the three things this company must protect." : "Now drag each property tag below onto the machine it describes.";
  }
  if (task === 1) return "Walk the office. Click the numbered pins, read each one, then log anything wrong as a weakness or a threat.";
  if (task === 2) return "Drag a safeguard below onto the thing it protects in the office.";
  return "Add what is still missing: a different kind of safeguard, and something that tells you when things go wrong.";
}

export function OfficeWorkbench({ definition, title, eyebrow, backHref, next }: { definition: OfficeProject; title: string; eyebrow: string; backHref: string; next?: { href: string; label: string } }) {
  const [state, setState] = useState<OfficeState>(() => definition.initial());
  const [loaded, setLoaded] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [armed, setArmed] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [hintOpen, setHintOpen] = useState(false);
  const [ghost, setGhost] = useState<{ id: string; x: number; y: number } | null>(null);
  const [hoverSlot, setHoverSlot] = useState<string | null>(null);
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const stateRef = useRef(state);
  const stage = useRef<OfficeStageHandle>(null);
  const taskCard = useRef<HTMLDivElement>(null);
  /** The room the task card takes over the office: its width on a wide view; a fixed band at the top on a narrow one, so the view does not jump as the card grows. */
  const [reserve, setReserve] = useState({ left: 0, top: 0 });
  const drag = useRef<{ id: string; sx: number; sy: number; moved: boolean } | null>(null);
  /** A drag ends with a click on the tray button; that click must not pick the item up again. */
  const justDragged = useRef(false);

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

  /** Runs an action, or says why it cannot be done yet. */
  const attempt = useCallback(
    (action: OfficeAction): boolean => {
      const reason = gate(definition, stateRef.current, action);
      if (reason) {
        setMessage(reason);
        return false;
      }
      dispatch(action);
      return true;
    },
    [definition, dispatch],
  );

  // The lynx offers a hint when the learner has been on the same task for a while.
  const results = definition.tasks.map((task) => task.check(state));
  const now = currentTask(definition, state);
  const firstOpen = now;
  const everythingDone = now === -1;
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
        setMessage(item.kind === "tag" ? "A property tag goes on an asset, not on a safeguard spot." : "Safeguards go on the object they act on, not on the tag spots.");
        return;
      }
      if (gate(definition, stateRef.current, { type: "place", item: itemId, slot: slotId })) {
        setMessage(gate(definition, stateRef.current, { type: "place", item: itemId, slot: slotId })!);
        return;
      }
      const occupants = Object.entries(before).filter(([id, at]) => at === slotId && id !== itemId).map(([id]) => id);
      // A one-item spot swaps: what was there goes back to the tray.
      if (occupants.length >= (slot.capacity ?? 1)) dispatch({ type: "unplace", item: occupants[0] });
      dispatch({ type: "place", item: itemId, slot: slotId });
      setArmed(null);
      setHoverSlot(null);
      const control = controlInfo(itemId);
      setMessage(control ? `Placed: ${item.label} at ${slot.label.toLowerCase()}.` : `Tagged ${slot.label.replace(": property tag", "").toLowerCase()} as ${item.label.toLowerCase()}.`);
    },
    [definition, dispatch],
  );

  // Pointer dragging from the tray. The drop is found by casting a ray into the 3D scene.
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
    setHoverSlot(stage.current?.pickSlot(event.clientX, event.clientY) ?? null);
  };
  const onTrayPointerUp = (event: React.PointerEvent) => {
    const current = drag.current;
    drag.current = null;
    setGhost(null);
    setHoverSlot(null);
    if (!current || !current.moved) return; // a plain click is handled by onClick
    justDragged.current = true;
    window.setTimeout(() => (justDragged.current = false), 300);
    const slotId = stage.current?.pickSlot(event.clientX, event.clientY);
    if (slotId) place(current.id, slotId);
    else setMessage("Drop it on a machine or spot in the office: it lights up when you are over one.");
  };

  const arm = (id: string) => {
    if (justDragged.current) return;
    const reason = gate(definition, stateRef.current, { type: "place", item: id, slot: "" });
    if (reason) {
      setMessage(reason);
      return;
    }
    setArmed(armed === id ? null : id);
    setMessage(armed === id ? "" : `${itemInfo(id)?.label} picked up. Now click the thing in the office it belongs on.`);
  };

  const onObject = (id: string) => {
    setSelected(id);
    if (state.inspected.includes(id)) return;
    attempt({ type: "inspect", id });
  };

  const heldItem = armed ?? ghost?.id ?? null;
  const validSlots = useMemo(() => {
    const item = heldItem ? itemInfo(heldItem) : null;
    return item ? OFFICE_SCENE.slots.filter((slot) => slot.accepts.includes(item.kind)).map((slot) => slot.id) : [];
  }, [heldItem]);

  // what gets a numbered pin: the assets in task 1, everything in the office in task 2
  const pinned = useMemo<string[]>(() => (now === 0 ? [...ASSET_IDS] : now === 1 ? OBJECTS.map((object) => object.id) : []), [now]);

  useEffect(() => {
    const card = taskCard.current;
    const scene = card?.parentElement;
    if (!card || !scene) return;
    const measure = () => {
      const over = getComputedStyle(card).position === "absolute";
      const wide = scene.clientWidth >= 900;
      const next = !over ? { left: 0, top: 0 } : wide ? { left: card.offsetWidth + 16, top: 0 } : { left: 0, top: 190 };
      setReserve((old) => (old.left === next.left && old.top === next.top ? old : next));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    observer.observe(scene);
    measure();
    return () => observer.disconnect();
  }, []);

  // Escape puts down what is held and returns to the opening view, as in the office kit
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setArmed(null);
      setSelected(null);
      stage.current?.reset();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const gentle = notes(state);
  const effects = effectsOf(state);
  const inspector = selected ? INSPECT[selected] : null;
  const canLog = now === 1 && !!inspector && state.inspected.includes(inspector.id);
  const doneCount = results.filter(Boolean).length;

  // only what this task uses: the tags in task 1, the safeguards in tasks 3 and 4
  const trayItems = now === 0 ? TAGS : now === 2 || now === 3 ? CONTROL_ITEMS : [];
  const heldSlots = OFFICE_SCENE.slots.filter((slot) => validSlots.includes(slot.id));

  return (
    <div className="flex h-full min-h-0 flex-col bg-background text-foreground">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line bg-surface px-4 py-2">
        <Link href={backHref} className="text-sm text-accent underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent">
          Back to learning path
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-xs uppercase tracking-wide text-muted">{eyebrow}</p>
          <h1 className="truncate text-base font-semibold">{title}</h1>
        </div>
        <button type="button" className={`${button} inline-flex items-center gap-1`} onClick={() => dispatch({ type: "reset" })}>
          <RotateCcw size={14} aria-hidden="true" /> Start over
        </button>
        {next ? (
          <Link href={next.href} title={next.label} className={`${button} inline-flex items-center gap-1`}>
            Next module <ArrowRight size={14} aria-hidden="true" />
          </Link>
        ) : null}
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto min-[1000px]:flex-row min-[1000px]:overflow-hidden">
        {/* Left: the ticket and the lynx. The tasks live in the card over the office. */}
        <aside aria-label="Ticket" className="order-last shrink-0 overflow-y-auto min-[1000px]:order-none border-t border-line bg-surface p-4 min-[1000px]:w-72 min-[1000px]:border-r min-[1000px]:border-t-0">
          <p className="flex items-center justify-between gap-2 text-xs text-muted">
            <span>
              {definition.ticket.id} · {definition.ticket.priority} priority
            </span>
            {everythingDone ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 font-semibold text-success">
                <Check size={12} aria-hidden="true" /> Done
              </span>
            ) : null}
          </p>
          <h2 className="mt-1 text-sm font-semibold">{definition.ticket.title}</h2>
          <p className="mt-1 text-xs text-muted">From {definition.ticket.from}</p>
          <p className="mt-2 text-sm">{definition.ticket.request}</p>
          <div className="mt-4 flex items-start gap-2" aria-live="polite">
            <Mascot mood={everythingDone ? "celebrate" : hintOpen ? "puzzled" : "idle"} size={56} />
            {everythingDone && allTasksDone(definition, state) ? (
              <p className="rounded-lg border border-line bg-background p-2 text-sm">
                You walked the office, found what was wrong and layered the fix. Dana can show the new starters.
                {next ? (
                  <Link href={next.href} className="mt-1 block text-accent underline-offset-2 hover:underline">
                    Go on to {next.label}
                  </Link>
                ) : null}
              </p>
            ) : hintOpen && firstOpen >= 0 ? (
              <p className="rounded-lg border border-line bg-background p-2 text-sm">
                <span className="font-semibold">Stuck? </span>
                {definition.tasks[firstOpen].hint}
              </p>
            ) : (
              <p className="p-2 text-xs text-muted">Take your time. I will nudge you if you stall.</p>
            )}
          </div>
          <p className="mt-3 text-xs text-muted">Progress is saved in this browser.</p>
        </aside>

        {/* The office, with the one task card over it */}
        <main className="flex min-h-[520px] min-w-0 flex-1 flex-col bg-raised p-3">
          <section aria-label={`${COMPANY} office`} className="relative flex min-h-[360px] flex-1 flex-col overflow-hidden rounded-lg bg-[#11141e] shadow-inner">
            <div className="relative min-h-[320px] flex-1">
              <OfficeScene3D
                handle={stage}
                reserve={reserve}
                placements={state.placements}
                selected={selected}
                inspected={state.inspected}
                logged={state.logged}
                pinned={pinned}
                validSlots={validSlots}
                held={heldItem !== null}
                hoverSlot={hoverSlot}
                focused={focused}
                onObject={onObject}
                onSlot={(slotId) => (armed ? place(armed, slotId) : setMessage("Choose an item from the task card first."))}
                onSlotHover={setHoverSlot}
                onHover={setHoverLabel}
                onFocus={setFocused}
                onBackground={() => setSelected(null)}
              />
            </div>
            {/* the task card: the current task, what you clicked, and only the items this task uses */}
            <div ref={taskCard} className="order-first m-2 mb-0 flex flex-col rounded-[14px] border border-white/10 bg-[#10131bf5] text-white shadow-lg sm:absolute sm:left-3 sm:top-3 sm:z-10 sm:m-0 sm:max-h-[calc(100%-84px)] sm:w-[min(340px,calc(100%-24px))]">
              <div className="overflow-y-auto px-4 py-3">
                <div aria-live="polite">
                  <div className="flex items-center gap-3">
                    <p className="text-[11px] font-bold uppercase tracking-[1px] text-[#76a5ff]">{everythingDone ? "All tasks done" : `Task ${now + 1} of ${definition.tasks.length}`}</p>
                    <div
                      className="flex flex-1 gap-1"
                      role="img"
                      aria-label={everythingDone ? `All ${definition.tasks.length} tasks done` : `Task ${now + 1} of ${definition.tasks.length}, ${doneCount} done`}
                    >
                      {definition.tasks.map((task, index) => (
                        <span key={task.id} className={`h-1.5 flex-1 rounded-full ${results[index] ? "bg-[#22c55e]" : index === now ? "bg-[#4f86ff]" : "bg-white/15"}`} />
                      ))}
                    </div>
                    {now === 0 ? <span className="text-xs text-[#bec6d5]">{ASSET_IDS.filter((id) => state.inspected.includes(id)).length} / 3 read</span> : null}
                  </div>
                  {everythingDone ? null : <h2 className="mt-1.5 text-base font-semibold leading-snug">{definition.tasks[now].title}</h2>}
                  <p className="mt-1 text-[13px] leading-normal text-[#d6dae5]">{nextStep(now, state)}</p>
                  {everythingDone ? (
                    <ol className="mt-2 space-y-1.5 text-[13px]">
                      {definition.tasks.map((task) => (
                        <li key={task.id} className="flex items-start gap-2">
                          <Check size={14} className="mt-0.5 shrink-0 text-[#22c55e]" aria-hidden="true" />
                          <span>
                            {task.title}{" "}
                            <a className="whitespace-nowrap text-[#76a5ff] underline-offset-2 hover:underline" href={lessonHref(definition.path, definition.slug, task.lessonSlug)} target="_blank" rel="noreferrer">
                              Review lesson {task.lesson}
                            </a>
                          </span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <a className="mt-1 inline-block text-xs text-[#76a5ff] underline-offset-2 hover:underline" href={lessonHref(definition.path, definition.slug, definition.tasks[now].lessonSlug)} target="_blank" rel="noreferrer">
                      Review lesson {definition.tasks[now].lesson}
                    </a>
                  )}
                </div>
                {trayItems.length > 0 ? (
                  <section aria-label={now === 0 ? "Property tags" : "Safeguards"} className="mt-3">
                    <h3 className="text-[11px] font-bold uppercase tracking-[1px] text-[#bec6d5]">{now === 0 ? "Property tags" : "Safeguards"}</h3>
                    <TrayRow items={trayItems} state={state} armed={armed} onArm={arm} onTakeBack={(id) => attempt({ type: "unplace", item: id })} onDown={onTrayPointerDown} onMove={onTrayPointerMove} onUp={onTrayPointerUp} />
                  </section>
                ) : null}
                {inspector ? (
                  <section aria-label="What you clicked" className="mt-3 rounded-lg border border-white/10 bg-white/5 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold">{inspector.title}</h3>
                      <button type="button" aria-label="Close" onClick={() => setSelected(null)} className="rounded p-0.5 text-[#bec6d5] outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-[#76a5ff]">
                        <X size={14} aria-hidden="true" />
                      </button>
                    </div>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[13px] leading-normal text-[#d6dae5]">
                      {inspector.lines.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                    {canLog ? (
                      <fieldset className="mt-2.5">
                        <legend className="text-[11px] font-bold uppercase tracking-[1px] text-[#bec6d5]">Log your finding</legend>
                        <div className="mt-1 flex flex-wrap gap-2">
                          {(["vulnerability", "threat"] as const).map((kind) => (
                            <button
                              key={kind}
                              type="button"
                              aria-pressed={state.logged[inspector.id] === kind}
                              onClick={() => attempt(state.logged[inspector.id] === kind ? { type: "unlog", id: inspector.id } : { type: "log", id: inspector.id, kind })}
                              className={`rounded-lg border px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#76a5ff] ${state.logged[inspector.id] === kind ? "border-[#76a5ff] bg-[#1853ee]" : "border-white/20 hover:bg-white/10"}`}
                            >
                              {kind === "vulnerability" ? "A weakness" : "A threat"}
                            </button>
                          ))}
                        </div>
                      </fieldset>
                    ) : null}
                  </section>
                ) : null}
                {gentle.length > 0 ? (
                  <section aria-label="Notes" className="mt-3 rounded-lg border border-amber-400/40 bg-amber-400/10 p-2.5" role="status">
                    {gentle.map((note) => (
                      <p key={note.id} className="mb-1 text-[13px] text-amber-200 last:mb-0">
                        {note.text}
                      </p>
                    ))}
                  </section>
                ) : null}
                {effects.length > 0 && (now === -1 || now >= 2) ? (
                  <details className="mt-3 text-[13px] text-[#d6dae5]">
                    <summary className="cursor-pointer text-[11px] font-bold uppercase tracking-[1px] text-[#bec6d5]">What your safeguards do ({effects.length})</summary>
                    <ul className="mt-1 space-y-1" role="status">
                      {effects.map((effect) => (
                        <li key={effect.id}>{effect.text}</li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </div>
            </div>
            <p className="pointer-events-none absolute bottom-4 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-full border border-white/10 bg-[#10131bf5] px-5 py-2.5 text-[13px] text-[#d3d8e5] shadow-lg min-[1200px]:block">
              Drag to rotate · Scroll to zoom · Right-drag to pan
            </p>
            <div className="absolute bottom-3 right-3 z-10 flex gap-1 rounded-[14px] border border-white/10 bg-[#10131bf5] p-1 text-white shadow-lg">
              <button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => stage.current?.zoom(0.8)} className="rounded-lg p-2 outline-none hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-[#76a5ff]">
                <Minus size={18} aria-hidden="true" />
              </button>
              <button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => stage.current?.zoom(1.25)} className="rounded-lg p-2 outline-none hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-[#76a5ff]">
                <Plus size={18} aria-hidden="true" />
              </button>
              <button type="button" aria-label="Reset view" title="Reset view" onClick={() => stage.current?.reset()} className="rounded-lg p-2 outline-none hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-[#76a5ff]">
                <RotateCcw size={18} aria-hidden="true" />
              </button>
            </div>
            {hoverLabel ? <p className="pointer-events-none absolute bottom-3 left-3 z-10 rounded bg-white px-2 py-1 text-xs text-[#10131b]">{hoverLabel}</p> : null}
          </section>
          <p className="mt-2 min-h-5 text-sm text-muted" role="status" aria-live="polite">
            {loaded ? message : "Loading your saved work…"}
          </p>
          <div className="sr-only">
            {heldItem ? (
              <>
                <h2>Where to put {itemInfo(heldItem)?.label}</h2>
                <ul>
                  {heldSlots.map((slot) => (
                    <li key={slot.id}>
                      <button type="button" onFocus={() => setFocused(slot.id)} onBlur={() => setFocused(null)} onClick={() => (armed ? place(armed, slot.id) : undefined)}>
                        Put on: {slot.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            <h2>Other objects in the office</h2>
            <ul>
              {OBJECTS.filter((object) => !pinned.includes(object.id)).map((object) => (
                <li key={object.id}>
                  <button type="button" onFocus={() => setFocused(object.id)} onBlur={() => setFocused(null)} onClick={() => onObject(object.id)}>
                    {object.label}
                    {state.inspected.includes(object.id) ? ", read" : ", not read yet"}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </main>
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
  onArm,
  onTakeBack,
  onDown,
  onMove,
  onUp,
}: {
  items: typeof ITEMS;
  state: OfficeState;
  armed: string | null;
  onArm: (id: string) => void;
  onTakeBack: (id: string) => void;
  onDown: (event: React.PointerEvent, id: string) => void;
  onMove: (event: React.PointerEvent) => void;
  onUp: (event: React.PointerEvent) => void;
}) {
  return (
    <ul className="mt-1.5 flex flex-wrap gap-1.5">
      {items.map((item) => {
        const placed = state.placements[item.id];
        return (
          <li key={item.id} className="inline-flex items-center">
            <button
              type="button"
              aria-pressed={armed === item.id}
              aria-label={`${item.label}${placed ? ", placed" : ""}. Drag it onto the office, or press to pick up and then click where it goes.`}
              onPointerDown={(event) => onDown(event, item.id)}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onClick={() => onArm(item.id)}
              style={{ touchAction: "none" }}
              className={`flex cursor-grab items-center gap-1.5 rounded-lg border px-2 py-1 text-xs text-white outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#76a5ff] ${armed === item.id ? "border-[#76a5ff] bg-[#1853ee]/40" : "border-white/20"} ${placed ? "opacity-60" : ""}`}
            >
              <span className="inline-flex h-5 min-w-6 items-center justify-center rounded px-1 text-[10px] font-bold text-white" style={{ background: item.color }}>
                {item.glyph}
              </span>
              {item.label}
            </button>
            {placed ? (
              <button type="button" aria-label={`Take back ${item.label}`} onClick={() => onTakeBack(item.id)} className="ml-0.5 rounded p-0.5 text-[#bec6d5] outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-[#76a5ff]">
                <X size={12} aria-hidden="true" />
              </button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
