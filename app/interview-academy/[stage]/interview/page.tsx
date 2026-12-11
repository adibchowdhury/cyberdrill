import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AcademyBreadcrumb } from "@/components/academy/breadcrumb";
import { InterviewRoom } from "@/components/academy/interview-room";
import { LearningFrame } from "@/components/path/learning-frame";
import { RecordVisit } from "@/components/path/record-visit";
import { SequenceNav } from "@/components/path/sequence-nav";
import { academySignedIn, requireAcademySession } from "@/lib/academy/access";
import { academy, findStage, interviewPath } from "@/lib/academy/data";
import { parseAcademyRole, withRole } from "@/lib/academy/role";
import { getAcademyNeighbors } from "@/lib/academy/sequence";

type Params = { stage: string };

export const instant = false;

export function generateStaticParams(): Params[] {
  return academy.stages.map((stage) => ({ stage: stage.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  if (!(await academySignedIn())) return { title: "Interview Academy" };
  const { stage: stageSlug } = await params;
  const stage = findStage(stageSlug);
  if (!stage) notFound();
  return { title: stage.interview.title };
}

export default function InterviewPage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<{ role?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading interview…</p>}>
      <InterviewDetails params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function InterviewDetails({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<{ role?: string | string[] }>;
}) {
  const { stage: stageSlug } = await params;
  const role = parseAcademyRole((await searchParams).role);
  await requireAcademySession(withRole(interviewPath(stageSlug), role));
  const stage = findStage(stageSlug);
  if (!stage) notFound();
  const href = interviewPath(stage.slug);
  const neighbors = getAcademyNeighbors(href, role);

  return (
    <LearningFrame>
      <RecordVisit href={withRole(href, role)} label={`Interview: ${stage.interview.title}`} />
      <AcademyBreadcrumb role={role} stage={stage} />
      <SequenceNav previous={neighbors.previous} next={neighbors.next} placement="top" />
      <div className="mt-6 max-w-3xl">
        <InterviewRoom stageTitle={stage.title} interview={stage.interview} roleLabel={academy.roleLabels[role]} mode="preview" />
        <section className="mt-8">
          <h2 className="text-base font-semibold text-foreground">About this interview</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-muted">Duration</dt>
              <dd className="mt-1 text-foreground">{stage.interview.durationMinutes} minutes</dd>
            </div>
            <div>
              <dt className="text-muted">Questions</dt>
              <dd className="mt-1 text-foreground">{stage.interview.questionCount}</dd>
            </div>
            <div>
              <dt className="text-muted">Pass criteria</dt>
              <dd className="mt-2">
                <ul className="list-disc space-y-1 pl-5 text-foreground">
                  {stage.interview.passCriteria.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </dd>
            </div>
          </dl>
        </section>
      </div>
      <SequenceNav previous={neighbors.previous} next={neighbors.next} placement="bottom" />
    </LearningFrame>
  );
}
