import { assessedAssets, controlFeedback } from "./engine";
import { CONTROLS, STATEMENTS } from "./scenario";
import { BRIEFING_STATE_VERSION } from "./types";
import type { BriefingProject, BriefingState } from "./types";

function initial(): BriefingState {
  return {
    version: BRIEFING_STATE_VERSION,
    project: "explain-security-to-a-new-hire",
    tool: "assets",
    viewed: ["assets"],
    assetProperty: {},
    classified: {},
    recommended: [],
    note: "",
    completedAt: null,
  };
}

function mentions(text: string, words: string[]) {
  return words.some((word) => text.includes(word));
}

export const explainSecurityToANewHire: BriefingProject = {
  kind: "briefing",
  path: "cybersecurity",
  phase: "security-foundations",
  module: "what-cybersecurity-is",
  slug: "explain-security-to-a-new-hire",
  ticket: {
    id: "REQ-4001",
    priority: "Normal",
    from: "Dana Whitfield - HR Manager",
    title: "Explain Security to a New Hire",
    request:
      "New staff need a plain-language security briefing. Explain what we protect and why, using examples from our own invoices, payroll and email.",
    requirements: [
      "Name three company assets and which CIA property matters most for each",
      "Describe one threat, one vulnerability and the resulting risk",
      "Recommend two layered controls",
    ],
  },
  tasks: [
    {
      id: "cia",
      title: "Match each asset to a CIA property",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => {
        const chosen = assessedAssets(state);
        return chosen.length >= 3 && chosen.every((asset) => state.assetProperty[asset.id] === asset.answer);
      },
    },
    {
      id: "threat-risk",
      title: "Separate threat, vulnerability and risk for one scenario",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => STATEMENTS.every((statement) => state.classified[statement.id] === statement.answer),
    },
    {
      id: "controls",
      title: "Recommend two layered controls",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => state.recommended.length === 2 && controlFeedback(state) === null,
    },
    {
      id: "briefing",
      title: "Write the briefing for new staff",
      lesson: 1,
      lessonSlug: "lesson-1",
      check: (state) => {
        const note = state.note.toLowerCase();
        const chosenAssets = assessedAssets(state).filter((asset) => state.assetProperty[asset.id] === asset.answer);
        const chosenControls = CONTROLS.filter((control) => state.recommended.includes(control.id));
        return (
          state.note.trim().length >= 200 &&
          chosenAssets.filter((asset) => mentions(note, asset.keywords)).length >= 3 &&
          /confidential/.test(note) &&
          /integrity/.test(note) &&
          /availab/.test(note) &&
          /threat/.test(note) &&
          /vulnerab/.test(note) &&
          /\brisk/.test(note) &&
          chosenControls.length === 2 &&
          chosenControls.every((control) => mentions(note, control.keywords))
        );
      },
    },
  ],
  initial,
};
