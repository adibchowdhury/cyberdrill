import { ArrowRight, CircleCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { CatalogProject } from "@/lib/projects/catalog";
import { projectStatus, type ProjectRecords, type ProjectStatus } from "@/lib/projects/query";

const action: Record<ProjectStatus, string> = { "not-started": "Start project", "in-progress": "Resume project", completed: "Open project" };

function Progress({ project, records }: { project: CatalogProject; records: ProjectRecords }) {
  const status = projectStatus(project, records);
  const count = records.tasks[project.slug];
  if (status === "completed") {
    const at = records.progress.projectCompleted[project.slug];
    return (
      <p className="flex items-center gap-2.5 text-success-text">
        <CircleCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
        Completed{at ? ` on ${new Date(at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}` : ""}
      </p>
    );
  }
  if (status === "in-progress" && count) {
    const percent = Math.floor((count.done / count.total) * 100);
    const label = `${count.done} of ${count.total} ${count.total === 1 ? "task" : "tasks"} complete`;
    return (
      <>
        <p className="flex justify-between gap-4">
          <span>{label}</span>
          <span className="tabular-nums">{percent}%</span>
        </p>
        <div className="mt-2.5 h-3 overflow-hidden rounded-full bg-[#263145]" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <div className="h-full rounded-full bg-[#2f8bff]" style={{ width: `${percent}%` }} />
        </div>
      </>
    );
  }
  return (
    <p className="text-muted">
      {status === "in-progress" ? "In progress  ·  " : ""}Module {project.moduleNumber}: {project.moduleTitle}
    </p>
  );
}

/** What a project is about, how far the learner is, and the way in. `inline` sits inside its row in the list, on small screens. */
export function ProjectDetail({ project, records, inline = false }: { project: CatalogProject; records: ProjectRecords; inline?: boolean }) {
  const status = projectStatus(project, records);
  return (
    <div className={inline ? "" : "projects-detail"}>
      <Image src={`/path/office-${project.pathSlug}.webp`} alt="" width={2000} height={800} unoptimized loading="eager" className={`w-full object-cover ${inline ? "aspect-[5/2] rounded-lg" : "aspect-[5/2] border-b border-[#2b3a55]"}`} />
      <div className={inline ? "pt-4" : "p-5 xl:p-7"}>
        {inline ? null : (
          <>
            <p className="flex flex-wrap gap-x-3">
              <span className="font-semibold text-accent">{project.ticketId ?? `Module ${project.moduleNumber}`}</span>
              <span aria-hidden="true">/</span>
              <span>{project.pathTitle}</span>
            </p>
            <h2 className="mt-2 text-2xl leading-tight font-bold tracking-tight text-balance text-white xl:text-[1.75rem]">{project.title}</h2>
          </>
        )}
        <p className={`text-base leading-relaxed text-foreground/90 ${inline ? "" : "mt-3"}`}>{project.scenario}</p>
        <div className={inline ? "mt-4" : "mt-7"}>
          <Progress project={project} records={records} />
        </div>
        {project.href && project.status === "available" ? (
          <Link
            href={project.href}
            className={`flex items-center justify-center gap-2.5 rounded-lg bg-primary font-semibold text-white outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background ${inline ? "mt-5 h-12" : "mt-8 h-14 text-lg"}`}
          >
            {action[status]} <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Link>
        ) : (
          <p className="mt-6 rounded-lg border border-line px-4 py-3 text-center text-muted">Coming soon</p>
        )}
      </div>
    </div>
  );
}
