import { SCENARIO_STATE_VERSION } from "./types";
import type { Answer, ScenarioPart, ScenarioProject, ScenarioState } from "./types";

export function createScenarioState(): ScenarioState {
  return { version: SCENARIO_STATE_VERSION, answers: {}, solved: {}, wrong: {} };
}

const sameSet = (a: string[], b: string[]) => a.length === b.length && new Set(a).size === a.length && b.every((id) => a.includes(id));

const sameMap = (a: Record<string, string>, b: Record<string, string>) => {
  const keys = Object.keys(b);
  return Object.keys(a).length === keys.length && keys.every((key) => a[key] === b[key]);
};

/** True when `answer` is the one correct answer of `part`. */
export function isCorrect(part: ScenarioPart, answer: Answer | undefined): boolean {
  if (answer === undefined) return false;
  switch (part.kind) {
    case "single":
      return typeof answer === "string" && answer === part.answer;
    case "multi":
      return Array.isArray(answer) && sameSet(answer, part.answer);
    case "order":
      return Array.isArray(answer) && answer.length === part.answer.length && answer.every((id, index) => id === part.answer[index]);
    case "table":
    case "label":
      return typeof answer === "object" && !Array.isArray(answer) && sameMap(answer, part.answer);
  }
}

/** Whether the learner has filled in everything the part asks for (so Check can be pressed). */
export function isComplete(part: ScenarioPart, answer: Answer | undefined): boolean {
  if (answer === undefined) return false;
  switch (part.kind) {
    case "single":
      return typeof answer === "string" && answer !== "";
    case "multi":
      return Array.isArray(answer) && answer.length > 0;
    case "order":
      return Array.isArray(answer) && answer.length === part.items.length && answer.every(Boolean) && new Set(answer).size === answer.length;
    case "table":
    case "label":
      return typeof answer === "object" && !Array.isArray(answer) && Object.keys(part.answer).every((cell) => Boolean(answer[cell]));
  }
}

/** Records the learner's answer. Changing an answer after it was solved does not undo the solve. */
export function setAnswer(state: ScenarioState, partId: string, answer: Answer): ScenarioState {
  if (state.solved[partId]) return state;
  const wrong = { ...state.wrong };
  delete wrong[partId];
  return { ...state, answers: { ...state.answers, [partId]: answer }, wrong };
}

/** Checks the learner's current answer to one part. A part is solved only by a correct answer. */
export function checkPart(project: ScenarioProject, state: ScenarioState, partId: string): ScenarioState {
  const part = project.parts.find((item) => item.id === partId);
  if (!part || state.solved[partId]) return state;
  const answer = state.answers[partId];
  if (!isComplete(part, answer)) return state;
  if (isCorrect(part, answer)) {
    const wrong = { ...state.wrong };
    delete wrong[partId];
    return { ...state, solved: { ...state.solved, [partId]: true }, wrong };
  }
  return { ...state, wrong: { ...state.wrong, [partId]: true } };
}

export function solvedCount(project: ScenarioProject, state: ScenarioState) {
  return project.parts.filter((part) => state.solved[part.id]).length;
}

/** The project is complete only when every part is correct. */
export function isProjectComplete(project: ScenarioProject, state: ScenarioState) {
  return project.parts.length > 0 && solvedCount(project, state) === project.parts.length;
}
