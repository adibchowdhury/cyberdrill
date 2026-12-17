import type { ComponentType } from "react";
import { CloudSimulator } from "@/components/sims/cloud/cloud-simulator";
import { WindowsServer } from "@/components/sim/windows-server";
import { CyberSimulator } from "@/components/sims/cyber/cyber-sim";
import { findCloudProject } from "@/lib/sims/cloud/projects";
import { findSimProject } from "@/lib/sim/projects";
import { LinuxServer } from "@/components/sims/linux/linux-server";
import { findLinuxProject } from "@/lib/sims/linux/projects";
import { hasCyberProject } from "@/lib/sims/cyber/projects";
import { NetworkLab } from "@/components/sims/network/network-lab";
import { findNetworkProject } from "@/lib/sims/network/projects";

/** What the project page passes to a path's simulator. */
export type SimulatorProps = {
  path: string;
  phase: string;
  module: string;
  project: string;
  title: string;
  eyebrow: string;
  backHref: string;
};

export type PathSimulator = {
  /** The learning path slug, as in `lib/path/paths.ts`. */
  path: string;
  /** True when this simulator has a working project for this module. */
  hasProject: (phase: string, module: string, project: string) => boolean;
  /** The full-screen simulator the project page renders. */
  Simulator: ComponentType<SimulatorProps>;
};

/**
 * One entry per learning path that has a simulator. Each path's simulator agent adds its own
 * entry (one import and one line in the list) the first time its simulator has a working project.
 */
const simulators: PathSimulator[] = [
  {
    path: "windows-administration",
    hasProject: (phase, module, project) => findSimProject("windows-administration", phase, module, project) !== null,
    Simulator: WindowsServer,
  },
  {
    path: "linux-administration",
    hasProject: (_phase, module, project) => findLinuxProject("linux-administration", module, project) !== null,
    Simulator: LinuxServer,
  },
  {
    path: "cybersecurity",
    hasProject: (phase, module, project) => hasCyberProject("cybersecurity", phase, module, project),
    Simulator: CyberSimulator,
  },
  {
    path: "cloud-administration",
    hasProject: (phase, module, project) => findCloudProject("cloud-administration", phase, module, project) !== null,
    Simulator: CloudSimulator,
  },
  {
    path: "network-engineering",
    hasProject: (_phase, module, project) => findNetworkProject("network-engineering", module, project) !== null,
    Simulator: NetworkLab,
  },
];

export function findPathSimulator(path: string, phase: string, module: string, project: string) {
  return simulators.find((sim) => sim.path === path && sim.hasProject(phase, module, project)) ?? null;
}
