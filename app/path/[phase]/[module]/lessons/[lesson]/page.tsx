import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LearningBreadcrumb } from "@/components/path/learning-breadcrumb";
import { LearningFrame } from "@/components/path/learning-frame";
import { LessonMarkdown } from "@/components/path/lesson-markdown";
import { UserModeVsKernelMode } from "@/components/path/lessons/user-mode-vs-kernel-mode";
import { SequenceNav } from "@/components/path/sequence-nav";
import { findModule, lessonPath, modulePath, phases } from "@/lib/path/data";
import { getLessonMarkdown } from "@/lib/path/lessons";
import { getNeighbors, isNavigableLesson } from "@/lib/path/sequence";

type Params = { phase: string; module: string; lesson: string };

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function resolveLesson(phaseSlug: string, moduleSlug: string, lessonSlug: string) {
  const found = findModule(phaseSlug, moduleSlug);
  if (!found) return null;
  const lesson = found.module.project.lessons.find((item) => item.slug === lessonSlug);
  if (!lesson || !isNavigableLesson(found.module, lesson.number)) return null;
  return { ...found, lesson, markdown: getLessonMarkdown(found.module.number, lesson.number) };
}

export function generateStaticParams(): Params[] {
  return phases.flatMap((phase) =>
    phase.modules.flatMap((pathModule) =>
      pathModule.project.lessons
        .filter((lesson) => isNavigableLesson(pathModule, lesson.number))
        .map((lesson) => ({
          phase: phase.slug,
          module: pathModule.slug,
          lesson: lesson.slug,
        })),
    ),
  );
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { phase, module: moduleSlug, lesson } = await params;
  const found = resolveLesson(phase, moduleSlug, lesson);
  if (!found) notFound();
  return { title: `${found.lesson.number}. ${found.lesson.title}` };
}

export default function LessonPage({ params }: { params: Promise<Params> }) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading lesson…</p>}>
      <LessonDetails params={params} />
    </Suspense>
  );
}

async function LessonDetails({ params }: { params: Promise<Params> }) {
  const { phase: phaseSlug, module: moduleSlug, lesson: lessonSlug } = await params;
  const found = resolveLesson(phaseSlug, moduleSlug, lessonSlug);
  if (!found) notFound();

  const { phase, module: pathModule, lesson, markdown } = found;
  const neighbors = getNeighbors(lessonPath(phase.slug, pathModule.slug, lesson.slug));

  return (
    <LearningFrame>
      <LearningBreadcrumb phase={phase} />
      <SequenceNav previous={neighbors.previous} next={neighbors.next} placement="top" />
      <p className="mt-4 text-sm font-medium text-muted">
        Lesson {lesson.number} of {pathModule.project.lessons.length}
      </p>
      <h1 className="mt-2 text-[28px] leading-tight font-bold">{lesson.title}</h1>
      {pathModule.number === 1 && lesson.number === 1 ? (
        <UserModeVsKernelMode />
      ) : markdown ? (
        <div className="mt-6">
          <LessonMarkdown markdown={markdown} />
        </div>
      ) : (
        <>
          <p className="mt-4 text-base text-foreground">Walkthrough, then do it yourself</p>
          <p className="mt-3 text-base text-muted">This lesson player is being built.</p>
        </>
      )}
      <SequenceNav previous={neighbors.previous} next={neighbors.next} placement="bottom" />
      <Link href={modulePath(phase.slug, pathModule.slug)} className={`mt-4 inline-flex h-9 items-center text-sm font-medium text-accent hover:underline ${focusRing}`}>
        Back to module
      </Link>
    </LearningFrame>
  );
}
