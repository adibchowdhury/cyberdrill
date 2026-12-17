import { explainASuspiciousConnection } from "./explain-a-suspicious-connection";
import type { CyberProject } from "../types";

const projects: CyberProject[] = [explainASuspiciousConnection];

export function findCyberProject(path: string, phase: string, module: string, slug: string) {
  return projects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}
