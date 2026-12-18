import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProLocked } from "@/components/access/pro-locked";
import { requireAccess } from "@/lib/access";
import { Suspense } from "react";
import { LearningBreadcrumb } from "@/components/path/learning-breadcrumb";
import { LearningFrame } from "@/components/path/learning-frame";
import { LessonComplete } from "@/components/path/lesson-complete";
import { LessonMarkdown } from "@/components/path/lesson-markdown";
import { RecordVisit } from "@/components/path/record-visit";
import { SequenceNav } from "@/components/path/sequence-nav";
import { JsonLd } from "@/components/seo/json-ld";
import { pageMeta } from "@/lib/site";
import { breadcrumbData } from "@/lib/structured-data";
import { findModule, getCurriculum, lessonPath, modulePath, pathHref, phasePath } from "@/lib/path/data";
import { legacyLessonStorageKey, lessonStorageKey } from "@/lib/path/keys";
import { getLessonMarkdown } from "@/lib/path/lessons";
import { learningPaths } from "@/lib/path/paths";
import { getNeighbors, isNavigableLesson } from "@/lib/path/sequence";

type Params = { path: string; phase: string; module: string; lesson: string };

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function resolveLesson(pathSlug: string, phaseSlug: string, moduleSlug: string, lessonSlug: string) {
  const found = findModule(pathSlug, phaseSlug, moduleSlug);
  if (!found) return null;
  const lesson = found.module.project.lessons.find((item) => item.slug === lessonSlug);
  if (!lesson || !isNavigableLesson(pathSlug, found.module, lesson.number)) return null;
  return { ...found, lesson, markdown: getLessonMarkdown(pathSlug, found.module.number, lesson.number) };
}

export function generateStaticParams(): Params[] {
  return learningPaths
    .filter((path) => path.status === "available" && getCurriculum(path.slug))
    .flatMap((path) => {
      const curriculum = getCurriculum(path.slug);
      if (!curriculum) return [];
      return curriculum.phases.flatMap((phase) =>
        phase.modules.flatMap((pathModule) =>
          pathModule.project.lessons
            .filter((lesson) => isNavigableLesson(path.slug, pathModule, lesson.number))
            .map((lesson) => ({
              path: path.slug,
              phase: phase.slug,
              module: pathModule.slug,
              lesson: lesson.slug,
            })),
        ),
      );
    });
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { path, phase, module: moduleSlug, lesson } = await params;
  const found = resolveLesson(path, phase, moduleSlug, lesson);
  if (!found) notFound();
  const pathTitle = getCurriculum(path)?.title ?? "CyberDrill";
  return {
    ...pageMeta(
      `${found.lesson.number}. ${found.lesson.title}`,
      `Lesson ${found.lesson.number} of Module ${found.module.number}, ${found.module.title}, in the ${pathTitle} path.`,
    ),
    alternates: { canonical: lessonPath(path, phase, moduleSlug, lesson) },
  };
}

export default function LessonPage({ params }: { params: Promise<Params> }) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading lesson…</p>}>
      <LessonDetails params={params} />
    </Suspense>
  );
}

async function LessonDetails({ params }: { params: Promise<Params> }) {
  const { path: pathSlug, phase: phaseSlug, module: moduleSlug, lesson: lessonSlug } = await params;
  const found = resolveLesson(pathSlug, phaseSlug, moduleSlug, lessonSlug);
  if (!found) notFound();

  const { phase, module: pathModule, lesson, markdown } = found;
  const href = lessonPath(pathSlug, phase.slug, pathModule.slug, lesson.slug);
  const { allowed } = await requireAccess(pathModule.tier, href);
  if (!allowed) {
    const firstPhase = getCurriculum(pathSlug)?.phases[0];
    return (
      <LearningFrame>
        <ProLocked
          eyebrow={`Module ${pathModule.number}: ${pathModule.title}`}
          title={`${lesson.number}. ${lesson.title}`}
          what="This lesson"
          backHref={firstPhase ? phasePath(pathSlug, firstPhase.slug) : pathHref(pathSlug)}
          backLabel="Go to phase 1"
        />
      </LearningFrame>
    );
  }
  const lessonKey = lessonStorageKey(pathSlug, pathModule.number, lesson.number);
  const legacyKey = pathSlug === "windows-administration" ? legacyLessonStorageKey(pathModule.number, lesson.number) : undefined;
  const neighbors = getNeighbors(pathSlug, href);

  return (
    <LearningFrame>
      <JsonLd
        data={breadcrumbData([
          { name: "Learning paths", path: "/path" },
          { name: getCurriculum(pathSlug)?.title ?? pathSlug, path: pathHref(pathSlug) },
          { name: `Phase ${phase.number}: ${phase.title}`, path: phasePath(pathSlug, phase.slug) },
          { name: pathModule.title, path: modulePath(pathSlug, phase.slug, pathModule.slug) },
          { name: `${lesson.number}. ${lesson.title}`, path: href },
        ])}
      />
      <RecordVisit href={href} label={`Lesson ${lesson.number}: ${lesson.title}`} lessonKey={lessonKey} />
      <LearningBreadcrumb pathSlug={pathSlug} phase={phase} />
      <SequenceNav previous={neighbors.previous} next={neighbors.next} placement="top" completeKey={lessonKey} />
      <p className="mt-4 text-sm font-medium text-muted">
        Lesson {lesson.number} of {pathModule.project.lessons.length}
      </p>
      <h1 className="mt-2 text-[28px] leading-tight font-bold">{lesson.title}</h1>
      {markdown ? (
        <div className="mt-6">
          <LessonMarkdown markdown={markdown} />
        </div>
      ) : (
        <>
          <p className="mt-4 text-base text-foreground">Walkthrough, then do it yourself</p>
          <p className="mt-3 text-base text-muted">This lesson player is being built.</p>
        </>
      )}
      <LessonComplete lessonKey={lessonKey} legacyKey={legacyKey} />
      <SequenceNav previous={neighbors.previous} next={neighbors.next} placement="bottom" completeKey={lessonKey} />
      <Link href={modulePath(pathSlug, phase.slug, pathModule.slug)} className={`mt-4 inline-flex h-9 items-center text-sm font-medium text-accent hover:underline ${focusRing}`}>
        Back to module
      </Link>
    </LearningFrame>
  );
}
