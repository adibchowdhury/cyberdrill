import { buildAWindowsServer } from "./build-a-windows-server";
import type { SimProject } from "./types";

const projects: SimProject[] = [buildAWindowsServer];

export function findSimProject(path: string, phase: string, module: string, slug: string) {
  return projects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}
