import { draftsDone, gapsDone, kindsCorrect, layersCorrect, mappingComplete, policiesChosenRight, reasonsFeedback } from "./engine";
import { SAFEGUARDS } from "./scenario";
import { PROGRAMME_STATE_VERSION } from "./types";
import type { ProgrammeProject, ProgrammeState } from "./types";

function initial(): ProgrammeState {
  return {
    version: PROGRAMME_STATE_VERSION,
    project: "choose-a-framework-for-a-small-firm",
    tool: "profile",
    viewed: ["profile"],
    kinds: {},
    pick: "",
    reasons: [],
    mapping: {},
    statuses: {},
    gaps: {},
    chosen: [],
    drafts: {},
    layers: {},
    completedAt: null,
  };
}

export const chooseAFrameworkForASmallFirm: ProgrammeProject = {
  kind: "programme",
  path: "cybersecurity",
  phase: "security-foundations",
  module: "security-frameworks-and-policy",
  slug: "choose-a-framework-for-a-small-firm",
  ticket: {
    id: "REQ-4007",
    priority: "Normal",
    from: "Helen Cho - Managing Director",
    title: "Choose a Framework for a Small Firm",
    request:
      "We have no security programme. Recommend one framework to start from and the first policies we should write. The board meets next month and I need something I can show them.",
    requirements: [
      "Compare the frameworks and recommend one, with reasons from our own situation",
      "Show where we stand today and what is missing",
      "Draft the first five policies, each with an owner and a review date",
    ],
  },
  tasks: [
    {
      id: "compare",
      title: "Compare the frameworks: say what kind each one is",
      lesson: 1,
      lessonSlug: "lesson-1",
      check: kindsCorrect,
    },
    {
      id: "pick",
      title: "Recommend a starting framework with reasons from the firm's facts",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => reasonsFeedback(state) === null,
    },
    {
      id: "current",
      title: "Map today's practice to the six NIST CSF Functions and assess the first wins",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => mappingComplete(state) && SAFEGUARDS.every((safeguard) => state.statuses[safeguard.id] === safeguard.answer),
    },
    {
      id: "gaps",
      title: "Turn each empty Function into a task with an owner and a date",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: gapsDone,
    },
    {
      id: "policies",
      title: "Pick the first five policies, and write each with an owner, scope and review date",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => policiesChosenRight(state) && draftsDone(state),
    },
    {
      id: "layers",
      title: "Sort four sample documents into policy, standard, procedure and guideline",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: layersCorrect,
    },
  ],
  initial,
};
