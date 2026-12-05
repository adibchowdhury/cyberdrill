import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { WindowsServer } from "@/components/sim/windows-server";
import { domains, findProject } from "@/lib/path/data";
import { findSimProject } from "@/lib/sim/projects";

type Params = { domain: string; project: string };

export function generateStaticParams(): Params[] {
  return domains.flatMap((domain) => domain.projects.map((project) => ({ domain: domain.slug, project: project.slug })));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { domain, project } = await params;
  const found = findProject(domain, project);
  if (!found) notFound();
  return { title: `${found.project.number} ${found.project.name}` };
}

export default function ProjectPage({ params }: { params: Promise<Params> }) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading project…</p>}>
      <ProjectDetails params={params} />
    </Suspense>
  );
}

async function ProjectDetails({ params }: { params: Promise<Params> }) {
  const { domain: domainSlug, project: projectSlug } = await params;
  const found = findProject(domainSlug, projectSlug);
  if (!found) notFound();

  const { domain, project } = found;
  if (findSimProject(domain.slug, project.slug)) {
    return (
      <WindowsServer
        domain={domain.slug}
        project={project.slug}
        title={`${project.number} ${project.name}`}
        eyebrow={`${domain.name} · Project`}
        backHref={`/path?domain=${domain.slug}`}
      />
    );
  }

  return (
    <article>
      <p className="text-xs font-medium tracking-[0.08em] text-muted uppercase">{domain.name}</p>
      <h1 className="mt-2 text-[28px] leading-tight font-bold">
        {project.number} {project.name}
      </h1>
      <p className="mt-3 text-base text-muted">{project.scenario}</p>
      <p className="mt-3 text-sm text-muted">{project.lessonCount} lessons</p>
      <ol className="mt-6 flex list-decimal flex-col gap-2 pl-5">
        {project.lessons.map((lesson) => (
          <li key={lesson.slug}>
            <Link
              href={`/path/${domain.slug}/${project.slug}/${lesson.slug}`}
              className="text-sm text-foreground outline-none hover:text-accent focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              {lesson.title}
            </Link>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-base">This project workspace is being built.</p>
      <Link
        href={`/path?domain=${domain.slug}`}
        className="mt-8 inline-flex h-9 items-center text-sm font-medium text-accent outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        Back to learning path
      </Link>
    </article>
  );
}
