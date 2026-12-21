import { currentOwner } from "../../progress/account";
import { SCENARIO_STATE_VERSION } from "./types";
import type { Answer, ScenarioState } from "./types";

/** Key under which a learner's lab is saved. The path is in the key so paths never share state. */
export function scenarioStorageKey(owner: string, path: string, project: string) {
  return `cyberdrill:sims:scenario:${path}:${owner}:${project}:v${SCENARIO_STATE_VERSION}`;
}

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);

function acceptAnswer(value: unknown): Answer | null {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.every((item) => typeof item === "string") ? (value as string[]) : null;
  if (isRecord(value) && Object.values(value).every((item) => typeof item === "string")) return value as Record<string, string>;
  return null;
}

export function acceptSavedScenario(value: unknown): ScenarioState | null {
  if (!isRecord(value) || value.version !== SCENARIO_STATE_VERSION) return null;
  if (!isRecord(value.answers) || !isRecord(value.solved) || !isRecord(value.wrong)) return null;
  const answers: Record<string, Answer> = {};
  for (const [key, item] of Object.entries(value.answers)) {
    const answer = acceptAnswer(item);
    if (answer !== null) answers[key] = answer;
  }
  const flags = (source: Record<string, unknown>) => Object.fromEntries(Object.keys(source).filter((key) => source[key] === true).map((key) => [key, true as const]));
  return { version: SCENARIO_STATE_VERSION, answers, solved: flags(value.solved), wrong: flags(value.wrong) };
}

export function serializeScenario(state: ScenarioState) {
  return JSON.stringify(state);
}

export function parseScenario(raw: string | null) {
  if (!raw) return null;
  try {
    return acceptSavedScenario(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** The signed-in learner's id, or "guest" (from the account session, see lib/progress/account.ts). */
export function scenarioOwnerId() {
  return currentOwner();
}
