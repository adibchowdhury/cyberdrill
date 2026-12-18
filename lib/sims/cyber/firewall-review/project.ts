import { flowResults, initialEnabled, initialOrder, planFeedback, policyFeedback } from "./engine";
import { RULES, STATE_QUESTIONS } from "./scenario";
import { FIREWALL_STATE_VERSION } from "./types";
import type { FirewallProject, FirewallState } from "./types";

function initial(): FirewallState {
  return {
    version: FIREWALL_STATE_VERSION,
    project: "review-a-firewall-rule-set",
    tool: "rules",
    viewed: ["rules"],
    classified: {},
    stateAnswers: {},
    order: initialOrder(),
    enabled: initialEnabled(),
    steps: [],
    note: "",
    completedAt: null,
  };
}

export const reviewAFirewallRuleSet: FirewallProject = {
  kind: "firewall-review",
  path: "cybersecurity",
  phase: "network-defence",
  module: "network-firewalls-for-defenders",
  slug: "review-a-firewall-rule-set",
  ticket: {
    id: "CHG-4019",
    priority: "High",
    from: "Ines Duarte - Infrastructure Manager",
    title: "Review a Firewall Rule Set",
    request:
      "The perimeter firewall has 400 rules and nobody knows why. Review the first rules, find the risky ones and propose a cleaner rule set. The first 13 are in the review tool.",
    requirements: [
      "Find any-any and unused rules",
      "Propose a default-deny structure",
      "Document the change plan",
    ],
  },
  tasks: [
    {
      id: "stateful",
      title: "Explain stateful versus stateless filtering",
      lesson: 1,
      lessonSlug: "lesson-1",
      check: (state) => STATE_QUESTIONS.every((question) => state.stateAnswers[question.id] === question.answer),
    },
    {
      id: "risky",
      title: "Spot risky rules",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => RULES.filter((rule) => rule.reviewed).every((rule) => state.classified[rule.id] === rule.answer),
    },
    {
      id: "order",
      title: "Redesign the rule order",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => flowResults(state).every((result) => result.ok) && policyFeedback(state) === null,
    },
    {
      id: "plan",
      title: "Plan the change safely",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => {
        const note = state.note.toLowerCase();
        const risky = ["rule 1", "rule 6", "rule 7"].filter((name) => new RegExp(`\\b${name}\\b`).test(note)).length;
        return (
          planFeedback(state) === null &&
          state.note.trim().length >= 200 &&
          /rollback|roll back/.test(note) &&
          /chg-4019/.test(note) &&
          /window|saturday|02:00/.test(note) &&
          /disable/.test(note) &&
          risky >= 2
        );
      },
    },
  ],
  initial,
};
