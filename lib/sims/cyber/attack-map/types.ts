import type { StageId } from "./scenario";

export const ATTACK_MAP_STATE_VERSION = 1;

export type AttackMapTool = "report" | "stages" | "tactics" | "controls" | "map";

export type AttackMapState = {
  version: number;
  project: string;
  tool: AttackMapTool;
  viewed: AttackMapTool[];
  /** Event ids in the order the learner has laid them out. */
  order: StageId[];
  /** The Kill Chain stage the learner named for each event. */
  stageOf: Partial<Record<StageId, string>>;
  /** The ATT&CK tactic chosen for each event. */
  tacticOf: Partial<Record<StageId, string>>;
  /** The control chosen for each event: a control id or "gap". */
  controlOf: Partial<Record<StageId, string>>;
  completedAt: string | null;
};

export type AttackMapAction =
  | { type: "tool.open"; tool: AttackMapTool }
  | { type: "order.move"; id: string; direction: "up" | "down" }
  | { type: "stage.set"; id: string; value: string }
  | { type: "tactic.set"; id: string; value: string }
  | { type: "control.set"; id: string; value: string }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type AttackMapTask = {
  id: string;
  title: string;
  lesson: number;
  lessonSlug: string;
  check: (state: AttackMapState) => boolean;
};

export type AttackMapProject = {
  kind: "attack-map";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  tasks: AttackMapTask[];
  initial: () => AttackMapState;
};
