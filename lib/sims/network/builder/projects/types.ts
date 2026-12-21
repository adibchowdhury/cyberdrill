import type { BuilderState } from "../types";
import type { StartCable, StartDevice } from "../engine";

export type BuilderTask = {
  id: string;
  title: string;
  /** Lesson number in the module, as in the curriculum JSON. */
  lesson: number;
  check: (state: BuilderState) => boolean;
};

/** A project the learner does on the network builder canvas. */
export type BuilderProject = {
  path: "network-engineering";
  module: string;
  slug: string;
  ticket: { id: string; title: string; priority: string; from: string; request: string; requirements: string[] };
  /** The devices and cables already in place when the ticket opens. */
  devices: StartDevice[];
  cables: StartCable[];
  /** Short facts shown with the ticket (addresses to use, what is already installed). */
  facts: string[];
  tasks: BuilderTask[];
  /** A traced path to show once the learner has proved it, as `from` device name kind and the target address. */
  pathTarget?: string;
};
