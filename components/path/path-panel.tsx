import { EVERYTHING_FREE } from "@/lib/access-rules";
import Link from "next/link";
import { ArrowRight, Lock, X } from "lucide-react";
import type { RoomPath } from "@/lib/path/room";

/** A path's curriculum at a glance, in the dialog on /path. */
export function PathPanel({ path, onClose }: { path: RoomPath; onClose: () => void }) {
  const published = path.lessons === 0 ? 0 : Math.round((path.published / path.lessons) * 100);
  return (
    <article>
      <div className="flex items-start justify-between gap-4">
        <h2 id="path-panel-title" className="text-3xl leading-tight font-bold tracking-[-0.04em]">
          {path.title}
        </h2>
        <button type="button" onClick={onClose} aria-label="Close details" className="-mt-1 -mr-1 rounded-lg p-1.5 text-[#b1c2d9] hover:bg-[#172b43] hover:text-white">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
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
            className="btn btn-tint mt-7 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-sm font-bold"
          >
            Open {path.title}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
