import { FLOWS, INITIAL_ORDER, RULES, STATE_QUESTIONS, STEPS } from "./scenario";
import type { Flow, Rule } from "./scenario";
import type { FirewallAction, FirewallProject, FirewallState, FirewallTool } from "./types";

const MAX_NOTE = 4000;
export const FIREWALL_TOOLS: FirewallTool[] = ["rules", "state", "policy", "plan"];
const CLASS_IDS = ["", "needed", "too-broad", "unused", "shadowed", "dangerous"];

export function isFirewallTool(value: string): value is FirewallTool {
  return (FIREWALL_TOOLS as string[]).includes(value);
}

export function ruleById(id: string): Rule | undefined {
  return RULES.find((rule) => rule.id === id);
}

function toNumber(address: string) {
  const [a, b, c, d] = address.split(".").map(Number);
  return (((a << 24) >>> 0) + (b << 16) + (c << 8) + d) >>> 0;
}

/** True when `address` is inside `network`: "any", a single address or a CIDR block. */
export function addressMatches(network: string, address: string) {
  if (network === "any") return true;
  const [base, length] = network.split("/");
  const bits = length === undefined ? 32 : Number(length);
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return ((toNumber(address) & mask) >>> 0) === ((toNumber(base) & mask) >>> 0);
}

export function ruleMatches(rule: Rule, flow: Flow) {
  if (!addressMatches(rule.src, flow.src) || !addressMatches(rule.dst, flow.dst)) return false;
  if (rule.proto !== "any" && rule.proto !== flow.proto) return false;
  return rule.ports === null || rule.ports.some(([low, high]) => flow.port >= low && flow.port <= high);
}

export type Verdict = { rule: Rule | null; action: "allow" | "deny" };

/** First match wins. A packet that matches nothing is dropped by the implicit deny. */
export function evaluate(state: FirewallState, flow: Flow): Verdict {
  for (const id of state.order) {
    if (!state.enabled[id]) continue;
    const rule = ruleById(id);
    if (rule && ruleMatches(rule, flow)) return { rule, action: rule.action };
  }
  return { rule: null, action: "deny" };
}

export function flowResults(state: FirewallState) {
  return FLOWS.map((flow) => {
    const verdict = evaluate(state, flow);
    return { flow, verdict, ok: verdict.action === flow.want };
  });
}

/** The enabled rules in order, as the firewall would apply them. */
export function activeRules(state: FirewallState) {
  return state.order.filter((id) => state.enabled[id]).map((id) => ruleById(id)!);
}

export function formatPorts(rule: Rule) {
  if (rule.ports === null) return "Any";
  return rule.ports.map(([low, high]) => (low === high ? String(low) : `${low}-${high}`)).join(", ");
}

export function initialOrder() {
  return [...INITIAL_ORDER];
}

export function initialEnabled(): Record<string, boolean> {
  return Object.fromEntries(RULES.map((rule) => [rule.id, !rule.proposed]));
}

export function applyAction(project: FirewallProject, state: FirewallState, action: FirewallAction): FirewallState {
  switch (action.type) {
    case "tool.open":
      return { ...state, tool: action.tool, viewed: state.viewed.includes(action.tool) ? state.viewed : [...state.viewed, action.tool] };
    case "rule.classify": {
      const rule = ruleById(action.id);
      if (!rule || !rule.reviewed || !CLASS_IDS.includes(action.value)) return state;
      return { ...state, classified: { ...state.classified, [action.id]: action.value } };
    }
    case "state.answer": {
      const question = STATE_QUESTIONS.find((item) => item.id === action.question);
      if (!question || (action.value !== "" && !question.choices.some((choice) => choice.id === action.value))) return state;
      return { ...state, stateAnswers: { ...state.stateAnswers, [action.question]: action.value } };
    }
    case "rule.move": {
      const index = state.order.indexOf(action.id);
      const target = action.direction === "up" ? index - 1 : index + 1;
      if (index < 0 || target < 0 || target >= state.order.length) return state;
      const order = [...state.order];
      [order[index], order[target]] = [order[target], order[index]];
      return { ...state, order };
    }
    case "rule.toggle": {
      if (!ruleById(action.id)) return state;
      return { ...state, enabled: { ...state.enabled, [action.id]: !state.enabled[action.id] } };
    }
    case "step.toggle": {
      if (!STEPS.some((step) => step.id === action.id)) return state;
      return { ...state, steps: state.steps.includes(action.id) ? state.steps.filter((id) => id !== action.id) : [...state.steps, action.id] };
    }
    case "note.set":
      return { ...state, note: action.value.slice(0, MAX_NOTE) };
    case "ticket.submit":
      return state.completedAt || !project.tasks.every((task) => task.check(state)) ? state : { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
  }
}

/** A plain-language hint on the change plan, or null when the plan is sound. */
export function planFeedback(state: FirewallState): string | null {
  const wrong = STEPS.find((step) => !step.fits && state.steps.includes(step.id));
  if (wrong) return wrong.why;
  const missing = STEPS.filter((step) => step.fits && !state.steps.includes(step.id)).length;
  if (missing > 0) return `The plan is missing ${missing} safe step${missing === 1 ? "" : "s"}. Think about approval, a way back, a window, small batches and testing.`;
  return null;
}

/** Why the policy does not pass yet, in plain words, or null when it does. */
export function policyFeedback(state: FirewallState): string | null {
  const failed = flowResults(state).filter((result) => !result.ok);
  if (failed.length > 0) {
    const first = failed[0];
    const by = first.verdict.rule ? `${first.verdict.rule.name} decides it` : "nothing matches, so the implicit deny drops it";
    return `${failed.length} of ${FLOWS.length} traffic checks fail. First: "${first.flow.label}" should be ${first.flow.want === "allow" ? "allowed" : "denied"}, but ${by}.`;
  }
  const active = activeRules(state);
  const last = active[active.length - 1];
  if (!last || last.id !== "r13") return "Every check passes, but the policy must end with the final deny and log rule (Rule 13), so default deny is visible.";
  const leftover = active.find((rule) => rule.reviewed && rule.answer !== "needed");
  if (leftover) return `${leftover.name} still passes the checks but is not needed. Switch it off.`;
  return null;
}
