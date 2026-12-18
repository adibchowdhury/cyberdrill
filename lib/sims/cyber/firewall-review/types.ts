export const FIREWALL_STATE_VERSION = 1;

export type FirewallTool = "rules" | "state" | "policy" | "plan";
export type RuleClass = "" | "needed" | "too-broad" | "unused" | "shadowed" | "dangerous";

export type FirewallState = {
  version: number;
  project: string;
  tool: FirewallTool;
  viewed: FirewallTool[];
  /** The learner's finding for each rule of the old rule base, by rule id. */
  classified: Record<string, RuleClass>;
  /** Answers to the two questions on stateful filtering, by question id. */
  stateAnswers: Record<string, string>;
  /** The rule order in the proposed policy, first match first. */
  order: string[];
  /** Whether each rule is switched on in the proposed policy. */
  enabled: Record<string, boolean>;
  /** Steps the learner put in the change plan, by step id. */
  steps: string[];
  note: string;
  completedAt: string | null;
};

export type FirewallAction =
  | { type: "tool.open"; tool: FirewallTool }
  | { type: "rule.classify"; id: string; value: RuleClass }
  | { type: "state.answer"; question: string; value: string }
  | { type: "rule.move"; id: string; direction: "up" | "down" }
  | { type: "rule.toggle"; id: string }
  | { type: "step.toggle"; id: string }
  | { type: "note.set"; value: string }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type FirewallTask = {
  id: string;
  title: string;
  lesson: number;
  lessonSlug: string;
  check: (state: FirewallState) => boolean;
};

export type FirewallProject = {
  kind: "firewall-review";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  tasks: FirewallTask[];
  initial: () => FirewallState;
};
