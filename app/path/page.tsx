import type { Metadata } from "next";
import { LearnerPaths } from "@/components/path/learner-paths";
import { PathsHero } from "@/components/path/paths-hero";
import { ProjectsShowcase } from "@/components/path/projects-showcase";
import { getViewer } from "@/lib/access";
import { learningPaths } from "@/lib/path/paths";
import { roomPaths } from "@/lib/path/room";
import { unpublishedLessonKeys } from "@/lib/progress/published";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = {
  ...pageMeta("Learning paths", "Choose your direction. Build the skills. Advance your career."),
  alternates: { canonical: "/path" },
};

// The page is sent whole, not streamed: links to /path#projects need the sample projects to be there to scroll to.
export const instant = false;

/** Learners see their own progress. Signed-out visitors choose a path at the desk and see sample projects. */
export default async function PathPage() {
  const viewer = await getViewer();
  if (viewer.signedIn) {
    return (
      <LearnerPaths
        paths={learningPaths
          .filter((path) => path.status === "available")
          .map(({ slug, title, illustration, color }) => ({ slug, title, illustration, color, unpublished: unpublishedLessonKeys(slug) }))}
      />
    );
  }
  const paths = roomPaths();
  return (
    <>
      <PathsHero paths={paths} />
      <ProjectsShowcase paths={paths} />
    </>
  );
}
