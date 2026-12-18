"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { CSSProperties } from "react";
import type { Showcase, ShowcaseLine } from "@/lib/path/showcase";

/** The screen is laid out at the home hero's 1280×800 and scaled to fit, so every sample is the same size. */
const BASE = { width: 1280, height: 800 };
const LEAD_MS = 700;
const CHAR_MS = 30;
const MAX_TYPE_MS = 1700;
const OUTPUT_MS = 320;
const GAP_MS = 650;
const HOLD_MS = 3400;
const TICK_MS = 40;

type Timed = { start: number; typed: number; perChar: number; shown: number };

function timeline(item: Showcase) {
  let at = LEAD_MS;
  const steps: Timed[] = item.steps.map((step) => {
    const perChar = Math.min(CHAR_MS, MAX_TYPE_MS / Math.max(step.command.length, 1));
    const typed = at + step.command.length * perChar;
    const shown = typed + OUTPUT_MS;
    const timed = { start: at, typed, perChar, shown };
    at = shown + GAP_MS;
    return timed;
  });
  return { steps, total: at + HOLD_MS };
}

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function lineText(line: ShowcaseLine) {
  return typeof line === "string" ? line : line.text;
}

function lineTone(line: ShowcaseLine) {
  return typeof line === "string" ? undefined : line.tone;
}

export function ShowcaseScreen({ item }: { item: Showcase }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [inView, setInView] = useState(false);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const reduced = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
  const plan = useMemo(() => timeline(item), [item]);
  const playing = inView && !paused && !reduced;

  useEffect(() => {
    const node = slotRef.current;
    if (!node) return;
    const measure = () => setScale(node.clientWidth / BASE.width);
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const node = frameRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.35 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setElapsed((value) => (value + TICK_MS) % plan.total), TICK_MS);
    return () => window.clearInterval(timer);
  }, [playing, plan.total]);

  // With reduced motion the finished screen is shown, still.
  const t = reduced ? plan.total - 1 : elapsed;
  const done = new Set<number>();
  item.steps.forEach((step, index) => {
    if (step.completes !== undefined && t >= plan.steps[index].shown) done.add(step.completes);
  });
  const progress = done.size / item.ticket.tasks.length;

  return (
    <figure className="sshow-frame" style={{ "--c": item.color } as CSSProperties}>
      <div ref={frameRef}>
        <div className="sshow-glow" aria-hidden="true" />
        <div className="hero-bezel">
          <div ref={slotRef} className="hero-screen" aria-hidden="true">
            {scale > 0 ? (
              <div className={`sshow-desktop sshow-${item.window.kind}`} style={{ width: BASE.width, height: BASE.height, transform: `scale(${scale})` }}>
                <div className="sshow-window">
                  <div className="sshow-titlebar">
                    <span className="sshow-app-dot" />
                    {item.window.title}
                    <span className="sshow-controls">
                      <i />
                      <i />
                      <i />
                    </span>
                  </div>
                  <div className="sshow-body">
                    <div>
                      {item.window.banner.map((line, index) => (
                        <p key={`banner-${index}`} className="sshow-muted">
                          {line || " "}
                        </p>
                      ))}
                      {item.window.banner.length > 0 ? <p> </p> : null}
                      {item.steps.map((step, index) => {
                        const timed = plan.steps[index];
                        if (t < timed.start) return null;
                        const chars = Math.min(step.command.length, Math.floor((t - timed.start) / timed.perChar));
                        const typing = t < timed.typed;
                        return (
                          <div key={index} className="sshow-step">
                            <p>
                              <span className="sshow-prompt">{step.prompt}</span> {step.command.slice(0, chars)}
                              {typing ? <span className="sshow-caret" /> : null}
                            </p>
                            {t >= timed.shown
                              ? step.output?.map((line, lineIndex) => (
                                  <p key={lineIndex} className={lineTone(line) ? `sshow-${lineTone(line)}` : undefined}>
                                    {lineText(line) || " "}
                                  </p>
                                ))
                              : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
                <aside className="sshow-ticket">
                  <div className="sshow-ticket-head">
                    <div>
                      <p className="sshow-ticket-label">Ticket</p>
                      <p className="sshow-ticket-id">{item.ticket.id}</p>
                    </div>
                    <span className={progress === 1 ? "sshow-badge sshow-badge-done" : "sshow-badge"}>{progress === 1 ? "Resolved" : "Assigned"}</span>
                  </div>
                  <p className="sshow-ticket-title">{item.ticket.title}</p>
                  {item.ticket.summary.map((line) => (
                    <p key={line} className="sshow-ticket-summary">
                      {line}
                    </p>
                  ))}
                  <p className="sshow-ticket-label sshow-tasks-label">Tasks</p>
                  <ul>
                    {item.ticket.tasks.map((task, index) => (
                      <li key={task} className={done.has(index) ? "sshow-task-done" : undefined}>
                        <span className="sshow-check" />
                        {task}
                      </li>
                    ))}
                  </ul>
                  <div className="sshow-progress">
                    <span style={{ width: `${progress * 100}%` }} />
                  </div>
                  <p className="sshow-count">
                    {done.size} of {item.ticket.tasks.length} tasks
                  </p>
                  <span className={progress === 1 ? "sshow-submit sshow-submit-ready" : "sshow-submit"}>Submit project</span>
                </aside>
              </div>
            ) : null}
          </div>
        </div>
        <div className="hero-stand" aria-hidden="true" />
        <div className="hero-stand-foot" aria-hidden="true" />
      </div>
      {reduced ? null : (
        <button type="button" aria-pressed={paused} onClick={() => setPaused((value) => !value)} className="sshow-pause">
          {paused ? <Play className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" /> : <Pause className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
          {paused ? "Play demo animation" : "Pause demo animation"}
        </button>
      )}
      <figcaption className="sr-only">
        Animated demo of ticket {item.ticket.id}, {item.ticket.title}: commands run in {item.window.title} while the tasks {item.ticket.tasks.join(", ")} are checked off.
      </figcaption>
    </figure>
  );
}
