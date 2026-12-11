import type { Metadata } from "next";
import { Suspense } from "react";
import { AcademyLanding } from "@/components/academy/academy-landing";
import { academySignedIn } from "@/lib/academy/access";
import { academy } from "@/lib/academy/data";
import { defaultAcademyRole } from "@/lib/academy/role";
import { pageMeta } from "@/lib/site";

const description =
  "Prepare for recruiter screens, technical interviews, hands-on assessments and salary negotiation, then practise each stage in a simulated interview.";

export const metadata: Metadata = {
  ...pageMeta("Interview Academy", description),
  alternates: { canonical: "/interview-academy" },
};

export const instant = false;

export default function InterviewAcademyPage({ searchParams }: { searchParams: Promise<{ role?: string | string[] }> }) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading Interview Academy…</p>}>
      <Gate searchParams={searchParams} />
    </Suspense>
  );
}

async function Gate({ searchParams }: { searchParams: Promise<{ role?: string | string[] }> }) {
  if (!(await academySignedIn())) {
    const hiringManager = academy.stages.find((stage) => stage.slug === "hiring-manager-interview") ?? academy.stages[1];
    return (
      <AcademyLanding
        stages={academy.stages.map((stage) => ({ number: stage.number, title: stage.title, summary: stage.summary }))}
        preview={{
          stageTitle: hiringManager.title,
          interview: hiringManager.interview,
          roleLabel: academy.roleLabels[defaultAcademyRole],
        }}
      />
    );
  }

  const { AcademyOverview } = await import("@/components/academy/academy-overview");
  return <AcademyOverview searchParams={searchParams} />;
}
