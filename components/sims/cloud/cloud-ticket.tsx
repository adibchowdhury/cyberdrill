"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Check, Circle } from "lucide-react";
import { orderedProgress } from "@/lib/sims/cloud/task-order";
import Link from "next/link";
import { lessonHref } from "@/lib/path/data";
import type { CloudProject } from "@/lib/sims/cloud/projects/types";
import type { CloudState } from "@/lib/sims/cloud/types";
import { Mascot } from "@/components/brand/mascot";
import { RecordTasks } from "@/components/path/record-tasks";

/** How long the learner can go without doing anything before the lynx offers a hint. */
export const HINT_AFTER_MS = 75_000;

export function CloudTicket({ project, state, path }: { project: CloudProject; state: CloudState; path: string }) {
  const progress = orderedProgress(project, state);
  const results = progress.done;
  const done = results.filter(Boolean).length;
  const complete = progress.complete;
  const nextIndex = progress.current;
  const next = nextIndex >= 0 ? project.tasks[nextIndex] : null;
  const notes = project.tasks.map((task, index) => (index === nextIndex ? task.note?.(state) ?? null : null));
  // The lynx offers a hint when nothing has changed for a while. Any command or portal action resets the wait.
  const activity = `${state.history.length}:${done}:${state.notifications.length}:${state.activity.length}`;
  const [stuck, setStuck] = useState<string | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setStuck(activity), HINT_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [activity]);
  const showHint = stuck === activity && next?.hint;

  return (
    <aside aria-label="Ticket" className="flex w-full flex-col overflow-hidden rounded-xl bg-white text-[#1b1b1b] shadow-[0_16px_48px_rgba(0,0,0,0.28)]">
      <RecordTasks project={project.slug} done={done} total={project.tasks.length} complete={complete} />
      <div className="border-b border-[#e1e1e1] bg-[#f3f6fb] px-4 py-3">
        <p className="text-xs font-semibold text-[#005a9e]">
          {project.ticket.id} · {project.ticket.priority}
        </p>
        <h2 className="mt-0.5 text-base font-semibold">{project.ticket.title}</h2>
        <p className="mt-1 text-xs text-[#4a4a4a]">From {project.ticket.from}</p>
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {complete ? "Project complete. Every task is done." : next ? `${done} of ${project.tasks.length} tasks done. Current task: ${next.title}` : ""}
      </p>
      {showHint ? (
          <div role="note" aria-label="Hint from the lynx" className="m-3 flex items-start gap-2 rounded border border-[#c7e0f4] bg-[#eff6fc] p-2 text-xs text-[#1b2a3a]">
          <Mascot mood="puzzled" size={36} />
          <p><strong>Stuck?</strong> {next?.hint}</p>
        </div>
      ) : null}
      <div className="space-y-4 px-4 py-3 text-sm">
        <p>{project.ticket.request}</p>
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[#4a4a4a]">Requirements</h3>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {project.ticket.requirements.map((requirement) => (
              <li key={requirement}>{requirement}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[#4a4a4a]">
            Tasks ({done} of {project.tasks.length})
          </h3>
          <ul className="mt-1 space-y-1.5">
            {project.tasks.map((task, index) => {
              const current = index === nextIndex;
              const locked = !results[index] && !current;
              return (
                <li key={task.id} aria-current={current ? "step" : undefined} className={`flex items-start gap-2 rounded px-2 py-1.5 ${current ? "border border-[#0078d4] bg-[#eff6fc]" : locked ? "text-[#8a8886]" : ""}`}>
                  {results[index] ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#107c10]" aria-hidden="true" /> : current ? <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-[#005a9e]" aria-hidden="true" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[#8a8886]" aria-hidden="true" />}
                  <span>
                    <span className="sr-only">{results[index] ? "Done: " : current ? "Current task: " : "Not started: "}</span>
                    {current && done === 0 && state.history.length === 0 ? <span className="mb-0.5 block text-xs font-semibold text-[#005a9e]">Start here: use the terminal at the bottom of the screen.</span> : null}
                    {task.title}{" "}
                    <Link className="text-xs text-[#005a9e] underline" href={lessonHref(path, project.slug, task.lessonSlug)}>
                      Review lesson {task.lessonSlug.replace("lesson-", "")}
                    </Link>
                    {notes[index] ? <span role="note" className="mt-1 block rounded bg-[#fff4ce] px-2 py-1 text-xs text-[#5c3b00]">{notes[index]}</span> : null}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
        <p role="status" className={complete ? "flex items-center gap-3 rounded bg-[#dff6dd] px-3 py-2 font-semibold text-[#0b5a0b]" : "text-xs text-[#4a4a4a]"}>
          {complete ? <Mascot mood="celebrate" size={40} /> : null}
          <span>{complete ? "Project complete. Every task is done." : "Tasks tick off when your work in the simulation matches what the ticket asks for."}</span>
        </p>
      </div>
    </aside>
  );
}
