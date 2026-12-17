import { gatherASystemFactSheet } from "./gather-a-system-fact-sheet";
import { mapTheServerDirectoryLayout } from "./map-the-server-directory-layout";
import type { LinuxProject } from "./types";

export const linuxProjects: LinuxProject[] = [gatherASystemFactSheet, mapTheServerDirectoryLayout];

export function findLinuxProject(path: string, module: string, project: string) {
  if (path !== "linux-administration") return null;
  return linuxProjects.find((item) => item.module === module && item.slug === project) ?? null;
}
