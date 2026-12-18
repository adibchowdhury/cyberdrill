import { controlsCorrect, stagesCorrect, tacticsCorrect } from "./engine";
import { SHUFFLED } from "./scenario";
import { ATTACK_MAP_STATE_VERSION } from "./types";
import type { AttackMapProject, AttackMapState } from "./types";

function initial(): AttackMapState {
  return {
    version: ATTACK_MAP_STATE_VERSION,
    project: "map-an-attack-for-the-board",
    tool: "report",
    viewed: ["report"],
    order: [...SHUFFLED],
    stageOf: {},
    tacticOf: {},
    controlOf: {},
    completedAt: null,
  };
}

export const mapAnAttackForTheBoard: AttackMapProject = {
  kind: "attack-map",
  path: "cybersecurity",
  phase: "security-foundations",
  module: "threats-actors-and-the-attack-lifecycle",
  slug: "map-an-attack-for-the-board",
  ticket: {
    id: "REQ-4002",
    priority: "Normal",
    from: "Priya Nair - Chief Operating Officer",
    title: "Map an Attack for the Board",
    request:
      "The board wants to know how a ransomware attack unfolds and where our defences would interrupt it. Use the incident report on a competitor to show the stages and the control that stops each one.",
    requirements: ["Lay out the attack stages in order", "Map each stage to an ATT&CK tactic", "Place one defensive control at each stage"],
  },
  tasks: [
    {
      id: "stages",
      title: "Order the stages of a ransomware attack",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => state.viewed.includes("report") && stagesCorrect(state),
    },
    {
      id: "tactics",
      title: "Map stages to ATT&CK tactics",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: tacticsCorrect,
    },
    {
      id: "controls",
      title: "Place one defence per stage",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: controlsCorrect,
    },
  ],
  initial,
};
