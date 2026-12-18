import { CONTROLS, EVENTS, GAP_ID, STAGES, TACTICS } from "./scenario";
import type { StageId } from "./scenario";
import type { AttackMapAction, AttackMapProject, AttackMapState, AttackMapTool } from "./types";

export const ATTACK_MAP_TOOLS: AttackMapTool[] = ["report", "stages", "tactics", "controls", "map"];

const EVENT_IDS = EVENTS.map((event) => event.id as string);

function isEventId(value: string): value is StageId {
  return EVENT_IDS.includes(value);
}

/** True when the learner has put every event in its place and named its Kill Chain stage. */
export function stagesCorrect(state: AttackMapState) {
  return EVENTS.every((event, index) => state.order[index] === event.id && state.stageOf[event.id] === event.id);
}

export function tacticsCorrect(state: AttackMapState) {
  return EVENTS.every((event) => state.tacticOf[event.id] === event.tactic);
}

/** The controls the learner chose for the stages where a control is possible. */
export function controlsCorrect(state: AttackMapState) {
  const chosen: string[] = [];
  for (const event of EVENTS) {
    const pick = state.controlOf[event.id];
    const control = CONTROLS.find((item) => item.id === pick);
    if (control) {
      if (!control.stages.includes(event.id)) return false;
      chosen.push(control.id);
    } else if (pick !== GAP_ID) {
      return false;
    }
  }
  // A control belongs to one stage on the map, so a defence is never counted twice.
  if (new Set(chosen).size !== chosen.length) return false;
  // Stages that happen on the attacker's side are reported as gaps; every other stage needs a control.
  const gaps = EVENTS.filter((event) => state.controlOf[event.id] === GAP_ID).map((event) => event.id);
  if (gaps.join() !== "recon,weaponization") return false;
  // The map needs preventive, detective and response controls (lesson 5).
  const kinds = new Set(chosen.map((id) => CONTROLS.find((control) => control.id === id)?.kind));
  return kinds.has("preventive") && kinds.has("detective") && kinds.has("response");
}

export function applyAction(project: AttackMapProject, state: AttackMapState, action: AttackMapAction): AttackMapState {
  switch (action.type) {
    case "tool.open":
      return ATTACK_MAP_TOOLS.includes(action.tool)
        ? { ...state, tool: action.tool, viewed: state.viewed.includes(action.tool) ? state.viewed : [...state.viewed, action.tool] }
        : state;
    case "order.move": {
      const from = state.order.indexOf(action.id as StageId);
      const to = action.direction === "up" ? from - 1 : from + 1;
      if (from < 0 || to < 0 || to >= state.order.length) return state;
      const order = [...state.order];
      [order[from], order[to]] = [order[to], order[from]];
      return { ...state, order };
    }
    case "stage.set":
      if (!isEventId(action.id) || (action.value !== "" && !STAGES.some((stage) => stage.id === action.value))) return state;
      return { ...state, stageOf: { ...state.stageOf, [action.id]: action.value } };
    case "tactic.set":
      if (!isEventId(action.id) || (action.value !== "" && !TACTICS.some((tactic) => tactic.id === action.value))) return state;
      return { ...state, tacticOf: { ...state.tacticOf, [action.id]: action.value } };
    case "control.set":
      if (!isEventId(action.id) || (action.value !== "" && action.value !== GAP_ID && !CONTROLS.some((control) => control.id === action.value))) return state;
      return { ...state, controlOf: { ...state.controlOf, [action.id]: action.value } };
    case "ticket.submit":
      return state.completedAt || !project.tasks.every((task) => task.check(state)) ? state : { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
  }
}
