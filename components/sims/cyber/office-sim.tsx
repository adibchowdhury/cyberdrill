"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Check, Circle, Lock, Minus, Plus, RotateCcw, X } from "lucide-react";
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
    return unread.length ? "Start here: click the numbered pins to read about the three things this company must protect." : "Now pick a property tag in the tray on the left and drop it on each asset.";
  }
  if (task === 1) return "Walk the office. Click anything that looks off, read it, then log it as a weakness or a threat in the card on the left.";
  if (task === 2) return "Pick a safeguard in the tray on the left and drop it on the asset it protects.";
  return "Add what is still missing: a different kind of safeguard, and something that tells you when things go wrong.";
}

export function OfficeWorkbench({ definition, title, eyebrow, backHref }: { definition: OfficeProject; title: string; eyebrow: string; backHref: string }) {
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
  const briefing = useRef<HTMLDialogElement>(null);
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
    else setMessage("Drop it on one of the green numbered spots in the office.");
  };

  const arm = (id: string) => {
    if (justDragged.current) return;
    const reason = gate(definition, stateRef.current, { type: "place", item: id, slot: "" });
    if (reason) {
      setMessage(reason);
      return;
    }
    setArmed(armed === id ? null : id);
    setMessage(armed === id ? "" : `${itemInfo(id)?.label} picked up. Click a green numbered spot in the office.`);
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

  // Escape puts down what is held and returns to the opening view, as in the office kit
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || briefing.current?.open) return;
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
        <p className="text-xs text-muted">HackLynx simulation · not affiliated with any security vendor</p>
        <button type="button" className={button} onClick={() => briefing.current?.showModal()}>
          Briefing
        </button>
        <button type="button" className={`${button} inline-flex items-center gap-1`} onClick={() => dispatch({ type: "reset" })}>
          <RotateCcw size={14} aria-hidden="true" /> Start over
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto min-[1000px]:flex-row min-[1000px]:overflow-hidden">
        {/* Left: the second text panel, the inspector and the tray */}
        <aside aria-label="Inspector and tray" className="flex w-full shrink-0 flex-col gap-3 overflow-y-auto border-b border-line bg-raised p-3 min-[1000px]:w-72 min-[1000px]:border-b-0 min-[1000px]:border-r">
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
                  <legend className="text-xs font-semibold uppercase tracking-wide text-muted">Log your finding</legend>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {(["vulnerability", "threat"] as const).map((kind) => (
                      <button
                        key={kind}
                        type="button"
                        aria-pressed={state.logged[inspector.id] === kind}
                        disabled={!canLog}
                        onClick={() => attempt(state.logged[inspector.id] === kind ? { type: "unlog", id: inspector.id } : { type: "log", id: inspector.id, kind })}
                        className={`${button} disabled:cursor-not-allowed disabled:opacity-50 ${state.logged[inspector.id] === kind ? "!border-accent !bg-accent/15" : ""}`}
                      >
                        {kind === "vulnerability" ? "A weakness" : "A threat"}
                      </button>
                    ))}
                  </div>
                  {!canLog ? <p className="mt-1 text-xs text-muted">{now === 0 ? "Logging unlocks after the tags." : now === 1 ? "" : "Findings are done."}</p> : null}
                </fieldset>
              </>
            ) : (
              <>
                <h2 className="text-sm font-semibold">Inspector</h2>
                <p className="mt-1 text-sm text-muted">Click an object in the office to read about it.</p>
              </>
            )}
          </section>
          {gentle.length > 0 ? (
            <section aria-label="Notes" className="rounded-lg border border-warning/50 bg-surface p-3" role="status">
              {gentle.map((note) => (
                <p key={note.id} className="mb-1 text-sm text-warning last:mb-0">
                  {note.text}
                </p>
              ))}
            </section>
          ) : null}
          <section aria-label="Tray" className="rounded-lg border border-line bg-surface p-3">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Property tags</h2>
            <TrayRow items={TAGS} locked={now !== 0 && now !== -1} state={state} armed={armed} onArm={arm} onTakeBack={(id) => attempt({ type: "unplace", item: id })} onDown={onTrayPointerDown} onMove={onTrayPointerMove} onUp={onTrayPointerUp} />
            <h2 className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted">Safeguards</h2>
            <TrayRow items={CONTROL_ITEMS} locked={now >= 0 && now < 2} state={state} armed={armed} onArm={arm} onTakeBack={(id) => attempt({ type: "unplace", item: id })} onDown={onTrayPointerDown} onMove={onTrayPointerMove} onUp={onTrayPointerUp} />
          </section>
          {effects.length > 0 ? (
            <section aria-label="What changed" className="rounded-lg border border-line bg-surface p-3" role="status">
              {effects.map((effect) => (
                <p key={effect.id} className="mb-1 text-xs text-muted">
                  {effect.text}
                </p>
              ))}
            </section>
          ) : null}
        </aside>

        {/* Middle: the office */}
        <main className="flex min-h-[420px] min-w-0 flex-1 flex-col bg-raised p-3">
          <section aria-label={`${COMPANY} office`} className="relative flex min-h-[360px] flex-1 flex-col overflow-hidden rounded-lg bg-[#11141e] shadow-inner">
            <div className="relative min-h-[320px] flex-1">
              <OfficeScene3D
                handle={stage}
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
                onSlot={(slotId) => (armed ? place(armed, slotId) : setMessage("Choose an item from the tray first."))}
                onSlotHover={setHoverSlot}
                onHover={setHoverLabel}
                onFocus={setFocused}
                onBackground={() => setSelected(null)}
              />
            </div>
            {/* the task card, as in the office kit: the current task only. On a phone it sits above the office. */}
            <div className="pointer-events-none order-first m-2 mb-0 rounded-[14px] border border-white/10 bg-[#10131bf5] px-4 py-3 text-white shadow-lg sm:absolute sm:left-3 sm:top-3 sm:z-10 sm:m-0 sm:w-[min(300px,calc(100%-24px))]" aria-live="polite">
              <p className="flex items-baseline justify-between gap-2 text-[11px] font-bold uppercase tracking-[1px] text-[#76a5ff]">
                <span>{everythingDone ? "All tasks done" : `Task ${now + 1} of ${definition.tasks.length}`}</span>
                {now === 0 ? <span className="text-xs font-normal normal-case tracking-normal text-[#bec6d5]">{ASSET_IDS.filter((id) => state.inspected.includes(id)).length} / 3 read</span> : null}
              </p>
              {everythingDone ? null : <h2 className="mt-1.5 text-base font-semibold leading-snug">{definition.tasks[now].title}</h2>}
              <p className="mt-1 text-[13px] leading-normal text-[#d6dae5]">{nextStep(now, state)}</p>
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
            <h2>Other objects in the office</h2>
            <ul>
              {OBJECTS.filter((object) => heldItem !== null || !pinned.includes(object.id)).map((object) => (
                <li key={object.id}>
                  <button type="button" onFocus={() => setFocused(object.id)} onBlur={() => setFocused(null)} onClick={() => onObject(object.id)}>
                    {object.label}
                    {state.inspected.includes(object.id) ? ", read" : ", not read yet"}
                  </button>
                </li>
              ))}
            </ul>
            {heldItem ? null : <p>To place a tag or safeguard, pick it up from the tray, then choose one of the numbered drop spots.</p>}
          </div>
        </main>

        {/* Right: the ticket */}
        <aside aria-label="Ticket" className="shrink-0 overflow-y-auto border-t border-line bg-surface p-4 min-[1000px]:w-80 min-[1000px]:border-l min-[1000px]:border-t-0">
          <p className="text-xs text-muted">
            {definition.ticket.id} · {definition.ticket.priority} priority
          </p>
          <h2 className="mt-1 text-sm font-semibold">{definition.ticket.title}</h2>
          <p className="mt-1 text-xs text-muted">From {definition.ticket.from}</p>
          <p className="mt-2 text-sm">{definition.ticket.request}</p>
          <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted">Tasks</h3>
          <ol className="mt-1 space-y-2">
            {definition.tasks.map((task, index) => {
              const done = results[index];
              const current = index === now;
              const locked = !done && !current;
              return (
                <li key={task.id} aria-current={current ? "step" : undefined} className={`flex items-start gap-2 rounded-md border p-2 text-sm ${current ? "border-accent bg-accent/10" : "border-transparent"} ${locked ? "text-muted" : ""}`}>
                  {done ? <Check size={16} className="mt-0.5 shrink-0 text-success" aria-hidden="true" /> : locked ? <Lock size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> : <Circle size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />}
                  <span>
                    <span className="sr-only">{done ? "Done: " : current ? "Current task: " : "Locked: "}</span>
                    {current ? <span className="mb-0.5 block text-[10px] font-bold uppercase tracking-wide text-accent">Do this now</span> : null}
                    {task.title}
                    {!locked ? (
                      <a className="block text-xs text-accent underline-offset-2 hover:underline" href={lessonHref(definition.path, definition.slug, task.lessonSlug)} target="_blank" rel="noreferrer">
                        Review lesson {task.lesson}
                      </a>
                    ) : (
                      <span className="block text-xs">Unlocks when the task above is done</span>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="mt-3 text-xs text-muted" role="status">
            {everythingDone ? "Every task passed. Well done." : `${doneCount} of ${results.length} tasks done. Progress is saved in this browser.`}
          </p>
          <div className="mt-4 flex items-start gap-2" aria-live="polite">
            <Mascot mood={everythingDone ? "celebrate" : hintOpen ? "puzzled" : "idle"} size={56} />
            {everythingDone && allTasksDone(definition, state) ? (
              <p className="rounded-lg border border-line bg-background p-2 text-sm">You walked the office, found what was wrong and layered the fix. Dana can show the new starters.</p>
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
      <dialog ref={briefing} aria-labelledby="office-briefing-title" className="m-auto max-w-[min(90vw,460px)] rounded-[14px] border border-white/10 bg-[#10131b] p-6 text-white shadow-2xl backdrop:bg-[#020510]/60">
        <p className="text-[11px] font-bold uppercase tracking-[1px] text-[#76a5ff]">
          {definition.ticket.id} · {definition.ticket.priority} priority · from {definition.ticket.from}
        </p>
        <h2 id="office-briefing-title" className="mt-2 text-lg font-semibold">
          {definition.ticket.title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#d6dae5]">{definition.ticket.request}</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[#d6dae5]">
          {definition.ticket.requirements.map((requirement) => (
            <li key={requirement}>{requirement}</li>
          ))}
        </ul>
        <form method="dialog">
          <button type="submit" className="mt-4 rounded-lg bg-[#1853ee] px-4 py-2 text-sm font-medium outline-none hover:bg-[#0035ca] focus-visible:ring-2 focus-visible:ring-white">
            Continue
          </button>
        </form>
      </dialog>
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
  locked,
  state,
  armed,
  onArm,
  onTakeBack,
  onDown,
  onMove,
  onUp,
}: {
  items: typeof ITEMS;
  locked: boolean;
  state: OfficeState;
  armed: string | null;
  onArm: (id: string) => void;
  onTakeBack: (id: string) => void;
  onDown: (event: React.PointerEvent, id: string) => void;
  onMove: (event: React.PointerEvent) => void;
  onUp: (event: React.PointerEvent) => void;
}) {
  return (
    <ul className="mt-1 flex flex-wrap gap-1.5">
      {items.map((item) => {
        const placed = state.placements[item.id];
        return (
          <li key={item.id} className="inline-flex items-center">
            <button
              type="button"
              aria-pressed={armed === item.id}
              aria-disabled={locked}
              aria-label={`${item.label}${placed ? ", placed" : ""}${locked ? ", locked until its task" : ". Press to pick up, then choose a spot."}`}
              onPointerDown={locked ? undefined : (event) => onDown(event, item.id)}
              onPointerMove={locked ? undefined : onMove}
              onPointerUp={locked ? undefined : onUp}
              onClick={() => onArm(item.id)}
              style={{ touchAction: "none", borderColor: armed === item.id ? "#2563eb" : undefined }}
              className={`flex items-center gap-1.5 rounded border border-line bg-background px-2 py-1 text-xs outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent ${locked ? "cursor-not-allowed opacity-45" : "cursor-grab"} ${placed ? "opacity-70" : ""}`}
            >
              <span className="inline-flex h-5 min-w-6 items-center justify-center rounded px-1 text-[10px] font-bold text-white" style={{ background: item.color }}>
                {item.glyph}
              </span>
              {item.label}
            </button>
            {placed && !locked ? (
              <button type="button" aria-label={`Take back ${item.label}`} onClick={() => onTakeBack(item.id)} className="ml-0.5 rounded p-0.5 text-muted outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent">
                <X size={12} aria-hidden="true" />
              </button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
