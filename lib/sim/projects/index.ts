import { buildAWindowsServer } from "./build-a-windows-server";
import type { SimProject } from "./types";

const projects: SimProject[] = [buildAWindowsServer];

export function findSimProject(domain: string, slug: string) {
  return projects.find((project) => project.domain === domain && project.slug === slug) ?? null;
}
