import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LearningPath } from "@/components/path/learning-path";
import { getViewer, redirectToLogin } from "@/lib/access";
import { JsonLd } from "@/components/seo/json-ld";
import { pageMeta } from "@/lib/site";
import { courseData } from "@/lib/structured-data";
import { getCurriculum, pathHref, phaseFromQuery, phasePath } from "@/lib/path/data";
import { lessonContentKeys } from "@/lib/path/lessons";
import { learningPaths } from "@/lib/path/paths";

type Params = { path: string };

export function generateStaticParams(): Params[] {
  const available = new Set(learningPaths.filter((path) => path.status === "available").map((path) => path.slug));
  return [...available].filter((slug) => getCurriculum(slug)).map((path) => ({ path }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { path } = await params;
  const curriculum = getCurriculum(path);
  const listed = learningPaths.find((item) => item.slug === path && item.status === "available");
  if (!curriculum || !listed) return {};
  return {
    ...pageMeta(curriculum.title, `Work through the ${curriculum.title} path, one phase at a time.`),
    alternates: { canonical: pathHref(path) },
  };
}

export default function PathPage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<{ phase?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading learning path…</p>}>
      <PathLoader params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function PathLoader({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<{ phase?: string | string[] }>;
}) {
  const { path } = await params;
  const curriculum = getCurriculum(path);
  const listed = learningPaths.find((item) => item.slug === path && item.status === "available");
  if (!curriculum || !listed) notFound();
  const query = await searchParams;
  const phase = phaseFromQuery(path, query.phase);
  if (!phase) notFound();
  const viewer = await getViewer();
  if (!viewer.signedIn) redirectToLogin(phasePath(path, phase.slug));
  return (
    <>
      <JsonLd
        data={courseData(curriculum.title, `Work through the ${curriculum.title} path, one phase at a time.`, pathHref(path))}
      />
      <LearningPath pathSlug={path} phaseSlug={phase.slug} contentKeys={lessonContentKeys(path)} pro={viewer.pro} />
    </>
  );
}
