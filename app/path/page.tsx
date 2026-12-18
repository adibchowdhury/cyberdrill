import type { Metadata } from "next";
import { ServerRoom } from "@/components/path/server-room";
import { ProjectsShowcase } from "@/components/path/projects-showcase";
import { roomPaths } from "@/lib/path/room";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = {
  ...pageMeta("Learning paths", "Choose your direction. Build the skills. Advance your career."),
  alternates: { canonical: "/path" },
};

export default function PathPage() {
  const paths = roomPaths();
  return (
    <>
      <ServerRoom paths={paths} />
      <ProjectsShowcase paths={paths} />
    </>
  );
}
