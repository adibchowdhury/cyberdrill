import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ProjectCatalog } from "@/components/projects/project-catalog";
import { getViewer } from "@/lib/access";
import { pageMeta } from "@/lib/site";

const description = "Hands-on projects from every learning path. Each one is a realistic task you complete in a simulated environment.";

export const metadata: Metadata = {
  ...pageMeta("Projects", description),
  alternates: { canonical: "/projects" },
};

export default function ProjectsPage() {
  return (
    <Suspense fallback={null}>
      <ProjectsForViewer />
    </Suspense>
  );
}

/** The catalog is for signed-in learners; signed-out visitors see the sample projects on /path instead. */
async function ProjectsForViewer() {
  const viewer = await getViewer();
  if (!viewer.signedIn) redirect("/path#projects");
  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">Projects</h1>
      <p className="mt-3 max-w-3xl text-base leading-7 text-muted">{description}</p>
      <ProjectCatalog showDetails />
    </div>
  );
}
