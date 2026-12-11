import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AcademyBreadcrumb } from "@/components/academy/breadcrumb";
import { AcademyLessonList } from "@/components/academy/lesson-list";
import { RoleSwitch } from "@/components/academy/role-switch";
import { ComingSoonBadge } from "@/components/journey/coming-soon";
import { LearningFrame } from "@/components/path/learning-frame";
import { RecordVisit } from "@/components/path/record-visit";
import { academySignedIn, requireAcademySession } from "@/lib/academy/access";
import { academy, academyModulePath, findStage, interviewPath, stagePath, visibleModules } from "@/lib/academy/data";
import { hasAcademyLesson } from "@/lib/academy/lessons";
import { parseAcademyRole, withRole } from "@/lib/academy/role";

type Params = { stage: string };

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export const instant = false;

export function generateStaticParams(): Params[] {
  return academy.stages.map((stage) => ({ stage: stage.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  if (!(await academySignedIn())) return { title: "Interview Academy" };
  const { stage: stageSlug } = await params;
  const stage = findStage(stageSlug);
  if (!stage) notFound();
  return { title: stage.title };
}

export default function StagePage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<{ role?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading stage…</p>}>
      <StageDetails params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function StageDetails({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<{ role?: string | string[] }>;
}) {
  const { stage: stageSlug } = await params;
  const role = parseAcademyRole((await searchParams).role);
  await requireAcademySession(withRole(stagePath(stageSlug), role));
  const stage = findStage(stageSlug);
  if (!stage) notFound();
  const modules = visibleModules(stage, role);
  const href = stagePath(stage.slug);

  return (
    <LearningFrame>
      <RecordVisit href={withRole(href, role)} label={`Stage ${stage.number}: ${stage.title}`} />
      <AcademyBreadcrumb role={role} stage={stage} />
      <p className="mt-4 text-sm font-medium text-muted">Stage {stage.number}</p>
      <h1 className="mt-2 text-[28px] leading-tight font-bold">{stage.title}</h1>
      <p className="mt-3 max-w-3xl text-base leading-7 text-muted">{stage.summary}</p>
      <div className="mt-6">
        <RoleSwitch role={role} />
      </div>
      <div className="mt-8 space-y-8">
        {modules.map((pathModule) => (
          <section key={pathModule.slug}>
            <h2 className="text-base font-semibold">
              <Link href={withRole(academyModulePath(stage.slug, pathModule.slug), role)} className={`hover:text-accent ${focusRing}`}>
                {pathModule.title}
              </Link>
            </h2>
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
        ))}
      </div>
      <section className="mt-8">
        <h2 className="text-base font-semibold">Interview</h2>
        <Link href={withRole(interviewPath(stage.slug), role)} className={`mt-3 block rounded-xl bg-surface p-4 ${focusRing}`}>
          <p className="text-[17px] leading-snug font-bold text-foreground">{stage.interview.title}</p>
          <p className="mt-1 text-sm text-muted">
            {stage.interview.interviewer.name} · {stage.interview.durationMinutes} minutes
          </p>
          <p className="mt-3">
            <ComingSoonBadge />
          </p>
        </Link>
      </section>
    </LearningFrame>
  );
}
