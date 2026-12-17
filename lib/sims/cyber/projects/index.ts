import { explainASuspiciousConnection } from "./explain-a-suspicious-connection";
import { checkAFileDownloadIsGenuine } from "../download/project";
import type { DownloadProject } from "../download/types";
import type { CyberProject } from "../types";

const projects: CyberProject[] = [explainASuspiciousConnection];
const downloadProjects: DownloadProject[] = [checkAFileDownloadIsGenuine];

export function findCyberProject(path: string, phase: string, module: string, slug: string) {
  return projects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}

export function findDownloadProject(path: string, phase: string, module: string, slug: string) {
  return downloadProjects.find((project) => project.path === path && project.phase === phase && project.module === module && project.slug === slug) ?? null;
}

/** True when the Cybersecurity simulator has a working project for this module. */
export function hasCyberProject(path: string, phase: string, module: string, slug: string) {
  return findCyberProject(path, phase, module, slug) !== null || findDownloadProject(path, phase, module, slug) !== null;
}
