import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { WindowsServer } from "@/components/sim/windows-server";
import { findModuleProject, phases } from "@/lib/path/data";
import { findSimProject } from "@/lib/sim/projects";
import { buildAWindowsServer } from "@/lib/sim/projects/build-a-windows-server";

type Params = { phase: string; module: string; project: string };

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function generateStaticParams(): Params[] {
  return phases.flatMap((phase) =>
    phase.modules.flatMap((pathModule) =>
      pathModule.project.status === "available"
        ? [{ phase: phase.slug, module: pathModule.slug, project: pathModule.project.slug }]
        : [],
    ),
  );
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { phase, module: moduleSlug, project } = await params;
  const found = findModuleProject(phase, moduleSlug, project);
  if (!found) notFound();
  return { title: found.project.title };
}

export default function ProjectPage({ params }: { params: Promise<Params> }) {
  return (
    <Suspense fallback={<p className="text-sm text-white">Loading project…</p>}>
      <ProjectDetails params={params} />
    </Suspense>
  );
}

async function ProjectDetails({ params }: { params: Promise<Params> }) {
  const { phase: phaseSlug, module: moduleSlug, project: projectSlug } = await params;
  const found = findModuleProject(phaseSlug, moduleSlug, projectSlug);
  if (!found) notFound();

  const { phase, project } = found;
  const sim = findSimProject(buildAWindowsServer.domain, project.slug);
  if (sim) {
    return (
      <WindowsServer
        domain={buildAWindowsServer.domain}
        project={project.slug}
        title={project.title}
        eyebrow={`${phase.title} · Project`}
        backHref={`/path?phase=${phase.slug}`}
      />
    );
  }

  return (
    <article>
      <p className="text-xs font-medium tracking-[0.08em] text-muted uppercase">Phase {phase.number}</p>
      <h1 className="mt-2 text-[28px] leading-tight font-bold">{project.title}</h1>
      <p className="mt-6 text-base">This project workspace is being built.</p>
      <Link
        href={`/path?phase=${phase.slug}`}
        className={`mt-8 inline-flex h-9 items-center text-sm font-medium text-accent hover:underline ${focusRing}`}
      >
        Back to path
      </Link>
    </article>
  );
}
