import type { MachineState } from "../types";

export type LinuxTask = {
  id: string;
  title: string;
  /** Lesson number in the module, as in the curriculum JSON. */
  lesson: number;
  check: (state: MachineState) => boolean;
};

export type LinuxProject = {
  path: "linux-administration";
  module: string;
  slug: string;
  ticket: { id: string; title: string; priority: string; from: string; request: string; requirements: string[] };
  tasks: LinuxTask[];
  /** Adds the files this project starts with. Runs once, on a fresh machine. */
  seed?: (state: MachineState) => void;
};
