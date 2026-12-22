import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProLocked } from "@/components/access/pro-locked";
import { requireAccess } from "@/lib/access";
import { Suspense } from "react";
import { ProjectBrief } from "@/components/path/project-brief";
import { RecordVisit } from "@/components/path/record-visit";
import { pageMeta } from "@/lib/site";
import { findModuleProject, getCurriculum, nextModuleOf, phasePath, projectPath } from "@/lib/path/data";
import { learningPaths } from "@/lib/path/paths";
import { findPathSimulator } from "@/lib/sims/registry";

type Params = { path: string; phase: string; module: string; project: string };

export function generateStaticParams(): Params[] {
  return learningPaths
    .filter((path) => path.status === "available" && getCurriculum(path.slug))
    .flatMap((path) => {
      const curriculum = getCurriculum(path.slug);
      if (!curriculum) return [];
      return curriculum.phases.flatMap((phase) =>
        phase.modules.map((pathModule) => ({
          path: path.slug,
          phase: phase.slug,
          module: pathModule.slug,
          project: pathModule.project.slug,
        })),
      );
    });
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { path, phase, module: moduleSlug, project } = await params;
  const found = findModuleProject(path, phase, moduleSlug, project);
  if (!found) notFound();
  return {
    ...pageMeta(found.project.title, `Project for Module ${found.module.number}, ${found.module.title}: ${found.project.scenario}`),
    alternates: { canonical: projectPath(path, phase, moduleSlug, project) },
  };
}

export default function ProjectPage({ params }: { params: Promise<Params> }) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading project…</p>}>
      <ProjectDetails params={params} />
    </Suspense>
  );
}

async function ProjectDetails({ params }: { params: Promise<Params> }) {
  const { path: pathSlug, phase: phaseSlug, module: moduleSlug, project: projectSlug } = await params;
  const found = findModuleProject(pathSlug, phaseSlug, moduleSlug, projectSlug);
  if (!found) notFound();

  const { phase, module: pathModule, project } = found;
  const sim = findPathSimulator(pathSlug, phase.slug, pathModule.slug, project.slug);
  const href = projectPath(pathSlug, phase.slug, pathModule.slug, project.slug);
  const { allowed } = await requireAccess(pathModule.tier, href);
  if (!allowed) {
    const firstPhase = getCurriculum(pathSlug)?.phases[0];
    return (
      <ProLocked
        eyebrow={`Module ${pathModule.number} · Project`}
        title={project.title}
        what="This project"
        backHref={phasePath(pathSlug, firstPhase?.slug ?? phase.slug)}
        backLabel="Go to phase 1"
      />
    );
  }
  if (project.status === "available" && sim) {
    const following = nextModuleOf(pathSlug, phase.slug, pathModule.slug);
    return (
      <>
        <RecordVisit href={href} label={`Project: ${project.title}`} projectSlug={project.slug} />
        <sim.Simulator
          path={pathSlug}
          phase={phase.slug}
          module={pathModule.slug}
          project={project.slug}
          title={project.title}
          eyebrow={`${phase.title} · Project`}
          backHref={phasePath(pathSlug, phase.slug)}
          next={following ? { href: following.href, label: `Module ${following.module.number}: ${following.module.title}` } : undefined}
        />
      </>
    );
  }

  return <ProjectBrief pathSlug={pathSlug} phase={phase} pathModule={pathModule} project={project} />;
}
