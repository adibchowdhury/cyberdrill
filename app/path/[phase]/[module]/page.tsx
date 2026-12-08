import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LearningBreadcrumb } from "@/components/path/learning-breadcrumb";
import { LearningFrame } from "@/components/path/learning-frame";
import { LessonMarkdown } from "@/components/path/lesson-markdown";
import { SequenceNav } from "@/components/path/sequence-nav";
import { findModule, lessonPath, moduleCount, modulePath, phases, projectPath } from "@/lib/path/data";
import { getModuleIntroduction } from "@/lib/path/lessons";
import { getNeighbors, isNavigableLesson } from "@/lib/path/sequence";

type Params = { phase: string; module: string };

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function generateStaticParams(): Params[] {
  return phases.flatMap((phase) => phase.modules.map((pathModule) => ({ phase: phase.slug, module: pathModule.slug })));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { phase, module: moduleSlug } = await params;
  const found = findModule(phase, moduleSlug);
  if (!found) notFound();
  return { title: `Module ${found.module.number}. ${found.module.title}` };
}

export default function ModulePage({ params }: { params: Promise<Params> }) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading module…</p>}>
      <ModuleDetails params={params} />
    </Suspense>
  );
}

async function ModuleDetails({ params }: { params: Promise<Params> }) {
  const { phase: phaseSlug, module: moduleSlug } = await params;
  const found = findModule(phaseSlug, moduleSlug);
  if (!found) notFound();
  const { phase, module: pathModule } = found;

  const project = pathModule.project;
  const available = project.status === "available";
  const introduction = getModuleIntroduction(pathModule.number);
  const neighbors = getNeighbors(modulePath(phase.slug, pathModule.slug));

  return (
    <LearningFrame>
      <LearningBreadcrumb phase={phase} />
      <SequenceNav previous={neighbors.previous} next={neighbors.next} placement="top" />
      <p className="mt-4 text-sm font-medium text-muted">
        Module {pathModule.number} of {moduleCount}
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
        <ol className="mt-3 list-none p-0">
          {project.lessons.map((lesson) => {
            const linked = isNavigableLesson(pathModule, lesson.number);
            return (
              <li key={lesson.slug} className="flex min-h-11 items-center gap-3 py-0.5">
                <span
                  aria-hidden="true"
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-muted text-xs font-semibold ${
                    linked ? "text-foreground" : "text-muted opacity-60"
                  }`}
                >
                  {lesson.number}
                </span>
                {linked ? (
                  <Link
                    href={lessonPath(phase.slug, pathModule.slug, lesson.slug)}
                    className={`min-w-0 flex-1 py-1 text-[15px] text-muted hover:text-foreground ${focusRing}`}
                  >
                    {lesson.title}
                  </Link>
                ) : (
                  <p className="min-w-0 flex-1 py-1 text-[15px] text-muted opacity-60">
                    {lesson.title}
                    <span className="ml-2 text-xs tracking-[0.04em] uppercase">Coming soon</span>
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      </section>
      <section className="mt-8">
        <h2 className="text-base font-semibold">Project</h2>
        <div className={`mt-3 rounded-xl bg-surface p-4 ${available ? "" : "opacity-60"}`}>
          {available ? (
            <Link
              href={projectPath(phase.slug, pathModule.slug, project.slug)}
              className={`text-[17px] leading-snug font-bold text-foreground hover:text-accent ${focusRing}`}
            >
              {project.title}
            </Link>
          ) : (
            <p className="text-[17px] leading-snug font-bold text-foreground">{project.title}</p>
          )}
          <p className="mt-1 text-sm text-muted">{project.scenario}</p>
          {available ? null : <p className="mt-3 text-sm text-muted">Coming soon</p>}
        </div>
      </section>
      <SequenceNav previous={neighbors.previous} next={neighbors.next} placement="bottom" />
    </LearningFrame>
  );
}
