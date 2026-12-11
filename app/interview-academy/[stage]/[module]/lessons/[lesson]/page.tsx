import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AcademyBreadcrumb } from "@/components/academy/breadcrumb";
import { LearningFrame } from "@/components/path/learning-frame";
import { LessonComplete } from "@/components/path/lesson-complete";
import { LessonMarkdown } from "@/components/path/lesson-markdown";
import { RecordVisit } from "@/components/path/record-visit";
import { SequenceNav } from "@/components/path/sequence-nav";
import { academySignedIn, requireAcademySession } from "@/lib/academy/access";
import { academy, academyLessonPath, academyModulePath, findAcademyModule } from "@/lib/academy/data";
import { getAcademyLessonMarkdown, hasAcademyLesson } from "@/lib/academy/lessons";
import { parseAcademyRole, withRole } from "@/lib/academy/role";
import { getAcademyNeighbors } from "@/lib/academy/sequence";
import { lessonStorageKey } from "@/lib/path/keys";

type Params = { stage: string; module: string; lesson: string };

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function resolveLesson(stageSlug: string, moduleSlug: string, lessonSlug: string) {
  const found = findAcademyModule(stageSlug, moduleSlug);
  if (!found) return null;
  const lesson = found.module.lessons.find((item) => item.slug === lessonSlug);
  if (!lesson) return null;
  const ready = hasAcademyLesson(found.module.number, lesson.number);
  return { ...found, lesson, ready, markdown: ready ? getAcademyLessonMarkdown(found.module.number, lesson.number) : null };
}

export const instant = false;

export function generateStaticParams(): Params[] {
  return academy.stages.flatMap((stage) =>
    stage.modules.flatMap((pathModule) =>
      pathModule.lessons.map((lesson) => ({
        stage: stage.slug,
        module: pathModule.slug,
        lesson: lesson.slug,
      })),
    ),
  );
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  if (!(await academySignedIn())) return { title: "Interview Academy" };
  const { stage, module: moduleSlug, lesson } = await params;
  const found = resolveLesson(stage, moduleSlug, lesson);
  if (!found) notFound();
  return { title: `${found.lesson.number}. ${found.lesson.title}` };
}

export default function AcademyLessonPage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<{ role?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading lesson…</p>}>
      <LessonDetails params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function LessonDetails({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<{ role?: string | string[] }>;
}) {
  const { stage: stageSlug, module: moduleSlug, lesson: lessonSlug } = await params;
  const role = parseAcademyRole((await searchParams).role);
  await requireAcademySession(withRole(academyLessonPath(stageSlug, moduleSlug, lessonSlug), role));
  const found = resolveLesson(stageSlug, moduleSlug, lessonSlug);
  if (!found) notFound();
  const { stage, module: pathModule, lesson, ready, markdown } = found;
  const href = academyLessonPath(stage.slug, pathModule.slug, lesson.slug);
  const lessonKey = ready ? lessonStorageKey(academy.slug, pathModule.number, lesson.number) : undefined;
  const neighbors = getAcademyNeighbors(href, role);

  return (
    <LearningFrame>
      <RecordVisit href={withRole(href, role)} label={`Lesson ${lesson.number}: ${lesson.title}`} lessonKey={lessonKey} />
      <AcademyBreadcrumb role={role} stage={stage} pathModule={pathModule} />
      <SequenceNav previous={neighbors.previous} next={neighbors.next} placement="top" completeKey={lessonKey} />
      <p className="mt-4 text-sm font-medium text-muted">
        Lesson {lesson.number} of {pathModule.lessons.length}
      </p>
      <h1 className="mt-2 text-[28px] leading-tight font-bold">{lesson.title}</h1>
      {markdown ? (
        <div className="mt-6">
          <LessonMarkdown markdown={markdown} />
        </div>
      ) : (
        <p className="mt-4 text-base text-muted">
          Coming soon
        </p>
      )}
      {lessonKey ? <LessonComplete lessonKey={lessonKey} /> : null}
      <SequenceNav previous={neighbors.previous} next={neighbors.next} placement="bottom" completeKey={lessonKey} />
      <Link href={withRole(academyModulePath(stage.slug, pathModule.slug), role)} className={`mt-4 inline-flex h-9 items-center text-sm font-medium text-accent hover:underline ${focusRing}`}>
        Back to module
      </Link>
    </LearningFrame>
  );
}
