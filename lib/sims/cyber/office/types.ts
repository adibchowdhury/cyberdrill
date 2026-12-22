import type { Placements } from "../../../scenes/types";

export const OFFICE_STATE_VERSION = 2;

export type FindingKind = "vulnerability" | "threat";

export type OfficeState = {
  version: number;
  project: string;
  /** Item id to slot id: CIA tags and controls the learner has dropped into the scene. */
  placements: Placements;
  /** Objects the learner has opened and read, in the order they did it. */
  inspected: string[];
  /** What the learner logged each inspected object as. */
  logged: Record<string, FindingKind>;
  /** True once the learner has downloaded the report. */
  reportDownloaded: boolean;
  completedAt: string | null;
};

export type OfficeAction =
  | { type: "inspect"; id: string }
  | { type: "place"; item: string; slot: string }
  | { type: "unplace"; item: string }
  | { type: "log"; id: string; kind: FindingKind }
  | { type: "unlog"; id: string }
  | { type: "report.download"; at: string }
  | { type: "reset" };

export type OfficeTask = {
  id: string;
  title: string;
  lesson: number;
  lessonSlug: string;
  /** A nudge from the lynx when the learner has been on this task a while. Points the way, never gives the answer. */
  hint: string;
  check: (state: OfficeState) => boolean;
};

export type OfficeProject = {
  kind: "office";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  tasks: OfficeTask[];
  initial: () => OfficeState;
};
