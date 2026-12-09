import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RecordVisit } from "@/components/path/record-visit";
import { WindowsServer } from "@/components/sim/windows-server";
import { findModuleProject, getCurriculum, phasePath, projectPath } from "@/lib/path/data";
import { learningPaths } from "@/lib/path/paths";
import { findSimProject } from "@/lib/sim/projects";

type Params = { path: string; phase: string; module: string; project: string };

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function generateStaticParams(): Params[] {
  return learningPaths
    .filter((path) => path.status === "available" && getCurriculum(path.slug))
    .flatMap((path) => {
      const curriculum = getCurriculum(path.slug);
      if (!curriculum) return [];
      return curriculum.phases.flatMap((phase) =>
        phase.modules.flatMap((pathModule) =>
          pathModule.project.status === "available"
            ? [{ path: path.slug, phase: phase.slug, module: pathModule.slug, project: pathModule.project.slug }]
            : [],
        ),
      );
    });
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { path, phase, module: moduleSlug, project } = await params;
  const found = findModuleProject(path, phase, moduleSlug, project);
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
  const { path: pathSlug, phase: phaseSlug, module: moduleSlug, project: projectSlug } = await params;
  const found = findModuleProject(pathSlug, phaseSlug, moduleSlug, projectSlug);
  if (!found) notFound();

  const { phase, module: pathModule, project } = found;
  const sim = findSimProject(pathSlug, phase.slug, pathModule.slug, project.slug);
  const href = projectPath(pathSlug, phase.slug, pathModule.slug, project.slug);
  if (sim) {
    return (
      <>
        <RecordVisit href={href} label={`Project: ${project.title}`} projectSlug={project.slug} />
        <WindowsServer
          path={sim.path}
          phase={sim.phase}
          module={sim.module}
          project={sim.slug}
          title={project.title}
          eyebrow={`${phase.title} · Project`}
          backHref={phasePath(pathSlug, phase.slug)}
        />
      </>
    );
  }

  return (
    <article>
      <RecordVisit href={href} label={`Project: ${project.title}`} projectSlug={project.slug} />
      <p className="text-xs font-medium tracking-[0.08em] text-muted uppercase">Phase {phase.number}</p>
      <h1 className="mt-2 text-[28px] leading-tight font-bold">{project.title}</h1>
      <p className="mt-6 text-base">This project workspace is being built.</p>
      <Link
        href={phasePath(pathSlug, phase.slug)}
        className={`mt-8 inline-flex h-9 items-center text-sm font-medium text-accent hover:underline ${focusRing}`}
      >
        Back to path
      </Link>
    </article>
  );
}
