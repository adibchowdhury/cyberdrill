import type { LabId, MachineState } from "../types";

export type NetworkTask = {
  id: string;
  title: string;
  /** Lesson number in the module, as in the curriculum JSON. */
  lesson: number;
  check: (state: MachineState) => boolean;
};

export type NetworkProject = {
  path: "network-engineering";
  module: string;
  slug: string;
  /** Which simulated office this project runs in. */
  lab: LabId;
  ticket: { id: string; title: string; priority: string; from: string; request: string; requirements: string[] };
  tasks: NetworkTask[];
};
