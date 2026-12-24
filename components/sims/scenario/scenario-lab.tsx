"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Check, RotateCcw } from "lucide-react";
import { checkPart, createScenarioState, isComplete, isProjectComplete, setAnswer, solvedCount } from "@/lib/sims/scenario/engine";
import { parseScenario, scenarioOwnerId, scenarioStorageKey, serializeScenario } from "@/lib/sims/scenario/persistence";
import { shuffleOptions } from "@/lib/sims/scenario/shuffle";
import { findScenarioProject } from "@/lib/sims/scenario/projects";
import type { Answer, Choice, LabelPart, MultiPart, OrderPart, ScenarioPart, ScenarioState, SinglePart, TablePart } from "@/lib/sims/scenario/types";
import { lessonHref } from "@/lib/path/data";
import type { SimulatorProps } from "@/lib/sims/registry";
import { whenProgressReady, writeLocal } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

const selectClass =
  "h-9 min-w-0 rounded border border-[#8a8a8a] bg-white px-2 text-sm text-[#1b1b1b] outline-none focus-visible:ring-2 focus-visible:ring-[#0067c0] disabled:bg-[#f0f0f0]";

type PartProps<T extends ScenarioPart> = { seed: string; part: T; answer: Answer | undefined; locked: boolean; onChange: (answer: Answer) => void };

function SingleInput({ seed, part, answer, locked, onChange }: PartProps<SinglePart>) {
  return (
    <fieldset className="mt-2 space-y-1" disabled={locked}>
      <legend className="sr-only">{part.prompt}</legend>
      {shuffleOptions(part.options, `${seed}:${part.id}`).map((option) => (
        <label key={option.id} className="flex cursor-pointer items-start gap-2 rounded p-1 text-sm hover:bg-black/5">
          <input type="radio" name={part.id} value={option.id} checked={answer === option.id} onChange={() => onChange(option.id)} className="mt-1" />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

function MultiInput({ seed, part, answer, locked, onChange }: PartProps<MultiPart>) {
  const chosen = Array.isArray(answer) ? answer : [];
  return (
    <fieldset className="mt-2 space-y-1" disabled={locked}>
      <legend className="sr-only">{part.prompt}</legend>
      {shuffleOptions(part.options, `${seed}:${part.id}`).map((option) => (
        <label key={option.id} className="flex cursor-pointer items-start gap-2 rounded p-1 text-sm hover:bg-black/5">
          <input
            type="checkbox"
            checked={chosen.includes(option.id)}
            onChange={(event) => onChange(event.target.checked ? [...chosen, option.id] : chosen.filter((id) => id !== option.id))}
            className="mt-1"
          />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

function OrderInput({ part, answer, locked, onChange }: PartProps<OrderPart>) {
  const picked = Array.isArray(answer) ? answer : [];
  const slots = part.items.map((_, index) => picked[index] ?? "");
  return (
    <ol className="mt-2 space-y-2 text-sm">
      {slots.map((value, index) => (
        <li key={index} className="flex items-center gap-2">
          <label htmlFor={`${part.id}-step-${index}`} className="w-14 shrink-0 font-semibold">
            Step {index + 1}
          </label>
          <select
            id={`${part.id}-step-${index}`}
            disabled={locked}
            value={value}
            onChange={(event) => onChange(slots.map((current, slot) => (slot === index ? event.target.value : current)))}
            className={`${selectClass} flex-1`}
          >
            <option value="">Choose a step</option>
            {part.items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </li>
      ))}
    </ol>
  );
}

function ChoiceSelect({ id, label, options, value, locked, onChange }: { id: string; label: string; options: Choice[]; value: string; locked: boolean; onChange: (value: string) => void }) {
  return (
    <select id={id} aria-label={label} disabled={locked} value={value} onChange={(event) => onChange(event.target.value)} className={`${selectClass} w-full`}>
      <option value="">Choose…</option>
      {options.map((option) => (
        <option key={option.id} value={option.id}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

function TableInput({ part, answer, locked, onChange }: PartProps<TablePart>) {
  const map = answer && typeof answer === "object" && !Array.isArray(answer) ? answer : {};
  return (
    <table className="mt-2 w-full border-collapse text-sm">
      <caption className="sr-only">{part.prompt}</caption>
      <thead>
        <tr>
          {part.columns.map((column) => (
            <th key={column} scope="col" className="border-b border-[#c8c8c8] px-2 py-1 text-left text-xs">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {part.rows.map((row) => (
          <tr key={row.id}>
            <th scope="row" className="border-b border-[#e5e5e5] px-2 py-1 text-left font-semibold">
              {row.label}
            </th>
            {row.cells.map((cell) => (
              <td key={cell.id} className="border-b border-[#e5e5e5] px-2 py-1">
                <ChoiceSelect id={`${part.id}-${cell.id}`} label={`${cell.column} for ${row.label}`} options={part.options} value={map[cell.id] ?? ""} locked={locked} onChange={(value) => onChange({ ...map, [cell.id]: value })} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function LabelInput({ part, answer, locked, onChange }: PartProps<LabelPart>) {
  const map = answer && typeof answer === "object" && !Array.isArray(answer) ? answer : {};
  const { diagram } = part;
  const node = (id: string) => diagram.nodes.find((item) => item.id === id);
  return (
    <div className="mt-2">
      <svg viewBox="0 0 100 100" role="img" aria-label={`${diagram.title}. Spots ${diagram.spots.map((_, index) => index + 1).join(", ")} are marked for you to label.`} className="h-56 w-full max-w-md rounded border border-[#c8c8c8] bg-[#f7f9fc]">
        {diagram.links.map(([from, to]) => {
          const a = node(from);
          const b = node(to);
          return a && b ? <line key={`${from}-${to}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#5f6b7a" strokeWidth="0.8" /> : null;
        })}
        {diagram.nodes.map((item) => (
          <g key={item.id}>
            <rect x={item.x - 13} y={item.y - 6} width="26" height="12" rx="2" fill="#ffffff" stroke="#5f6b7a" strokeWidth="0.6" />
            <foreignObject x={item.x - 13} y={item.y - 6} width="26" height="12">
              <div style={{ fontSize: "3px", lineHeight: 1.15, textAlign: "center", color: "#1b1b1b", display: "flex", alignItems: "center", justifyContent: "center", height: "100%", padding: "0 1px" }}>{item.label}</div>
            </foreignObject>
          </g>
        ))}
        {diagram.spots.map((spot, index) => (
          <g key={spot.id}>
            <circle cx={spot.x} cy={spot.y} r="4.5" fill="#0067c0" />
            <text x={spot.x} y={spot.y + 1.8} textAnchor="middle" fontSize="5.5" fontWeight="700" fill="#ffffff">
              {index + 1}
            </text>
          </g>
        ))}
      </svg>
      <ul className="mt-2 space-y-2 text-sm">
        {diagram.spots.map((spot, index) => (
          <li key={spot.id} className="flex items-center gap-2">
            <label htmlFor={`${part.id}-${spot.id}`} className="w-16 shrink-0 font-semibold">
              Spot {index + 1}
            </label>
            <ChoiceSelect id={`${part.id}-${spot.id}`} label={`Label for spot ${index + 1}`} options={part.options} value={map[spot.id] ?? ""} locked={locked} onChange={(value) => onChange({ ...map, [spot.id]: value })} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function PartInput(props: PartProps<ScenarioPart>) {
  const { part } = props;
  switch (part.kind) {
    case "single":
      return <SingleInput {...props} part={part} />;
    case "multi":
      return <MultiInput {...props} part={part} />;
    case "order":
      return <OrderInput {...props} part={part} />;
    case "table":
      return <TableInput {...props} part={part} />;
    case "label":
      return <LabelInput {...props} part={part} />;
  }
}

const KIND_HINT: Record<ScenarioPart["kind"], string> = {
  single: "Choose one answer.",
  multi: "Choose every answer that applies.",
  order: "Put the steps in order.",
  table: "Pick a value for each cell.",
  label: "Pick a label for each numbered spot.",
};

/** The screen of a scenario lab: the ticket and its evidence beside the parts the learner completes. */
export function ScenarioLab({ path, module, project: projectSlug, title, eyebrow, backHref }: SimulatorProps) {
  const project = useMemo(() => findScenarioProject(path, module, projectSlug), [path, module, projectSlug]);
  const [state, setState] = useState<ScenarioState>(() => createScenarioState());
  const [ready, setReady] = useState(false);
  const owner = useRef("guest");
  const [seed, setSeed] = useState("guest");

  useEffect(() => {
    let cancelled = false;
    // Wait for account sync so the latest saved lab loads, not an older copy from this browser.
    void whenProgressReady().then(() => {
      if (cancelled) return;
      owner.current = scenarioOwnerId();
      setSeed(owner.current);
      let saved: ScenarioState | null = null;
      try {
        saved = parseScenario(localStorage.getItem(scenarioStorageKey(owner.current, path, projectSlug)));
      } catch {
        saved = null;
      }
      // Loading the saved lab happens once, after the page is in the browser.
      if (saved) setState(saved);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [path, projectSlug]);

  useEffect(() => {
    if (!ready) return;
    // Saving is best effort; the lab still works without it.
    writeLocal(scenarioStorageKey(owner.current, path, projectSlug), serializeScenario(state));
  }, [state, ready, path, projectSlug]);

  if (!project) return null;
  const done = solvedCount(project, state);
  const complete = isProjectComplete(project, state);

  function reset() {
    if (!window.confirm("Start this lab again? Your answers will be cleared.")) return;
    setState(createScenarioState());
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#f3f4f6] text-[#1b1b1b]">
      {ready ? <RecordTasks project={projectSlug} done={done} total={project.parts.length} complete={complete} /> : null}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-white/15 bg-[#171a21] px-4 py-2 text-[#e6e6e6]">
        <Link href={backHref} className="text-sm text-[#9ecbff] underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[#9ecbff]">
          Back to path
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-[#b4bac6]">{eyebrow}</p>
          <h1 className="truncate text-sm font-semibold">{title}</h1>
        </div>
        <p className="text-xs text-[#b4bac6]">HackLynx scenario lab · not affiliated with any vendor</p>
        <button type="button" onClick={reset} className="inline-flex h-8 items-center gap-1 rounded border border-white/25 px-2 text-xs outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#9ecbff]">
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Start again
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <aside aria-label="Ticket and evidence" className="max-h-[40vh] shrink-0 overflow-auto border-b border-[#d0d0d0] bg-white px-4 py-3 text-sm md:max-h-none md:w-96 md:border-b-0 md:border-r">
          <p className="text-[11px] font-semibold tracking-[0.08em] text-[#5f5f5f]">TICKET</p>
          <p className="text-sm font-semibold">
            {project.ticket.id} · {done} of {project.parts.length} parts correct
          </p>
          <h2 className="mt-2 text-base font-semibold">{project.ticket.title}</h2>
          <p className="mt-1 text-xs text-[#3f3f46]">
            {project.ticket.priority} priority · {project.ticket.from}
          </p>
          <blockquote className="mt-2">{project.ticket.request}</blockquote>
          <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">REQUIREMENTS</h3>
          <ul className="mt-1 list-disc space-y-1 pl-4">
            {project.ticket.requirements.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <h3 className="mt-4 text-xs font-semibold tracking-[0.06em] text-[#5f5f5f]">EVIDENCE</h3>
          {project.evidence.map((item) => (
            <figure key={item.id} className="mt-2">
              <figcaption className="text-xs font-semibold">{item.title}</figcaption>
              {item.kind === "table" ? (
                <table className="mt-1 w-full border-collapse text-xs">
                  <tbody>
                    {item.body.split("\n").map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        {row.split(" | ").map((cell, cellIndex) =>
                          rowIndex === 0 ? (
                            <th key={cellIndex} scope="col" className="border border-[#c8c8c8] bg-[#f0f0f0] px-1.5 py-1 text-left">
                              {cell}
                            </th>
                          ) : (
                            <td key={cellIndex} className="border border-[#c8c8c8] px-1.5 py-1">
                              {cell}
                            </td>
                          ),
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <pre className={`mt-1 whitespace-pre-wrap break-words rounded border border-[#c8c8c8] p-2 text-xs ${item.kind === "log" ? "bg-[#0f1115] font-mono text-[#e6e6e6]" : "bg-[#fafafa]"}`}>{item.body}</pre>
              )}
            </figure>
          ))}
        </aside>
        <main className="min-h-0 flex-1 overflow-auto px-4 py-3">
          <div className="mx-auto max-w-3xl space-y-4">
            {project.parts.map((part, index) => {
              const solved = Boolean(state.solved[part.id]);
              const answer = state.answers[part.id];
              return (
                <section key={part.id} aria-labelledby={`part-${part.id}`} className="rounded border border-[#d0d0d0] bg-white p-3">
                  <h2 id={`part-${part.id}`} className="flex items-start gap-2 text-sm font-semibold">
                    <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-xs ${solved ? "bg-[#107c10] text-white" : "border border-[#5f5f5f]"}`} aria-hidden="true">
                      {solved ? <Check className="h-3 w-3" /> : index + 1}
                    </span>
                    <span>
                      <span className="sr-only">{solved ? "Correct. " : "Not yet correct. "}Part {index + 1}. </span>
                      {part.prompt}
                    </span>
                  </h2>
                  <p className="ml-7 mt-0.5 text-xs text-[#3f3f46]">{KIND_HINT[part.kind]}</p>
                  <div className="ml-7">
                    <PartInput seed={seed} part={part} answer={answer} locked={solved} onChange={(next) => setState((previous) => setAnswer(previous, part.id, next))} />
                    {!solved ? (
                      <div className="mt-3 flex items-center gap-3">
                        <button
                          type="button"
                          disabled={!isComplete(part, answer)}
                          onClick={() => setState((previous) => checkPart(project, previous, part.id))}
                          className="h-8 rounded bg-[#0067c0] px-3 text-sm font-semibold text-white outline-none hover:bg-[#005a9e] focus-visible:ring-2 focus-visible:ring-[#0067c0] disabled:cursor-default disabled:bg-[#6b6b6b]"
                        >
                          Check answer
                        </button>
                        {state.wrong[part.id] ? (
                          <p role="status" className="text-sm font-semibold text-[#a4262c]">
                            Not quite. Review the evidence and{" "}
                            <a className="underline" href={lessonHref(path, projectSlug, `lesson-${part.lesson}`)} target="_blank" rel="noreferrer">
                              lesson {part.lesson}
                            </a>
                            , then try again.
                          </p>
                        ) : null}
                      </div>
                    ) : (
                      <p role="status" className="mt-3 rounded bg-[#e9f5e9] p-2 text-sm text-[#0b4f0b]">
                        <span className="font-semibold">Correct. </span>
                        {part.explanation}
                      </p>
                    )}
                  </div>
                </section>
              );
            })}
            {complete ? (
              <p role="status" className="rounded bg-[#e9f5e9] p-3 text-sm font-semibold text-[#0b4f0b]">
                All {project.parts.length} parts are correct. Nice work.
              </p>
            ) : (
              <p className="text-xs text-[#3f3f46]">
                {done} of {project.parts.length} parts correct. The project is complete when every part is correct.
              </p>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
