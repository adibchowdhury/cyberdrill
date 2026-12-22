"use client";

import { useEffect, useState } from "react";
import { Check, Circle, Download } from "lucide-react";
import { buildReport } from "@/lib/sims/cloud/map";
import Link from "next/link";
import { lessonHref } from "@/lib/path/data";
import type { CloudProject } from "@/lib/sims/cloud/projects/types";
import type { CloudState } from "@/lib/sims/cloud/types";
import { Mascot } from "@/components/brand/mascot";

/** How long the learner can go without doing anything before the lynx offers a hint. */
export const HINT_AFTER_MS = 75_000;

export function CloudTicket({ project, state, path }: { project: CloudProject; state: CloudState; path: string }) {
  const results = project.tasks.map((task) => task.check(state));
  const done = results.filter(Boolean).length;
  const complete = done === project.tasks.length;
  const nextIndex = results.findIndex((result) => !result);
  const next = nextIndex >= 0 ? project.tasks[nextIndex] : null;
  const notes = project.tasks.map((task, index) => (results[index] ? null : task.note?.(state) ?? null));
  // The lynx offers a hint when nothing has changed for a while. Any command or portal action resets the wait.
  const activity = `${state.history.length}:${done}:${state.notifications.length}:${state.activity.length}`;
  const [stuck, setStuck] = useState<string | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setStuck(activity), HINT_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [activity]);
  const showHint = stuck === activity && next?.hint;

  function downloadReport() {
    if (!project.map) return;
    const text = buildReport({
      title: project.ticket.title,
      ticketId: project.ticket.id,
      from: project.ticket.from,
      before: project.create(),
      after: state,
      tasks: project.tasks.map((task, index) => ({ title: task.title, done: results[index] })),
      subscriptionIds: project.map.subscriptions,
    });
    const url = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${project.slug}-report.md`;
    link.click();
    URL.revokeObjectURL(url);
  }
  return (
    <aside aria-label="Ticket" className="flex max-h-full w-full flex-col overflow-auto bg-white text-[#1b1b1b]">
      <div className="border-b border-[#e1e1e1] bg-[#f3f6fb] px-4 py-3">
        <p className="text-xs font-semibold text-[#005a9e]">
          {project.ticket.id} · {project.ticket.priority}
        </p>
        <h2 className="mt-0.5 text-base font-semibold">{project.ticket.title}</h2>
        <p className="mt-1 text-xs text-[#4a4a4a]">From {project.ticket.from}</p>
      </div>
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
            {project.tasks.map((task, index) => (
              <li key={task.id} className="flex items-start gap-2">
                {results[index] ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#107c10]" aria-hidden="true" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[#8a8a8a]" aria-hidden="true" />}
                <span>
                  <span className="sr-only">{results[index] ? "Done: " : "To do: "}</span>
                  {task.title}{" "}
                  <Link className="text-xs text-[#005a9e] underline" href={lessonHref(path, project.slug, task.lessonSlug)}>
                    Lesson
                  </Link>
                  {notes[index] ? <span role="note" className="mt-1 block rounded bg-[#fff4ce] px-2 py-1 text-xs text-[#5c3b00]">{notes[index]}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        </div>
        {showHint ? (
          <div role="note" aria-label="Hint from the lynx" className="flex items-start gap-2 rounded border border-[#c7e0f4] bg-[#eff6fc] p-2 text-xs text-[#1b2a3a]">
            <Mascot mood="puzzled" size={36} />
            <p><strong>Stuck?</strong> {next?.hint}</p>
          </div>
        ) : null}
        {complete && project.map ? (
          <button type="button" onClick={downloadReport} className="inline-flex h-8 items-center gap-1.5 rounded border border-[#005a9e] bg-[#005a9e] px-3 text-sm font-semibold text-white outline-none hover:bg-[#004578] focus-visible:ring-2 focus-visible:ring-[#0078d4]">
            <Download className="h-4 w-4" aria-hidden="true" />
            Download the board report
          </button>
        ) : null}
        <p role="status" className={complete ? "flex items-center gap-3 rounded bg-[#dff6dd] px-3 py-2 font-semibold text-[#0b5a0b]" : "text-xs text-[#4a4a4a]"}>
          {complete ? <Mascot mood="celebrate" size={40} /> : null}
          <span>{complete ? "Project complete. Every task is done." : "Tasks tick off when your work in the simulation matches what the ticket asks for."}</span>
        </p>
      </div>
    </aside>
  );
}
