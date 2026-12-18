export const BRIEFING_STATE_VERSION = 1;

export type BriefingTool = "assets" | "case" | "controls" | "briefing";
export type CiaProperty = "" | "confidentiality" | "integrity" | "availability";
export type StatementKind = "" | "threat" | "vulnerability" | "risk" | "control";

export type BriefingState = {
  version: number;
  project: string;
  tool: BriefingTool;
  viewed: BriefingTool[];
  /** The property the learner says matters most, by asset id. */
  assetProperty: Record<string, CiaProperty>;
  /** How the learner classified each statement of the invoice fraud case, by statement id. */
  classified: Record<string, StatementKind>;
  /** Controls the learner recommends, by control id. */
  recommended: string[];
  note: string;
  completedAt: string | null;
};

export type BriefingAction =
  | { type: "tool.open"; tool: BriefingTool }
  | { type: "asset.set"; id: string; value: CiaProperty }
  | { type: "statement.set"; id: string; value: StatementKind }
  | { type: "control.toggle"; id: string }
  | { type: "note.set"; value: string }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type BriefingTask = {
  id: string;
  title: string;
  lesson: number;
  lessonSlug: string;
  check: (state: BriefingState) => boolean;
};

export type BriefingProject = {
  kind: "briefing";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  tasks: BriefingTask[];
  initial: () => BriefingState;
};
