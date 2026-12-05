import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { domains, findLesson } from "@/lib/path/data";

type Params = { domain: string; project: string; lesson: string };

export function generateStaticParams(): Params[] {
  return domains.flatMap((domain) =>
    domain.projects.flatMap((project) =>
      project.lessons.map((lesson) => ({
        domain: domain.slug,
        project: project.slug,
        lesson: lesson.slug,
      })),
    ),
  );
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { domain, project, lesson } = await params;
  const found = findLesson(domain, project, lesson);
  if (!found) notFound();
  return { title: `${found.lesson.number}. ${found.lesson.title}` };
}

export default function LessonPage({ params }: { params: Promise<Params> }) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading lesson…</p>}>
      <LessonDetails params={params} />
    </Suspense>
  );
}

async function LessonDetails({ params }: { params: Promise<Params> }) {
  const { domain: domainSlug, project: projectSlug, lesson: lessonSlug } = await params;
  const found = findLesson(domainSlug, projectSlug, lessonSlug);
  if (!found) notFound();

  const { domain, project, lesson } = found;

  return (
    <article>
      <p className="text-xs font-medium tracking-[0.08em] text-muted uppercase">{domain.name}</p>
      <p className="mt-2 text-sm text-muted">
        {project.number} {project.name}
      </p>
      <h1 className="mt-2 text-[28px] leading-tight font-bold">
        {lesson.number}. {lesson.title}
      </h1>
      <p className="mt-4 text-base text-foreground">Walkthrough, then do it yourself</p>
      <p className="mt-3 text-base text-muted">This lesson player is being built.</p>
      <Link
        href={`/path?domain=${domain.slug}`}
        className="mt-8 inline-flex h-9 items-center text-sm font-medium text-accent outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        Back to learning path
      </Link>
    </article>
  );
}
