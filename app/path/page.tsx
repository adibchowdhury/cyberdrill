import type { Metadata } from "next";
import { Suspense } from "react";
import { LearningPath } from "@/components/path/learning-path";
import { phaseFromQuery } from "@/lib/path/data";
import { lessonContentKeys } from "@/lib/path/lessons";

export const metadata: Metadata = {
  title: "Windows Administration",
  description: "Work through the Windows Administration path, one phase at a time.",
};

export default function PathPage({
  searchParams,
}: {
  searchParams: Promise<{ phase?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading learning path…</p>}>
      <PathLoader searchParams={searchParams} />
    </Suspense>
  );
}

async function PathLoader({ searchParams }: { searchParams: Promise<{ phase?: string | string[] }> }) {
  const params = await searchParams;
  const phase = phaseFromQuery(params.phase);
  return <LearningPath phaseSlug={phase.slug} contentKeys={lessonContentKeys()} />;
}
