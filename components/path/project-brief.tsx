import Link from "next/link";
import { LearningBreadcrumb } from "@/components/path/learning-breadcrumb";
import { LearningFrame } from "@/components/path/learning-frame";
import { ProjectStatusBox } from "@/components/path/project-status";
import { RecordVisit } from "@/components/path/record-visit";
import { SequenceNav } from "@/components/path/sequence-nav";
import { PriorityChip, TypeChip } from "@/components/path/ticket-chip";
import { appLabel } from "@/lib/path/apps";
import { lessonPath, projectPath, type Phase, type Project, type Module } from "@/lib/path/data";
import { hasLessonContent } from "@/lib/path/lessons";
import { getNeighbors } from "@/lib/path/sequence";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const sectionHeading = "mt-8 text-base font-semibold text-foreground";

export function ProjectBrief({
  pathSlug,
  phase,
  pathModule,
  project,
}: {
  pathSlug: string;
  phase: Phase;
  pathModule: Module;
  project: Project;
}) {
  const href = projectPath(pathSlug, phase.slug, pathModule.slug, project.slug);
  const neighbors = getNeighbors(pathSlug, href);
  const brief = project.brief;

  return (
    <LearningFrame>
      <RecordVisit href={href} label={`Project: ${project.title}`} projectSlug={project.slug} />
      <LearningBreadcrumb pathSlug={pathSlug} phase={phase} pathModule={pathModule} />
      <SequenceNav previous={neighbors.previous} next={neighbors.next} placement="top" />
      <p className="mt-4 text-sm font-medium text-muted">Project</p>
      <h1 className="mt-2 text-[28px] leading-tight font-bold">{project.title}</h1>
      <p className="mt-4 text-base text-foreground">{project.scenario}</p>
      {brief ? (
        <>
          <article className="mt-8 rounded-xl bg-white p-4 text-[#1b1b1b] shadow-[0_16px_48px_rgba(0,0,0,0.28)]">
            <p className="text-[11px] font-semibold tracking-[0.08em] text-[#5f5f5f]">TICKET</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold">{brief.ticket.id}</p>
              <TypeChip type={brief.ticket.type} light />
              <PriorityChip priority={brief.ticket.priority} light />
            </div>
            <blockquote className="mt-3 text-sm text-[#1b1b1b]">{brief.ticket.request}</blockquote>
            <p className="mt-2 text-xs text-[#3f3f46]">{brief.ticket.requester}</p>
          </article>
          <h2 className={sectionHeading}>Requirements</h2>
          <ul className="mt-3 list-disc space-y-2 pl-6 text-[17px] leading-[1.75]">
            {brief.requirements.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <h2 className={sectionHeading}>Tasks</h2>
          <ol className="mt-3 list-decimal space-y-3 pl-6 text-[17px] leading-[1.75]">
            {brief.tasks.map((task) => {
              const lesson = project.lessons.find((item) => item.number === task.lesson);
              const linked = lesson ? hasLessonContent(pathSlug, pathModule.number, lesson.number) : false;
              return (
                <li key={`${task.lesson}-${task.title}`}>
                  <p>{task.title}</p>
                  {lesson && linked ? (
                    <Link href={lessonPath(pathSlug, phase.slug, pathModule.slug, lesson.slug)} className={`text-sm font-medium text-accent hover:underline ${focusRing}`}>
                      Review lesson {lesson.number}
                    </Link>
                  ) : lesson ? (
                    <p className="text-sm text-muted">{lesson.title}</p>
                  ) : null}
                </li>
              );
            })}
          </ol>
          <h2 className={sectionHeading}>Tools you&apos;ll use</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {brief.apps.map((app) => (
              <li key={app} className="rounded-full bg-surface px-3 py-1 text-sm text-foreground">
                {appLabel(app)}
              </li>
            ))}
          </ul>
          <h2 className={sectionHeading}>What you&apos;ll deliver</h2>
          <p className="mt-3 text-[17px] leading-[1.75]">{brief.deliverable}</p>
        </>
      ) : null}
      <ProjectStatusBox comingSoon={project.status !== "available"} slug={project.slug} href={href} />
      <SequenceNav previous={neighbors.previous} next={neighbors.next} placement="bottom" />
    </LearningFrame>
  );
}
