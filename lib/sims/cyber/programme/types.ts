export const PROGRAMME_STATE_VERSION = 1;

export type ProgrammeTool = "profile" | "frameworks" | "assessment" | "policies";
export type FunctionId = "govern" | "identify" | "protect" | "detect" | "respond" | "recover";
export type FrameworkKind = "" | "guidance" | "certifiable" | "attestation" | "contractual";
export type SafeguardStatus = "" | "done" | "partly" | "not-done";
export type LayerKind = "" | "policy" | "standard" | "procedure" | "guideline";

export type GapTask = { outcome: string; owner: string; due: string };

export type PolicyDraft = {
  owner: string;
  scope: string;
  review: string;
  rule: string;
};

export type ProgrammeState = {
  version: number;
  project: string;
  tool: ProgrammeTool;
  viewed: ProgrammeTool[];
  /** The kind of each framework, by framework id. */
  kinds: Record<string, FrameworkKind>;
  /** The framework the learner recommends ("" until chosen). */
  pick: string;
  /** Reasons the learner gives for the pick, by reason id. */
  reasons: string[];
  /** The CSF Function each current practice belongs to, by practice id. */
  mapping: Record<string, FunctionId | "">;
  /** The status the learner gives each first-win safeguard, by id. */
  statuses: Record<string, SafeguardStatus>;
  /** A task for each Function's gap, by Function id. */
  gaps: Record<string, GapTask>;
  /** The policies the learner will write first, by policy id. */
  chosen: string[];
  /** The draft for each chosen policy, by policy id. */
  drafts: Record<string, PolicyDraft>;
  /** The layer the learner gives each sample document, by document id. */
  layers: Record<string, LayerKind>;
  completedAt: string | null;
};

export type ProgrammeAction =
  | { type: "tool.open"; tool: ProgrammeTool }
  | { type: "kind.set"; id: string; value: FrameworkKind }
  | { type: "pick.set"; value: string }
  | { type: "reason.toggle"; id: string }
  | { type: "practice.map"; id: string; value: FunctionId | "" }
  | { type: "safeguard.set"; id: string; value: SafeguardStatus }
  | { type: "gap.set"; fn: FunctionId; field: keyof GapTask; value: string }
  | { type: "policy.toggle"; id: string }
  | { type: "draft.set"; id: string; field: keyof PolicyDraft; value: string }
  | { type: "layer.set"; id: string; value: LayerKind }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type ProgrammeTask = {
  id: string;
  title: string;
  lesson: number;
  lessonSlug: string;
  check: (state: ProgrammeState) => boolean;
};

export type ProgrammeProject = {
  kind: "programme";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  tasks: ProgrammeTask[];
  initial: () => ProgrammeState;
};
