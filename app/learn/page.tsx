import type { Metadata } from "next";
import { Suspense } from "react";
import { LessonCatalog } from "@/components/learn/lesson-catalog";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = {
  ...pageMeta("Learn", "Free interactive lessons on cybersecurity, networking and system administration."),
  alternates: { canonical: "/learn" },
};

export default function LearnPage() {
  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">Learn</h1>
      <p className="mt-3 max-w-3xl text-base leading-7 text-muted">
        Free interactive lessons on cybersecurity, networking and system administration.
      </p>
      <Suspense fallback={null}>
        <LessonCatalog />
      </Suspense>
    </div>
  );
}
