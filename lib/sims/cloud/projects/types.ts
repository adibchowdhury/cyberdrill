import type { CloudState } from "../types";

export type CloudProjectTask = {
  id: string;
  title: string;
  lessonSlug: string;
  check: (state: CloudState) => boolean;
  /** A nudge from the lynx that points the way without giving the answer. Shown when the learner seems stuck. */
  hint?: string;
  /** A gentle correction when the learner's work is close but wrong. Only called while the task is not done. */
  note?: (state: CloudState) => string | null;
};

export type CloudProject = {
  path: string;
  phase: string;
  module: string;
  slug: string;
  create: () => CloudState;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  tasks: CloudProjectTask[];
  /** True when the portal opens on the live resource map and the project ends with a downloadable report. */
  map?: { subscriptions: string[] };
  /** Name of the notes file the learner documents the commands in. */
  notesFile: string | null;
  /** What the notes page asks for. A default runbook prompt is shown when absent. */
  notesHint?: string;
};
