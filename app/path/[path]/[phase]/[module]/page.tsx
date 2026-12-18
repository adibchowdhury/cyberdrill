import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProLocked } from "@/components/access/pro-locked";
import { requireAccess } from "@/lib/access";
import { Suspense } from "react";
import { LearningBreadcrumb } from "@/components/path/learning-breadcrumb";
import { LearningFrame } from "@/components/path/learning-frame";
import { LessonMarkdown } from "@/components/path/lesson-markdown";
import { ModuleLessonList } from "@/components/path/module-lessons";
import { RecordVisit } from "@/components/path/record-visit";
import { SequenceNav } from "@/components/path/sequence-nav";
import { PriorityChip } from "@/components/path/ticket-chip";
import { pageMeta } from "@/lib/site";
import { findModule, getCurriculum, modulePath, phasePath, projectPath } from "@/lib/path/data";
import { getModuleIntroduction } from "@/lib/path/lessons";
import { learningPaths } from "@/lib/path/paths";
import { getNeighbors, isNavigableLesson } from "@/lib/path/sequence";

type Params = { path: string; phase: string; module: string };

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function availablePaths() {
  return learningPaths.filter((path) => path.status === "available" && getCurriculum(path.slug));
}

export function generateStaticParams(): Params[] {
  return availablePaths().flatMap((path) => {
    const curriculum = getCurriculum(path.slug);
    if (!curriculum) return [];
    return curriculum.phases.flatMap((phase) =>
      phase.modules.map((pathModule) => ({ path: path.slug, phase: phase.slug, module: pathModule.slug })),
    );
  });
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { path, phase, module: moduleSlug } = await params;
  const found = findModule(path, phase, moduleSlug);
  if (!found) notFound();
  const pathTitle = getCurriculum(path)?.title ?? "CyberDrill";
  return {
    ...pageMeta(
      `Module ${found.module.number}. ${found.module.title}`,
      `Module ${found.module.number} of the ${pathTitle} path: ${found.module.project.lessons.length} lessons and a project.`,
    ),
    alternates: { canonical: modulePath(path, phase, moduleSlug) },
  };
}

export default function ModulePage({ params }: { params: Promise<Params> }) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading module…</p>}>
      <ModuleDetails params={params} />
    </Suspense>
  );
}

async function ModuleDetails({ params }: { params: Promise<Params> }) {
  const { path: pathSlug, phase: phaseSlug, module: moduleSlug } = await params;
  const curriculum = getCurriculum(pathSlug);
  const found = findModule(pathSlug, phaseSlug, moduleSlug);
  if (!curriculum || !found) notFound();
  const { phase, module: pathModule } = found;
  const href = modulePath(pathSlug, phase.slug, pathModule.slug);
  const { allowed } = await requireAccess(pathModule.tier, href);
  if (!allowed) {
    return (
      <LearningFrame>
        <ProLocked
          eyebrow={`Module ${pathModule.number} · Phase ${phase.number}: ${phase.title}`}
          title={pathModule.title}
          what="This module"
          backHref={phasePath(pathSlug, curriculum.phases[0].slug)}
          backLabel="Go to phase 1"
        />
      </LearningFrame>
    );
  }

  const project = pathModule.project;
  const available = project.status === "available";
  const introduction = getModuleIntroduction(pathSlug, pathModule.number);
  const neighbors = getNeighbors(pathSlug, href);

  return (
    <LearningFrame>
      <RecordVisit href={href} label={`Module ${pathModule.number}: ${pathModule.title}`} />
      <LearningBreadcrumb pathSlug={pathSlug} phase={phase} />
      <SequenceNav previous={neighbors.previous} next={neighbors.next} placement="top" />
      <p className="mt-4 text-sm font-medium text-muted">
        Module {pathModule.number} of {curriculum.moduleCount}
      </p>
      <h1 className="mt-2 text-[28px] leading-tight font-bold">{pathModule.title}</h1>
      {introduction ? (
        <div className="mt-6">
          <LessonMarkdown markdown={introduction} />
        </div>
      ) : null}
      {pathModule.topics.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-base font-semibold">What you&apos;ll learn</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {pathModule.topics.map((topic) => (
              <li key={topic} className="rounded-full bg-surface px-3 py-1 text-sm text-foreground">
                {topic}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className="mt-8">
        <h2 className="text-base font-semibold">Lessons</h2>
        <ModuleLessonList
          key={pathModule.number}
          pathSlug={pathSlug}
          phase={phase}
          pathModule={pathModule}
          lessons={project.lessons.map((lesson) => ({ lesson, linked: isNavigableLesson(pathSlug, pathModule, lesson.number) }))}
        />
      </section>
      <section className="mt-8">
        <h2 className="text-base font-semibold">Project</h2>
        <Link href={projectPath(pathSlug, phase.slug, pathModule.slug, project.slug)} className={`mt-3 block rounded-xl bg-surface p-4 ${focusRing}`}>
          <p className="text-[17px] leading-snug font-bold text-foreground">{project.title}</p>
          <p className="mt-1 text-sm text-muted">{project.scenario}</p>
          {project.brief ? (
            <p className="mt-3 flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-foreground">{project.brief.ticket.id}</span>
              <PriorityChip priority={project.brief.ticket.priority} />
            </p>
          ) : null}
          {available ? null : <p className="mt-3 text-sm text-muted">Coming soon</p>}
        </Link>
      </section>
      <SequenceNav previous={neighbors.previous} next={neighbors.next} placement="bottom" />
    </LearningFrame>
  );
}
