import { ACCEPTED_PICKS, DOCUMENTS, FRAMEWORKS, FUNCTIONS, OUTCOMES, PEOPLE, POLICIES, PRACTICES, REASONS, SAFEGUARDS, TODAY, VAGUE_WORDS } from "./scenario";
import type { FunctionId, GapTask, PolicyDraft, ProgrammeAction, ProgrammeProject, ProgrammeState, ProgrammeTool } from "./types";

const MAX_TEXT = 1500;
export const PROGRAMME_TOOLS: ProgrammeTool[] = ["profile", "frameworks", "assessment", "policies"];
const KINDS = ["", "guidance", "certifiable", "attestation", "contractual"];
const STATUSES = ["", "done", "partly", "not-done"];
const LAYERS = ["", "policy", "standard", "procedure", "guideline"];
const GAP_FIELDS: (keyof GapTask)[] = ["outcome", "owner", "due"];
const DRAFT_FIELDS: (keyof PolicyDraft)[] = ["owner", "scope", "review", "rule"];

export function isProgrammeTool(value: string): value is ProgrammeTool {
  return (PROGRAMME_TOOLS as string[]).includes(value);
}

const functionIds = FUNCTIONS.map((fn) => fn.id) as string[];

/** True for a real calendar date written YYYY-MM-DD. */
function isDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function addYear(value: string) {
  return `${Number(value.slice(0, 4)) + 1}${value.slice(4)}`;
}

export function applyAction(project: ProgrammeProject, state: ProgrammeState, action: ProgrammeAction): ProgrammeState {
  switch (action.type) {
    case "tool.open":
      return { ...state, tool: action.tool, viewed: state.viewed.includes(action.tool) ? state.viewed : [...state.viewed, action.tool] };
    case "kind.set": {
      if (!FRAMEWORKS.some((framework) => framework.id === action.id) || !KINDS.includes(action.value)) return state;
      return { ...state, kinds: { ...state.kinds, [action.id]: action.value } };
    }
    case "pick.set": {
      if (action.value !== "" && !FRAMEWORKS.some((framework) => framework.id === action.value)) return state;
      return { ...state, pick: action.value };
    }
    case "reason.toggle": {
      if (!REASONS.some((reason) => reason.id === action.id)) return state;
      return { ...state, reasons: state.reasons.includes(action.id) ? state.reasons.filter((id) => id !== action.id) : [...state.reasons, action.id] };
    }
    case "practice.map": {
      if (!PRACTICES.some((practice) => practice.id === action.id) || (action.value !== "" && !functionIds.includes(action.value))) return state;
      return { ...state, mapping: { ...state.mapping, [action.id]: action.value } };
    }
    case "safeguard.set": {
      if (!SAFEGUARDS.some((safeguard) => safeguard.id === action.id) || !STATUSES.includes(action.value)) return state;
      return { ...state, statuses: { ...state.statuses, [action.id]: action.value } };
    }
    case "gap.set": {
      if (!functionIds.includes(action.fn) || !GAP_FIELDS.includes(action.field)) return state;
      if (action.field === "outcome" && action.value !== "" && !OUTCOMES.some((outcome) => outcome.id === action.value)) return state;
      if (action.field === "owner" && action.value !== "" && !PEOPLE.some((person) => person.id === action.value)) return state;
      const current = state.gaps[action.fn] ?? { outcome: "", owner: "", due: "" };
      return { ...state, gaps: { ...state.gaps, [action.fn]: { ...current, [action.field]: action.value.slice(0, 40) } } };
    }
    case "policy.toggle": {
      if (!POLICIES.some((policy) => policy.id === action.id)) return state;
      if (state.chosen.includes(action.id)) return { ...state, chosen: state.chosen.filter((id) => id !== action.id) };
      return { ...state, chosen: [...state.chosen, action.id] };
    }
    case "draft.set": {
      if (!POLICIES.some((policy) => policy.id === action.id) || !DRAFT_FIELDS.includes(action.field)) return state;
      if (action.field === "owner" && action.value !== "" && !PEOPLE.some((person) => person.id === action.value)) return state;
      const current = state.drafts[action.id] ?? { owner: "", scope: "", review: "", rule: "" };
      return { ...state, drafts: { ...state.drafts, [action.id]: { ...current, [action.field]: action.value.slice(0, MAX_TEXT) } } };
    }
    case "layer.set": {
      if (!DOCUMENTS.some((doc) => doc.id === action.id) || !LAYERS.includes(action.value)) return state;
      return { ...state, layers: { ...state.layers, [action.id]: action.value } };
    }
    case "ticket.submit":
      return state.completedAt || !project.tasks.every((task) => task.check(state)) ? state : { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
  }
}

/** Percentage of first-win safeguards that are done (partly done does not count, as lesson 3 explains). */
export function progressPercent(state: ProgrammeState) {
  const done = SAFEGUARDS.filter((safeguard) => state.statuses[safeguard.id] === "done").length;
  return Math.round((done / SAFEGUARDS.length) * 100);
}

/** How many current practices the learner has put in each Function. */
export function functionCounts(state: ProgrammeState): Record<FunctionId, number> {
  const counts = Object.fromEntries(FUNCTIONS.map((fn) => [fn.id, 0])) as Record<FunctionId, number>;
  for (const practice of PRACTICES) {
    const fn = state.mapping[practice.id];
    if (fn) counts[fn] += 1;
  }
  return counts;
}

/** The Functions with no current practice: the gaps the learner's own mapping shows. */
export function emptyFunctions(state: ProgrammeState): FunctionId[] {
  const counts = functionCounts(state);
  return FUNCTIONS.filter((fn) => counts[fn.id] === 0).map((fn) => fn.id);
}

export function mappingComplete(state: ProgrammeState) {
  return PRACTICES.every((practice) => state.mapping[practice.id] === practice.fn);
}

export function gapsDone(state: ProgrammeState) {
  if (!mappingComplete(state)) return false;
  const empty = emptyFunctions(state);
  if (empty.length === 0) return false;
  return empty.every((fn) => {
    const gap = state.gaps[fn];
    if (!gap) return false;
    const outcome = OUTCOMES.find((candidate) => candidate.id === gap.outcome);
    return outcome?.fn === fn && gap.owner !== "" && isDate(gap.due) && gap.due >= TODAY;
  });
}

/** A plain hint about one Function's gap task, or null when it is sound. */
export function gapFeedback(state: ProgrammeState, fn: FunctionId): string | null {
  const gap = state.gaps[fn];
  if (!gap || (!gap.outcome && !gap.owner && !gap.due)) return null;
  const outcome = OUTCOMES.find((candidate) => candidate.id === gap.outcome);
  if (!outcome) return "Choose the outcome this task delivers.";
  if (outcome.fn !== fn) return "That outcome belongs to a different Function. Pick one that closes this gap.";
  if (!gap.owner) return "A task needs an owner.";
  if (!isDate(gap.due)) return "Enter the due date as YYYY-MM-DD.";
  if (gap.due < TODAY) return `The due date is in the past. Today is ${TODAY}.`;
  return null;
}

export function reasonsFeedback(state: ProgrammeState): string | null {
  if (!state.pick) return "Choose the framework you would start from.";
  if (!ACCEPTED_PICKS.includes(state.pick)) {
    if (state.pick === "iso") return "ISO/IEC 27001 can be certified, but the firm has no security staff, no audit budget and no customer who requires a certificate this year. It is a later step.";
    if (state.pick === "soc2") return "A SOC 2 report is an auditor's attestation, not a starting framework. Nobody here has asked for one.";
    return "PCI DSS applies to organisations that handle card payments. Ashdown takes none.";
  }
  const picked = REASONS.filter((reason) => state.reasons.includes(reason.id));
  const wrong = picked.find((reason) => !reason.sound);
  if (wrong) return `Check this reason against the firm profile and the lessons: "${wrong.text}"`;
  if (!picked.some((reason) => reason.id === "no-requirement") || !picked.some((reason) => reason.id === "size")) return "Give the two reasons that come from the firm's own facts: nobody requires a certificate, and its size and lack of security staff.";
  return null;
}

export function kindsCorrect(state: ProgrammeState) {
  return FRAMEWORKS.every((framework) => state.kinds[framework.id] === framework.kind);
}

/** Problems with one policy draft, in plain language. Empty when the draft is sound. */
export function draftProblems(state: ProgrammeState, id: string): string[] {
  const policy = POLICIES.find((candidate) => candidate.id === id);
  const draft = state.drafts[id];
  if (!policy) return [];
  const problems: string[] = [];
  const owner = PEOPLE.find((person) => person.id === draft?.owner);
  if (!owner) problems.push("Name an owner.");
  else if (!owner.employee) problems.push("The owner must be accountable inside the firm. The contractor can carry out procedures, but a manager owns the policy.");
  if (!draft?.scope) problems.push("Say who the policy applies to.");
  else if (draft.scope !== "all-staff") problems.push("Every person who uses company systems is covered by this policy, so its scope is all staff and contractors.");
  if (!draft || !isDate(draft.review)) problems.push("Set a review date as YYYY-MM-DD.");
  else if (draft.review <= TODAY || draft.review > addYear(TODAY)) problems.push(`Set the review date within the next 12 months (after ${TODAY}, no later than ${addYear(TODAY)}).`);
  const rule = (draft?.rule ?? "").trim();
  const lower = rule.toLowerCase();
  if (rule.length < 60 || !/\bmust\b/.test(lower)) problems.push('Write the rule in plain language with at least one "must" requirement (at least 60 characters).');
  else if (!policy.keywords.some((word) => lower.includes(word))) problems.push(`The rule does not seem to be about ${policy.name.toLowerCase()}. Say what staff must do.`);
  if (VAGUE_WORDS.some((word) => lower.includes(word))) problems.push('Avoid vague words such as "appropriate" or "adequate" unless you define them.');
  return problems;
}

export function policiesFeedback(state: ProgrammeState): string | null {
  const chosen = POLICIES.filter((policy) => state.chosen.includes(policy.id));
  if (chosen.length === 0) return "Pick the first five policies the firm needs, using the problems in the firm profile.";
  const misfit = chosen.find((policy) => !policy.wanted);
  if (misfit) return `${misfit.name}: ${misfit.why} Pick policies that answer what actually went wrong.`;
  if (chosen.length < 5) return `Pick ${5 - chosen.length} more. The firm profile shows five problems that need a written rule.`;
  return null;
}

export function policiesChosenRight(state: ProgrammeState) {
  return policiesFeedback(state) === null && state.chosen.length === 5;
}

export function draftsDone(state: ProgrammeState) {
  return policiesChosenRight(state) && state.chosen.every((id) => draftProblems(state, id).length === 0);
}

export function layersCorrect(state: ProgrammeState) {
  return DOCUMENTS.every((doc) => state.layers[doc.id] === doc.answer);
}
