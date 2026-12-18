import Link from "next/link";
import type { ProjectState } from "@/lib/path/progress";
import { projectStatusLabel } from "@/lib/path/progress";
import type { CatalogProject } from "@/lib/projects/catalog";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const shell = "flex h-full flex-col rounded-xl border border-line bg-surface p-5";

function actionLabel(state: ProjectState) {
  if (state === "completed") return "View results";
  if (state === "in-progress") return "Continue";
  return "Start project";
}

function badgeClass(state: ProjectState) {
  if (state === "completed") return "bg-complete text-success-text";
  if (state === "in-progress") return "bg-accent/15 text-accent";
  return "bg-raised text-muted";
}

export function ProjectCard({
  project,
  progress,
  loaded,
  showDetails,
}: {
  project: CatalogProject;
  progress: ProjectState | null;
  loaded: boolean;
  showDetails: boolean;
}) {
  const coming = project.status === "coming-soon";
  const state = progress ?? "not-started";
  const body = (
    <>
      <p className="text-xs font-medium text-muted">
        {project.pathTitle} · Phase {project.phaseNumber}
      </p>
      <p className="mt-2 text-sm text-muted">
        Module {project.moduleNumber}: {project.moduleTitle}
      </p>
      <h2 className="mt-2 text-base font-semibold text-foreground">{project.title}</h2>
      {showDetails ? <p className="mt-2 line-clamp-3 min-h-[3.75rem] text-sm leading-5 text-muted">{project.scenario}</p> : null}
      <p className="mt-3 text-xs text-muted">{project.lessonCount} lessons</p>
      <div className="mt-auto flex items-center justify-between gap-3 pt-4">
        {coming ? (
          <span className="inline-flex items-center rounded-md bg-warning/10 px-2 py-0.5 text-xs font-medium text-warning-text">Coming soon</span>
        ) : loaded ? (
          <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${badgeClass(state)}`}>{projectStatusLabel(state)}</span>
        ) : (
          <span className="inline-block h-5 w-24 animate-pulse rounded-md bg-raised motion-reduce:animate-none" aria-hidden="true" />
        )}
        {coming ? null : loaded ? (
          <span className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-3 text-sm font-semibold text-on-accent">{actionLabel(state)}</span>
        ) : (
          <span className="inline-block h-10 w-28 animate-pulse rounded-lg bg-raised motion-reduce:animate-none" aria-hidden="true" />
        )}
      </div>
    </>
  );

  if (!project.href) {
    return (
      <article className={shell}>
        {body}
      </article>
    );
  }

  return (
    <Link href={project.href} className={`${shell} motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:-translate-y-0.5 motion-reduce:transition-none ${focusRing}`} aria-busy={!loaded}>
      {body}
      {loaded ? null : <span className="sr-only">Loading project status</span>}
    </Link>
  );
}
