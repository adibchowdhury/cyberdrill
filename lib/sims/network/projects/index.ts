import { explainASlowFlatNetwork } from "./explain-a-slow-flat-network";
import type { NetworkProject } from "./types";

export const networkProjects: NetworkProject[] = [explainASlowFlatNetwork];

export function findNetworkProject(path: string, module: string, project: string) {
  if (path !== "network-engineering") return null;
  return networkProjects.find((item) => item.module === module && item.slug === project) ?? null;
}
