"use client";

import { Check, Circle } from "lucide-react";
import Link from "next/link";
import { lessonHref } from "@/lib/path/data";
import type { CloudProject } from "@/lib/sims/cloud/projects/types";
import type { CloudState } from "@/lib/sims/cloud/types";
import { Mascot } from "@/components/brand/mascot";

export function CloudTicket({ project, state, path }: { project: CloudProject; state: CloudState; path: string }) {
  const results = project.tasks.map((task) => task.check(state));
  const done = results.filter(Boolean).length;
  const complete = done === project.tasks.length;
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
                </span>
              </li>
            ))}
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
