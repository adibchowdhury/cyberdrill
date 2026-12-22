import { QUESTIONS, SPOTS, observe, settingById } from "./scenario";
import { PHYSICAL_TABS } from "./types";
import type { PhysicalAction, PhysicalProject, PhysicalState } from "./types";

export { observe };

export function applyAction(project: PhysicalProject, state: PhysicalState, action: PhysicalAction): PhysicalState {
  switch (action.type) {
    case "tab.open":
      return PHYSICAL_TABS.includes(action.tab) ? { ...state, tab: action.tab } : state;
    case "spot.open":
      return SPOTS.some((spot) => spot.id === action.spot) ? { ...state, spot: action.spot, message: "" } : state;
    case "spot.inspect": {
      if (!SPOTS.some((spot) => spot.id === action.spot)) return state;
      const label = SPOTS.find((spot) => spot.id === action.spot)!.label;
      return { ...state, spot: action.spot, inspected: state.inspected.includes(action.spot) ? state.inspected : [...state.inspected, action.spot], message: `Inspected: ${label}.` };
    }
    case "setting.set": {
      const setting = settingById(action.id);
      if (!setting || !setting.options.some((option) => option.id === action.value)) return state;
      // Controls can only be changed once the learner has looked at the area.
      if (!state.inspected.includes(setting.spot)) return { ...state, message: "Inspect this area before changing anything in it." };
      return { ...state, settings: { ...state.settings, [action.id]: action.value }, message: `${setting.label}: ${setting.options.find((option) => option.id === action.value)!.label}.` };
    }
    case "answer.set": {
      const question = QUESTIONS.find((item) => item.id === action.id);
      if (!question || !question.options.some((option) => option.id === action.value)) return state;
      return { ...state, answers: { ...state.answers, [action.id]: action.value } };
    }
    case "ticket.submit":
      return state.completedAt || !project.tasks.every((task) => task.check(state)) ? state : { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
  }
}
