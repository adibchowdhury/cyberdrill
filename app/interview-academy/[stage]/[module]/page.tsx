import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AcademyBreadcrumb } from "@/components/academy/breadcrumb";
import { AcademyLessonList } from "@/components/academy/lesson-list";
import { LearningFrame } from "@/components/path/learning-frame";
import { LessonMarkdown } from "@/components/path/lesson-markdown";
import { RecordVisit } from "@/components/path/record-visit";
import { SequenceNav } from "@/components/path/sequence-nav";
import { academySignedIn, requireAcademySession } from "@/lib/academy/access";
import { academy, academyModulePath, findAcademyModule } from "@/lib/academy/data";
import { getAcademyIntroduction, hasAcademyLesson } from "@/lib/academy/lessons";
import { parseAcademyRole, withRole } from "@/lib/academy/role";
import { getAcademyNeighbors } from "@/lib/academy/sequence";

type Params = { stage: string; module: string };

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export const instant = false;

export function generateStaticParams(): Params[] {
  return academy.stages.flatMap((stage) => stage.modules.map((pathModule) => ({ stage: stage.slug, module: pathModule.slug })));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  if (!(await academySignedIn())) return { title: "Interview Academy" };
  const { stage, module: moduleSlug } = await params;
  const found = findAcademyModule(stage, moduleSlug);
  if (!found) notFound();
  return { title: `Module ${found.module.number}. ${found.module.title}` };
}

export default function AcademyModulePage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<{ role?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading module…</p>}>
      <ModuleDetails params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ModuleDetails({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<{ role?: string | string[] }>;
}) {
  const { stage: stageSlug, module: moduleSlug } = await params;
  const role = parseAcademyRole((await searchParams).role);
  await requireAcademySession(withRole(academyModulePath(stageSlug, moduleSlug), role));
  const found = findAcademyModule(stageSlug, moduleSlug);
  if (!found) notFound();
  const { stage, module: pathModule } = found;
  const introduction = getAcademyIntroduction(pathModule.number);
  const href = academyModulePath(stage.slug, pathModule.slug);
  const neighbors = getAcademyNeighbors(href, role);

  return (
    <LearningFrame>
      <RecordVisit href={withRole(href, role)} label={`Module ${pathModule.number}: ${pathModule.title}`} />
      <AcademyBreadcrumb role={role} stage={stage} />
      <SequenceNav previous={neighbors.previous} next={neighbors.next} placement="top" />
      <p className="mt-4 text-sm font-medium text-muted">Module {pathModule.number}</p>
      <h1 className="mt-2 text-[28px] leading-tight font-bold">{pathModule.title}</h1>
      {introduction ? (
        <div className="mt-6">
          <LessonMarkdown markdown={introduction} />
        </div>
      ) : null}
      <section className="mt-8">
        <h2 className="text-base font-semibold">Lessons</h2>
        <AcademyLessonList
          role={role}
          stage={stage}
          pathModule={pathModule}
          lessons={pathModule.lessons.map((lesson) => ({
            lesson,
            linked: hasAcademyLesson(pathModule.number, lesson.number),
          }))}
        />
      </section>
      <SequenceNav previous={neighbors.previous} next={neighbors.next} placement="bottom" />
      <Link href={withRole(`/interview-academy/${stage.slug}`, role)} className={`mt-4 inline-flex h-9 items-center text-sm font-medium text-accent hover:underline ${focusRing}`}>
        Back to stage
      </Link>
    </LearningFrame>
  );
}
