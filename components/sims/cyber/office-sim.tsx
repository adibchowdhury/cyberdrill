"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, Check, Minus, Plus, RotateCcw, ShieldCheck, X } from "lucide-react";
import { chromeBar, chromeButton, simFont } from "@/components/sim/chrome";
import { Mascot } from "@/components/brand/mascot";
import type { OfficeStageHandle } from "@/components/scenes/hacklynx-office/stage";
import { lessonHref } from "@/lib/path/data";
import { allTasksDone, applyAction, currentTask, effectsOf, gate, notes } from "@/lib/sims/cyber/office/engine";
import { createBrowserStore } from "@/lib/sims/cyber/office/persistence";
import { INSPECT, ITEMS, OBJECTS, OFFICE_SCENE, COMPANY, ASSET_IDS, controlInfo, itemInfo } from "@/lib/sims/cyber/office/scenario";
import type { OfficeAction, OfficeProject, OfficeState } from "@/lib/sims/cyber/office/types";
import { whenProgressReady } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

const OfficeScene3D = dynamic(() => import("./office-scene3d").then((mod) => mod.OfficeScene3D), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center text-sm text-white/70">Building the office…</div>,
});

const store = createBrowserStore();
const IDLE_MS = 45_000;

/** The office fills its whole view: nothing is drawn over it on the left or top. */
const FULL_VIEW = { left: 0, top: 0 };
/** Light-card styles, as in the Windows simulator's ticket panel. */
const label = "text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]";
const link = "text-xs text-[#0067c0] underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#0067c0]";
const lightButton = "inline-flex h-8 items-center rounded border border-[#d1d1d1] bg-white px-3 text-sm text-[#1b1b1b] outline-none hover:bg-[#f5f5f5] focus-visible:ring-2 focus-visible:ring-[#0067c0]";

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
  // a new task starts with nothing open from the last one
  const [taskShown, setTaskShown] = useState(now);
  if (taskShown !== now) {
    setTaskShown(now);
    setSelected(null);
  }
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

  /** What the learner works with in the current task, shown under it in the ticket. */
  const workArea = (
    <div className="mt-2 space-y-3 border-l-2 border-[#0067c0] pl-3">
      <div aria-live="polite">
        <p className="text-[13px] leading-normal text-[#1b1b1b]">{nextStep(now, state)}</p>
        {now === 0 ? <p className="mt-1 text-xs text-[#3f3f46]">{ASSET_IDS.filter((id) => state.inspected.includes(id)).length} of 3 assets read</p> : null}
      </div>
      {trayItems.length > 0 ? (
        <section aria-label={now === 0 ? "Property tags" : "Safeguards"}>
          <h4 className={label}>{now === 0 ? "PROPERTY TAGS" : "SAFEGUARDS"}</h4>
          <TrayRow items={trayItems} state={state} armed={armed} onArm={arm} onTakeBack={(id) => attempt({ type: "unplace", item: id })} onDown={onTrayPointerDown} onMove={onTrayPointerMove} onUp={onTrayPointerUp} />
        </section>
      ) : null}
      {inspector ? (
        <section aria-label="What you clicked" className="rounded-lg border border-[#e5e5e5] bg-[#f9f9f9] p-3">
          <div className="flex items-start justify-between gap-2">
            <h4 className="text-sm font-semibold">{inspector.title}</h4>
            <button type="button" aria-label="Close" onClick={() => setSelected(null)} className="grid h-6 w-6 place-items-center rounded text-[#5f5f5f] outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-[#0067c0]">
              <X size={14} aria-hidden="true" />
            </button>
          </div>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[13px] leading-normal">
            {inspector.lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          {canLog ? (
            <fieldset className="mt-2.5">
              <legend className={label}>LOG YOUR FINDING</legend>
              <div className="mt-1 flex flex-wrap gap-2">
                {(["vulnerability", "threat"] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    aria-pressed={state.logged[inspector.id] === kind}
                    onClick={() => attempt(state.logged[inspector.id] === kind ? { type: "unlog", id: inspector.id } : { type: "log", id: inspector.id, kind })}
                    className={state.logged[inspector.id] === kind ? "inline-flex h-8 items-center rounded bg-[#0067c0] px-3 text-sm font-semibold text-white outline-none hover:bg-[#005a9e] focus-visible:ring-2 focus-visible:ring-[#0067c0] focus-visible:ring-offset-1" : lightButton}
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
        <section aria-label="Notes" className="rounded-lg border border-[#f7d87c] bg-[#fff4ce] p-2.5" role="status">
          {gentle.map((note) => (
            <p key={note.id} className="mb-1 text-[13px] text-[#5c4400] last:mb-0">
              {note.text}
            </p>
          ))}
        </section>
      ) : null}
      {effects.length > 0 && now >= 2 ? <Effects effects={effects} /> : null}
    </div>
  );

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#111318] text-white" style={{ fontFamily: simFont }}>
      {loaded ? <RecordTasks project={definition.slug} done={doneCount} total={results.length} complete={everythingDone} /> : null}
      <header className={chromeBar}>
        <span className="inline-flex items-center gap-2 font-semibold">
          <ShieldCheck className="h-5 w-5 text-[#60a5fa]" aria-hidden="true" />
          HackLynx
        </span>
        <h1 className="min-w-0 truncate text-sm font-semibold">{title}</h1>
        <p className="hidden text-sm text-[#a1a1aa] min-[1300px]:block">{eyebrow}</p>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button type="button" className={`${chromeButton} gap-1.5`} onClick={() => dispatch({ type: "reset" })}>
            <RotateCcw size={14} aria-hidden="true" /> Start over
          </button>
          {next ? (
            <Link href={next.href} title={next.label} className={`${chromeButton} gap-1.5`}>
              Next module <ArrowRight size={14} aria-hidden="true" />
            </Link>
          ) : null}
          <Link href={backHref} className={chromeButton}>
            Back to learning path
          </Link>
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto min-[1000px]:flex-row min-[1000px]:overflow-hidden">
        {/* Left: the ticket, as in the Windows simulator. The current task holds everything you work with. */}
        <aside aria-label="Ticket" className="order-last shrink-0 p-3 min-[1000px]:order-none min-[1000px]:w-[360px] min-[1000px]:overflow-y-auto min-[1000px]:pr-0">
          <div className="rounded-xl bg-white text-[#1b1b1b] shadow-[0_16px_48px_rgba(0,0,0,0.28)]">
            <div className="flex items-center gap-2 border-b border-[#e5e5e5] px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold tracking-[0.08em] text-[#5f5f5f]">TICKET</p>
                <p className="text-sm font-semibold">{definition.ticket.id}</p>
              </div>
              {everythingDone ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#dff6dd] px-2 py-0.5 text-xs font-semibold text-[#107c10]">
                  <Check size={12} aria-hidden="true" /> Done
                </span>
              ) : null}
              <span className="rounded-full bg-[#f3f3f3] px-2 py-0.5 text-xs">{definition.ticket.priority}</span>
            </div>
            <div className="px-3 py-3 text-sm">
              <h2 className="text-base font-semibold">{definition.ticket.title}</h2>
              <blockquote className="mt-2">{definition.ticket.request}</blockquote>
              <p className="mt-1 text-xs text-[#3f3f46]">{definition.ticket.from}</p>
              <h3 className={`mt-4 ${label}`}>TASKS</h3>
              <ol className="mt-1 space-y-2">
                {definition.tasks.map((task, index) => {
                  const done = results[index];
                  const current = index === now;
                  return (
                    <li key={task.id} aria-current={current ? "step" : undefined} className={current ? "-mx-2 rounded-lg bg-[#eff6fc] px-2 py-2" : ""}>
                      <div className="flex items-start gap-2">
                        <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full ${done ? "bg-[#107c10] text-white" : current ? "border-2 border-[#0067c0]" : "border border-[#5f5f5f]"}`} aria-hidden="true">
                          {done ? <Check className="h-3 w-3" /> : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="sr-only">{done ? "Complete. " : current ? "Current task. " : "Not started. "}</span>
                          <span className={current ? "font-semibold" : ""}>{task.title}</span>
                          <a className={`mt-0.5 block ${link}`} href={lessonHref(definition.path, definition.slug, task.lessonSlug)} target="_blank" rel="noreferrer">
                            Review lesson {task.lesson}
                          </a>
                        </span>
                      </div>
                      {current ? workArea : null}
                    </li>
                  );
                })}
              </ol>
              <div className="mt-4" role="progressbar" aria-valuemin={0} aria-valuemax={results.length} aria-valuenow={doneCount} aria-label={`${doneCount} of ${results.length} tasks`}>
                <div className="h-1.5 overflow-hidden rounded-full bg-[#e5e5e5]">
                  <div className="h-full bg-[#107c10]" style={{ width: `${(doneCount / results.length) * 100}%` }} />
                </div>
                <p className="mt-1 text-xs text-[#3f3f46]" role="status">
                  {everythingDone ? "Every task passed. Well done." : `${doneCount} of ${results.length} tasks done.`} Progress is saved in this browser.
                </p>
              </div>
              {everythingDone && effects.length > 0 ? (
                <div className="mt-3">
                  <Effects effects={effects} />
                </div>
              ) : null}
              <div className="mt-4 flex items-start gap-2" aria-live="polite">
                <Mascot mood={everythingDone ? "celebrate" : hintOpen ? "puzzled" : "idle"} size={52} />
                {everythingDone && allTasksDone(definition, state) ? (
                  <p className="rounded-lg border border-[#e5e5e5] bg-[#f9f9f9] p-2 text-sm">
                    You walked the office, found what was wrong and layered the fix. Dana can show the new starters.
                    {next ? (
                      <Link href={next.href} className={`mt-1 block text-sm ${link}`}>
                        Go on to {next.label}
                      </Link>
                    ) : null}
                  </p>
                ) : hintOpen && firstOpen >= 0 ? (
                  <p className="rounded-lg border border-[#e5e5e5] bg-[#f9f9f9] p-2 text-sm">
                    <span className="font-semibold">Stuck? </span>
                    {definition.tasks[firstOpen].hint}
                  </p>
                ) : (
                  <p className="p-2 text-xs text-[#5f5f5f]">Take your time. I will nudge you if you stall.</p>
                )}
              </div>
            </div>
          </div>
        </aside>

        {/* The office */}
        <main className="flex min-h-[460px] min-w-0 flex-1 flex-col p-3">
          <section aria-label={`${COMPANY} office`} className="relative min-h-[380px] flex-1 overflow-hidden rounded-xl border border-[#2a3140] bg-[#11141e]">
            <OfficeScene3D
              handle={stage}
              reserve={FULL_VIEW}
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
              onSlot={(slotId) => (armed ? place(armed, slotId) : setMessage("Choose an item from the ticket first."))}
              onSlotHover={setHoverSlot}
              onHover={setHoverLabel}
              onFocus={setFocused}
              onBackground={() => setSelected(null)}
            />
            <p className="pointer-events-none absolute bottom-3 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-full bg-white/95 px-4 py-1.5 text-xs text-[#1b1b1b] shadow-[0_8px_24px_rgba(0,0,0,0.28)] min-[1200px]:block">
              Drag to rotate · Scroll to zoom · Right-drag to pan
            </p>
            <div className="absolute bottom-3 right-3 z-10 flex gap-0.5 rounded-lg bg-white p-1 text-[#1b1b1b] shadow-[0_8px_24px_rgba(0,0,0,0.28)]">
              <button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => stage.current?.zoom(0.8)} className="grid h-8 w-8 place-items-center rounded outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-[#0067c0]">
                <Minus size={16} aria-hidden="true" />
              </button>
              <button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => stage.current?.zoom(1.25)} className="grid h-8 w-8 place-items-center rounded outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-[#0067c0]">
                <Plus size={16} aria-hidden="true" />
              </button>
              <button type="button" aria-label="Reset view" title="Reset view" onClick={() => stage.current?.reset()} className="grid h-8 w-8 place-items-center rounded outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-[#0067c0]">
                <RotateCcw size={16} aria-hidden="true" />
              </button>
            </div>
            {hoverLabel ? <p className="pointer-events-none absolute left-3 top-3 z-10 rounded bg-white px-2 py-1 text-xs text-[#1b1b1b] shadow">{hoverLabel}</p> : null}
          </section>
          <p className="mt-2 min-h-5 text-sm text-[#b4bac6]" role="status" aria-live="polite">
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

/** What the placed safeguards do, folded away until asked for. */
function Effects({ effects }: { effects: { id: string; text: string }[] }) {
  return (
    <details className="text-[13px]">
      <summary className={`cursor-pointer ${label}`}>WHAT YOUR SAFEGUARDS DO ({effects.length})</summary>
      <ul className="mt-1 list-disc space-y-1 pl-4" role="status">
        {effects.map((effect) => (
          <li key={effect.id}>{effect.text}</li>
        ))}
      </ul>
    </details>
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
              className={`flex cursor-grab items-center gap-1.5 rounded border px-2 py-1 text-xs text-[#1b1b1b] outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0] ${armed === item.id ? "border-[#0067c0] bg-[#eff6fc]" : "border-[#d1d1d1] bg-white hover:bg-[#f5f5f5]"} ${placed ? "opacity-60" : ""}`}
            >
              <span className="inline-flex h-5 min-w-6 items-center justify-center rounded px-1 text-[10px] font-bold text-white" style={{ background: item.color }}>
                {item.glyph}
              </span>
              {item.label}
            </button>
            {placed ? (
              <button type="button" aria-label={`Take back ${item.label}`} onClick={() => onTakeBack(item.id)} className="ml-0.5 rounded p-0.5 text-[#5f5f5f] outline-none hover:text-[#1b1b1b] focus-visible:ring-2 focus-visible:ring-[#0067c0]">
                <X size={12} aria-hidden="true" />
              </button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
