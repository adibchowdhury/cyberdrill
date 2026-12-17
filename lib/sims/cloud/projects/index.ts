import { listResourcesWithoutThePortal } from "./list-resources-without-the-portal";
import type { CloudProject } from "./types";

const projects: CloudProject[] = [listResourcesWithoutThePortal];

export function findCloudProject(path: string, phase: string, module: string, project: string) {
  return projects.find((item) => item.path === path && item.phase === phase && item.module === module && item.slug === project) ?? null;
}

export function allCloudProjects() {
  return projects;
}
