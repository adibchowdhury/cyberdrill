import type { Metadata } from "next";
import { pageContainerClass } from "@/components/layout/page-container";
import { ProjectCatalog } from "@/components/projects/project-catalog";
import { ProjectsLanding } from "@/components/projects/projects-landing";
import { getViewer } from "@/lib/access";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = {
  ...pageMeta("Projects", "Hands-on projects from every learning path. Each one is a realistic task you complete in a simulated environment."),
  alternates: { canonical: "/projects" },
};

export const instant = false;

/** Signed-in learners get the catalog. Signed-out visitors see what the projects are and how they help in a job search. */
export default async function ProjectsPage() {
  const viewer = await getViewer();
  if (!viewer.signedIn) return <ProjectsLanding />;
  return (
    <div className={`${pageContainerClass} py-8`}>
      <ProjectCatalog />
    </div>
  );
}
