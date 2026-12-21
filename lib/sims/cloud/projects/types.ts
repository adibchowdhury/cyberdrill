import type { CloudState } from "../types";

export type CloudProjectTask = {
  id: string;
  title: string;
  lessonSlug: string;
  check: (state: CloudState) => boolean;
};

export type CloudProject = {
  path: string;
  phase: string;
  module: string;
  slug: string;
  create: () => CloudState;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  tasks: CloudProjectTask[];
  /** Name of the notes file the learner documents the commands in. */
  notesFile: string;
  /** What the notes page asks for. A default runbook prompt is shown when absent. */
  notesHint?: string;
};
