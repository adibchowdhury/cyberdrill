/**
 * Office physical security review: the learner walks a floor plan, inspects each area and changes the
 * controls there. Plain, serializable state that changes only through `applyAction` in `engine.ts`.
 * Everything is invented; no real building system is touched.
 */
export const PHYSICAL_STATE_VERSION = 1;

export type PhysicalTab = "plan" | "questions";
export const PHYSICAL_TABS: PhysicalTab[] = ["plan", "questions"];

export type SpotId = "front-door" | "lobby" | "reception" | "rear-door" | "meeting-room" | "server-cupboard" | "storeroom";

export type PhysicalState = {
  version: number;
  project: string;
  tab: PhysicalTab;
  spot: SpotId;
  /** Areas the learner has walked up to and inspected. */
  inspected: SpotId[];
  /** The value chosen for each control (setting id to option id). */
  settings: Record<string, string>;
  /** Answers to the closing questions (question id to option id). */
  answers: Record<string, string>;
  message: string;
  completedAt: string | null;
};

export type PhysicalAction =
  | { type: "tab.open"; tab: PhysicalTab }
  | { type: "spot.open"; spot: SpotId }
  | { type: "spot.inspect"; spot: SpotId }
  | { type: "setting.set"; id: string; value: string }
  | { type: "answer.set"; id: string; value: string }
  | { type: "ticket.submit"; at: string }
  | { type: "reset" };

export type PhysicalTask = { id: string; title: string; lesson: number; lessonSlug: string; check: (state: PhysicalState) => boolean };

export type PhysicalProject = {
  kind: "physical";
  path: string;
  phase: string;
  module: string;
  slug: string;
  ticket: { id: string; priority: string; from: string; title: string; request: string; requirements: string[] };
  tasks: PhysicalTask[];
  initial: () => PhysicalState;
};
