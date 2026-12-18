import { ASSETS, CONTROLS, STATEMENTS } from "./scenario";
import type { BriefingAction, BriefingProject, BriefingState, BriefingTool } from "./types";

const MAX_NOTE = 4000;
export const BRIEFING_TOOLS: BriefingTool[] = ["assets", "case", "controls", "briefing"];
const PROPERTIES = ["", "confidentiality", "integrity", "availability"];
const KINDS = ["", "threat", "vulnerability", "risk", "control"];

export function isBriefingTool(value: string): value is BriefingTool {
  return (BRIEFING_TOOLS as string[]).includes(value);
}

export function applyAction(project: BriefingProject, state: BriefingState, action: BriefingAction): BriefingState {
  switch (action.type) {
    case "tool.open":
      return { ...state, tool: action.tool, viewed: state.viewed.includes(action.tool) ? state.viewed : [...state.viewed, action.tool] };
    case "asset.set": {
      if (!ASSETS.some((asset) => asset.id === action.id) || !PROPERTIES.includes(action.value)) return state;
      return { ...state, assetProperty: { ...state.assetProperty, [action.id]: action.value } };
    }
    case "statement.set": {
      if (!STATEMENTS.some((statement) => statement.id === action.id) || !KINDS.includes(action.value)) return state;
      return { ...state, classified: { ...state.classified, [action.id]: action.value } };
    }
    case "control.toggle": {
      if (!CONTROLS.some((control) => control.id === action.id)) return state;
      if (state.recommended.includes(action.id)) return { ...state, recommended: state.recommended.filter((id) => id !== action.id) };
      return { ...state, recommended: [...state.recommended, action.id] };
    }
    case "note.set":
      return { ...state, note: action.value.slice(0, MAX_NOTE) };
    case "ticket.submit":
      return state.completedAt || !project.tasks.every((task) => task.check(state)) ? state : { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
  }
}

/** The assets the learner has given a property to. */
export function assessedAssets(state: BriefingState) {
  return ASSETS.filter((asset) => state.assetProperty[asset.id]);
}

/** A plain-language hint on the recommended controls, or null when the choice is sound. */
export function controlFeedback(state: BriefingState): string | null {
  const chosen = CONTROLS.filter((control) => state.recommended.includes(control.id));
  if (chosen.length === 0) return "Choose two controls to recommend.";
  const misfit = chosen.find((control) => !control.fits);
  if (misfit) return `${misfit.name} does not reduce the invoice fraud risk. Pick controls that act on the weaknesses in the case.`;
  if (chosen.length === 1) return "Choose a second control. A single control can fail, so recommend two.";
  if (chosen.length > 2) return "Recommend exactly two controls, the two you would put in first.";
  if (chosen[0].layer === chosen[1].layer) return `Both controls are in the layer "${chosen[0].layer}". Two controls in the same layer tend to fail for the same reason, so pick controls from different layers.`;
  return null;
}
