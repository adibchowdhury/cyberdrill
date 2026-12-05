import type { Metadata } from "next";
import { Suspense } from "react";
import { LearningPath } from "@/components/path/learning-path";

export const metadata: Metadata = {
  title: "Learning Path",
  description: "Work through CyberDrill one domain at a time.",
};

export default function PathPage({
  searchParams,
}: {
  searchParams: Promise<{ domain?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading learning path…</p>}>
      <LearningPath searchParams={searchParams} />
    </Suspense>
  );
}
