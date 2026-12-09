import Link from "next/link";
import { projectHref, type Project } from "@/lib/path/data";
import { projectAction, projectStatusLabel, type ProjectState } from "@/lib/path/progress";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const cardClass = "rounded-xl bg-surface p-5";

export function AvailableCard({ project, moduleNumber, status }: { project: Project; moduleNumber: number; status: ProjectState }) {
  return (
    <div className={cardClass}>
      <p className="text-xs font-medium tracking-[0.08em] text-muted uppercase">Available now</p>
      <p className="mt-3 text-base font-semibold text-foreground">{project.title}</p>
      <p className="mt-1 text-sm text-muted">Module {moduleNumber}</p>
      <p className="mt-3 text-sm text-muted">{projectStatusLabel(status)}</p>
      <Link
        href={projectHref(project.slug)}
        className={`mt-4 inline-flex h-10 w-full items-center justify-center rounded-lg bg-primary text-sm font-semibold text-on-accent hover:bg-primary-hover ${focusRing}`}
      >
        {projectAction(status)}
      </Link>
    </div>
  );
}

export function PathNote({ modules, phases }: { modules: number; phases: number }) {
  return (
    <div className={cardClass}>
      <p className="text-sm text-foreground">
        Path: {modules} modules across {phases} phases. More modules are released regularly.
      </p>
    </div>
  );
}

export function PathSidePanel({
  project,
  moduleNumber,
  status,
  modules,
  phases,
}: {
  project: Project;
  moduleNumber: number;
  status: ProjectState;
  modules: number;
  phases: number;
}) {
  return (
    <aside
      aria-label="Your path"
      className="hidden w-[320px] shrink-0 flex-col gap-4 self-start min-[1280px]:sticky min-[1280px]:top-[calc(4rem+1px)] min-[1280px]:flex"
    >
      <AvailableCard project={project} moduleNumber={moduleNumber} status={status} />
      <PathNote modules={modules} phases={phases} />
    </aside>
  );
}
