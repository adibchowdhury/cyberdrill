import type { ScenarioProject } from "../types";
import { scenarioProjects as cloud } from "./cloud-administration";
import { scenarioProjects as cyber } from "./cybersecurity";
import { scenarioProjects as linux } from "./linux-administration";
import { scenarioProjects as network } from "./network-engineering";
import { scenarioProjects as windows } from "./windows-administration";

export const allScenarioProjects: ScenarioProject[] = [...windows, ...network, ...linux, ...cyber, ...cloud];

export function findScenarioProject(path: string, module: string, project: string) {
  return allScenarioProjects.find((item) => item.path === path && item.module === module && item.slug === project) ?? null;
}
