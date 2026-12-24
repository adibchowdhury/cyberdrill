"use client";

import { EVERYTHING_FREE } from "@/lib/access-rules";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { ArrowRight, Lock, X } from "lucide-react";
import { createRoomGraphics, type RoomGraphics } from "@/components/path/room-graphics";
import type { RoomPath } from "@/lib/path/room";

const ATLAS = "/path/racks.webp";
const ENTRANCE_MS = 2300;
const REDUCED = "(prefers-reduced-motion: reduce)";

function useMedia(query: string) {
  return useSyncExternalStore(
    (notify) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", notify);
      return () => list.removeEventListener("change", notify);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

function rackCode(index: number) {
  return `A-0${index + 1}`;
}

/**
 * The /path page: a server room where each rack is a learning path. Select a rack to open its details.
 * Devices that cannot draw WebGL get a plain list of the same racks instead.
 */
export function ServerRoom({ paths }: { paths: RoomPath[] }) {
  const reduced = useMedia(REDUCED);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(-1);
  // The room is the page; the plain list only appears when the device cannot draw 3D.
  const flat = failed;

  const rootRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const tagRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const view = useRef({
    flat,
    reduced,
    selected: -1,
    hover: -1,
    focus: 0,
    index: 2,
    started: 0,
  });
  const wakeRef = useRef<() => void>(() => {});

  // The render loop and the WebGL scene live for as long as the page is open.
  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    let graphics: RoomGraphics | null = null;
    let raf = 0;
    let timer = 0;
    let last = 0;
    let alive = true;
    const state = view.current;

    function frame(now: number) {
      raf = 0;
      if (!graphics || state.flat || document.hidden || !root) return;
      const dt = Math.min(80, now - last);
      last = now;
      const target = state.selected >= 0 ? 1 : 0;
      state.focus = state.reduced ? target : state.focus + (target - state.focus) * (1 - Math.exp(-dt / 135));
      if (Math.abs(state.focus - target) < 0.002) state.focus = target;
      if (state.selected >= 0) state.index = state.selected;
      const width = root.clientWidth;
      const height = root.clientHeight;
      const aspect = width / Math.max(height, 1);
      let u = state.reduced || state.selected >= 0 ? 1 : Math.max(0, Math.min(1, (now - state.started) / ENTRANCE_MS));
      u = u * u * (3 - 2 * u);
      const span = Math.max(6.05, 3.86 * aspect);
      const f = 7.3 / span;
      const z = (3.65 + (1 - u) * 3.05) * (1 - 0.54 * state.focus);
      const x = (state.index - 2) * state.focus + 0.32 * Math.sin(u * Math.PI);
      const y = 1.29 - 0.04 * state.focus + 0.19 * (1 - u);
      const rack = state.selected >= 0 ? state.selected : state.hover;
      graphics.draw(x, y, z, f, state.reduced ? 0 : now / 1000, rack - 2);
      tagRefs.current.forEach((tag, i) => {
        if (!tag) return;
        tag.style.left = `${50 + (50 * (i - 2 - x) * f) / z}%`;
        tag.style.top = `${50 + (50 * (y - 1.12) * aspect * f) / z}%`;
        tag.style.width = `${Math.min((0.95 / span) * 100, ((50 * f) / z) * 0.95)}%`;
        tag.style.opacity = `${Math.min(1, u * 2)}`;
      });
      if (state.focus !== target || u < 1) wake();
      else if (!state.reduced) timer = window.setTimeout(wake, 160);
    }

    function wake() {
      window.clearTimeout(timer);
      if (!raf && !state.flat && graphics && alive) raf = window.requestAnimationFrame(frame);
    }
    wakeRef.current = wake;

    function resize() {
      if (!root || !canvas) return;
      const width = root.clientWidth;
      const height = root.clientHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.6, 2200 / Math.max(width, 1));
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      wake();
    }

    function lost(event: Event) {
      event.preventDefault();
      setFailed(true);
    }

    const observer = new ResizeObserver(resize);
    observer.observe(root);
    document.addEventListener("visibilitychange", wake);
    canvas.addEventListener("webglcontextlost", lost);
    resize();

    createRoomGraphics(
      canvas,
      paths.slice(0, 5).map((path) => path.color),
      ATLAS,
    ).then(
      (scene) => {
        if (!alive) {
          scene.dispose();
          return;
        }
        graphics = scene;
        state.started = performance.now();
        setReady(true);
        wake();
      },
      () => {
        if (alive) setFailed(true);
      },
    );

    return () => {
      alive = false;
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      observer.disconnect();
      document.removeEventListener("visibilitychange", wake);
      canvas.removeEventListener("webglcontextlost", lost);
      graphics?.dispose();
      wakeRef.current = () => {};
    };
  }, [paths]);

  useEffect(() => {
    view.current.flat = flat;
    view.current.reduced = reduced;
    if (!flat) {
      view.current.started = performance.now();
      wakeRef.current();
    }
  }, [flat, reduced]);

  useEffect(() => {
    view.current.selected = open;
    const dialog = dialogRef.current;
    if (dialog) {
      if (open >= 0 && !dialog.open) dialog.showModal();
      if (open < 0 && dialog.open) dialog.close();
    }
    wakeRef.current();
  }, [open]);

  // Next keeps this page mounted but hidden after a link is followed. A modal dialog left open here
  // would make the next page ignore every click, so close it when the page is hidden.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    return () => dialog?.close();
  }, []);

  function hover(index: number) {
    view.current.hover = index;
    wakeRef.current();
  }

  function replay() {
    view.current.started = performance.now();
    wakeRef.current();
  }

  const selected = open >= 0 ? paths[open] : null;
  const hideRoomUi = !flat && open >= 0;

  return (
    <section ref={rootRef} aria-labelledby="paths-title" className={`sroom-root ${flat ? "sroom-list" : "sroom-room"} -mx-5 -mt-8 min-[760px]:-mx-8`}>
      <canvas ref={canvasRef} className="sroom-canvas" aria-hidden="true" />
      <div className="sroom-shade" aria-hidden="true" />

      <div className={`sroom-top ${hideRoomUi ? "sroom-hidden" : ""}`}>
        <h1 id="paths-title" className="enter text-[clamp(28px,5.4vh,56px)] leading-none font-bold tracking-[-0.05em]">
          Learning paths
        </h1>
        <p className="enter [--order:1] text-[clamp(13px,1.9vh,17px)] text-[#b1c2d9]">{failed ? "3D is unavailable on this device. Choose a path below." : "Select a rack to explore a path."}</p>
      </div>

      <div className={`sroom-racks ${hideRoomUi ? "sroom-hidden" : ""}`} role="list" aria-label="Learning paths">
        {paths.map((path, index) => (
          <div key={path.slug} role="listitem" className="contents">
            <button
              type="button"
              ref={(node) => {
                tagRefs.current[index] = node;
              }}
              className="sroom-rack"
              style={{ "--c": path.color } as CSSProperties}
              aria-haspopup="dialog"
              onClick={() => setOpen(index)}
              onMouseEnter={() => hover(index)}
              onMouseLeave={() => hover(-1)}
              onFocus={() => hover(index)}
              onBlur={() => hover(-1)}
            >
              <span className="sroom-tag">
                <span className="sroom-code">
                  {rackCode(index)}
                  <span aria-hidden="true">↗</span>
                </span>
                <span className="sroom-name">{path.title}</span>
                <span className="sroom-short" aria-hidden="true">
                  {path.shortTitle}
                </span>
                <span className="sroom-info">{path.description}</span>
                <span className="sroom-meta">
                  {path.phases.length} phases · {path.modules} modules
                </span>
              </span>
            </button>
          </div>
        ))}
      </div>

      {!flat && ready && !reduced ? (
        <div className={`sroom-bottom ${hideRoomUi ? "sroom-hidden" : ""}`}>
          <button type="button" className="sroom-replay" onClick={replay}>
            ↻ Replay entrance
          </button>
        </div>
      ) : null}

      <dialog
        ref={dialogRef}
        className="sroom-dialog"
        aria-labelledby="path-panel-title"
        style={selected ? ({ "--c": selected.color } as CSSProperties) : undefined}
        onClose={() => {
          const opener = tagRefs.current[open];
          setOpen(-1);
          opener?.focus();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialogRef.current?.close();
        }}
      >
        {selected ? <PathPanel path={selected} index={open} onClose={() => dialogRef.current?.close()} /> : null}
      </dialog>
    </section>
  );
}

function PathPanel({ path, index, onClose }: { path: RoomPath; index: number; onClose: () => void }) {
  const published = path.lessons === 0 ? 0 : Math.round((path.published / path.lessons) * 100);
  return (
    <article>
      <div className="flex items-start justify-between gap-4">
        <p className="font-mono text-[11px] font-semibold tracking-[0.16em] text-(--c) uppercase">
          Rack {rackCode(index)} / {path.title}
        </p>
        <button type="button" onClick={onClose} aria-label="Close details" className="-mt-1 -mr-1 rounded-lg p-1.5 text-[#b1c2d9] hover:bg-[#172b43] hover:text-white">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <h2 id="path-panel-title" className="mt-3 text-3xl leading-tight font-bold tracking-[-0.04em]">
        {path.title}
      </h2>
      <p className="mt-2 text-[15px] leading-relaxed text-[#b1c2d9]">{path.description}</p>

      <div className="mt-6 grid gap-x-10 gap-y-6 md:grid-cols-2">
        <div>
          <dl className="grid grid-cols-3 gap-2 text-center">
            {[
              [path.phases.length, "Phases"],
              [path.modules, "Modules"],
              [path.projectsLive, "Live projects"],
            ].map(([value, label]) => (
              <div key={label} className="flex flex-col rounded-xl border border-[#24364d] bg-[#081323] px-2 py-3">
                <dt className="order-last text-[11px] text-[#93a7bf]">{label}</dt>
                <dd className="text-xl font-bold">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-3">
            <div className="flex justify-between text-xs text-[#93a7bf]">
              <span>Lessons published</span>
              <span>
                {path.published} of {path.lessons}
              </span>
            </div>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[#233044]">
              <div className="h-full rounded-full bg-(--c)" style={{ width: `${published}%` }} />
            </div>
          </div>

          <h3 className="mt-6 text-sm font-semibold text-(--c)">Phases</h3>
          <ol className="mt-2 space-y-1.5">
            {path.phases.map((phase) => (
              <li key={phase.number} className="flex items-center gap-3 text-sm">
                <span className="w-4 shrink-0 font-mono text-xs text-[#93a7bf]">{phase.number}</span>
                <span className="min-w-0 flex-1 truncate">{phase.title}</span>
                {phase.free || EVERYTHING_FREE ? (
                  <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300 uppercase">Free</span>
                ) : (
                  <span className="flex items-center gap-1 text-[10px] font-semibold text-[#93a7bf] uppercase">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    Pro
                  </span>
                )}
              </li>
            ))}
          </ol>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-(--c)">Tools and skills</h3>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {path.tools.map((tool) => (
              <li key={tool} className="rounded-md border border-[#24364d] bg-[#081323] px-2 py-1 text-xs text-[#cbd8e8]">
                {tool}
              </li>
            ))}
          </ul>

          {path.firstProject ? (
            <>
              <h3 className="mt-6 text-sm font-semibold text-(--c)">Your first project</h3>
              <p className="mt-1 text-[15px] font-semibold">{path.firstProject.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-[#b1c2d9]">{path.firstProject.scenario}</p>
              <p className="mt-1 text-xs text-[#93a7bf]">Module 1: {path.firstProject.moduleTitle} · Free with an account</p>
            </>
          ) : null}

          {path.careers.length > 0 ? (
            <>
              <h3 className="mt-6 text-sm font-semibold text-(--c)">Career focus</h3>
              <p className="mt-1 text-sm text-[#cbd8e8]">{path.careers.join(" · ")}</p>
            </>
          ) : null}

          <Link
            href={path.href}
            className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl bg-(--c) px-4 py-3.5 text-sm font-bold text-[#061424] transition hover:bg-white"
          >
            Open {path.title}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
