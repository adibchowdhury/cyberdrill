"use client";

import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { lessonButton, lessonFocus, lessonTitle } from "./styles";

export type StepNode = {
  id: string;
  label: string;
  kind?: "box" | "line";
};

export type StepFrame = {
  caption: string;
  highlight: string[];
  marker: string;
};

export function StepThrough({
  title,
  nodes,
  steps,
  markerLabel = "Request",
}: {
  title: string;
  nodes: StepNode[];
  steps: StepFrame[];
  markerLabel?: string;
}) {
  const [index, setIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const [dotY, setDotY] = useState(0);
  const frame = steps[index];

  useLayoutEffect(() => {
    const container = containerRef.current;
    const target = frame ? nodeRefs.current.get(frame.marker) : undefined;
    if (!container || !target) return;
    const place = () => {
      const containerBox = container.getBoundingClientRect();
      const targetBox = target.getBoundingClientRect();
      setDotY(targetBox.top - containerBox.top + targetBox.height / 2);
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(container);
    return () => observer.disconnect();
  }, [frame]);

  if (!frame) return null;
  const atStart = index === 0;
  const atEnd = index === steps.length - 1;

  function move(nextIndex: number) {
    setIndex(Math.min(steps.length - 1, Math.max(0, nextIndex)));
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    event.stopPropagation();
    move(index + (event.key === "ArrowRight" ? 1 : -1));
  }

  return (
    <section className={`rounded-xl border border-line bg-surface p-4 min-[760px]:p-5 ${lessonFocus}`} tabIndex={0} onKeyDown={onKeyDown} aria-label={title}>
      <h2 className={lessonTitle}>{title}</h2>
      <div ref={containerRef} className="relative mt-4 pl-24">
        <div className="absolute top-2 bottom-2 left-3 w-px bg-line" aria-hidden="true" />
        <div
          className="absolute left-5 z-10 -translate-y-1/2 rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-on-accent transition-[top] duration-500 motion-reduce:transition-none"
          style={{ top: dotY }}
        >
          {markerLabel}
        </div>
        <div className="space-y-3">
          {nodes.map((node) => {
            const active = frame.highlight.includes(node.id);
            if (node.kind === "line") {
              return (
                <div
                  key={node.id}
                  ref={(element) => {
                    if (element) nodeRefs.current.set(node.id, element);
                    else nodeRefs.current.delete(node.id);
                  }}
                  className={`border-t border-dashed py-2 text-center text-xs font-medium tracking-wide uppercase ${active ? "border-accent text-accent" : "border-line text-muted"}`}
                >
                  {node.label}
                </div>
              );
            }
            return (
              <div
                key={node.id}
                ref={(element) => {
                  if (element) nodeRefs.current.set(node.id, element);
                  else nodeRefs.current.delete(node.id);
                }}
                className={`mx-auto flex min-h-14 max-w-xs items-center justify-center rounded-lg border px-3 py-2 text-sm font-medium ${
                  active ? "border-accent bg-selected text-foreground" : "border-line bg-background text-muted"
                }`}
              >
                {node.label}
              </div>
            );
          })}
        </div>
      </div>
      <p className="mt-4 text-sm leading-6 text-foreground" aria-live="polite">
        {frame.caption}
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <button type="button" className={lessonButton} onClick={() => move(index - 1)} disabled={atStart}>
          Back
        </button>
        <ol className="flex items-center gap-2" aria-label="Steps">
          {steps.map((step, stepIndex) => (
            <li key={step.caption}>
              <button
                type="button"
                className={`inline-flex size-11 items-center justify-center rounded-full ${lessonFocus}`}
                aria-label={`Step ${stepIndex + 1}: ${step.caption}`}
                aria-current={stepIndex === index ? "step" : undefined}
                onClick={() => move(stepIndex)}
              >
                <span className={`size-2.5 rounded-full ${stepIndex === index ? "bg-accent" : "bg-line"}`} />
              </button>
            </li>
          ))}
        </ol>
        <button type="button" className={lessonButton} onClick={() => move(index + 1)} disabled={atEnd}>
          Next
        </button>
      </div>
    </section>
  );
}
