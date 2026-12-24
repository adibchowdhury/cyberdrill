import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProjectCatalog } from "@/components/projects/project-catalog";
import { getViewer } from "@/lib/access";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = {
  ...pageMeta("Projects", "Hands-on projects from every learning path. Each one is a realistic task you complete in a simulated environment."),
  alternates: { canonical: "/projects" },
};

export const instant = false;

/** The catalog is for signed-in learners; signed-out visitors see the sample projects on /path instead. */
export default async function ProjectsPage() {
  const viewer = await getViewer();
  if (!viewer.signedIn) redirect("/path#projects");
  return <ProjectCatalog />;
}
