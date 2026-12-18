/**
 * Scenario labs: a hands-on ticket without a simulator. A realistic situation (ticket, people and
 * evidence) plus parts the learner completes and the site checks. No free-text answers are scored.
 */

export type Choice = { id: string; label: string };

export type PartBase = {
  id: string;
  /** Lesson number in the module, as in the curriculum JSON; the explanation is tied to it. */
  lesson: number;
  prompt: string;
  /** Shown only after the part is answered correctly. */
  explanation: string;
};

/** Choose one answer. */
export type SinglePart = PartBase & { kind: "single"; options: Choice[]; answer: string };
/** Choose several answers. */
export type MultiPart = PartBase & { kind: "multi"; options: Choice[]; answer: string[] };
/** Put steps in order. `items` is the display order (not the answer); `answer` lists item ids in order. */
export type OrderPart = PartBase & { kind: "order"; items: Choice[]; answer: string[] };
/** Fill in a table by picking a value for each cell. */
export type TablePart = PartBase & {
  kind: "table";
  columns: string[];
  rows: { id: string; label: string; cells: { id: string; column: string }[] }[];
  options: Choice[];
  /** Cell id to option id. */
  answer: Record<string, string>;
};
/** Label a picture by picking a label for each marked spot. */
export type LabelPart = PartBase & {
  kind: "label";
  diagram: {
    title: string;
    nodes: { id: string; label: string; x: number; y: number }[];
    links: [string, string][];
    /** Numbered spots on the picture; `x`,`y` are on the same 0-100 grid as the nodes. */
    spots: { id: string; x: number; y: number }[];
  };
  options: Choice[];
  /** Spot id to option id. */
  answer: Record<string, string>;
};

export type ScenarioPart = SinglePart | MultiPart | OrderPart | TablePart | LabelPart;

export type ScenarioEvidence = { id: string; title: string; kind: "email" | "log" | "table" | "note"; body: string };

export type ScenarioProject = {
  path: string;
  module: string;
  slug: string;
  ticket: { id: string; title: string; priority: string; from: string; request: string; requirements: string[] };
  evidence: ScenarioEvidence[];
  parts: ScenarioPart[];
};

/** A learner's current answer to one part. Plain and serializable. */
export type Answer = string | string[] | Record<string, string>;

export const SCENARIO_STATE_VERSION = 1;

export type ScenarioState = {
  version: number;
  /** Answers as entered, including wrong ones. */
  answers: Record<string, Answer>;
  /** Part ids the learner has answered correctly. Only `checkPart` adds to this. */
  solved: Record<string, true>;
  /** Parts whose last check was wrong, so the screen can say "not yet". */
  wrong: Record<string, true>;
};
