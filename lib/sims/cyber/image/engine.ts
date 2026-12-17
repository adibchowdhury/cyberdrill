import { ACCOUNTS, ACL_ENTRIES, PATCH_ITEMS, SERVICES } from "./scenario";
import type { AccountDecision, ImageAction, ImageProject, ImageState, ImageTool, PatchVerdict, Right, ServiceStartup } from "./types";

const MAX_NOTE = 4000;
export const IMAGE_TOOLS: ImageTool[] = ["accounts", "files", "services", "patches", "report"];
const DECISIONS: AccountDecision[] = ["", "keep", "remove-admin", "disable"];
const RIGHTS: Right[] = ["full", "modify", "read", "remove"];
const STARTUPS: ServiceStartup[] = ["automatic", "manual", "disabled"];
const VERDICTS: PatchVerdict[] = ["", "current", "missing", "reboot", "end-of-life"];

export function isImageTool(value: string): value is ImageTool {
  return (IMAGE_TOOLS as string[]).includes(value);
}

export function applyAction(project: ImageProject, state: ImageState, action: ImageAction): ImageState {
  switch (action.type) {
    case "tool.open":
      if (!isImageTool(action.tool)) return state;
      return { ...state, tool: action.tool, viewed: state.viewed.includes(action.tool) ? state.viewed : [...state.viewed, action.tool] };
    case "account.set":
      if (!ACCOUNTS.some((item) => item.id === action.account) || !DECISIONS.includes(action.value)) return state;
      return { ...state, accounts: { ...state.accounts, [action.account]: action.value } };
    case "acl.set":
      if (!ACL_ENTRIES.some((item) => item.id === action.entry) || !RIGHTS.includes(action.value)) return state;
      return { ...state, acl: { ...state.acl, [action.entry]: action.value } };
    case "service.set":
      if (!SERVICES.some((item) => item.id === action.service) || !STARTUPS.includes(action.value)) return state;
      return { ...state, services: { ...state.services, [action.service]: action.value } };
    case "patch.set":
      if (!PATCH_ITEMS.some((item) => item.id === action.item) || !VERDICTS.includes(action.value)) return state;
      return { ...state, patches: { ...state.patches, [action.item]: action.value } };
    case "updates.resume":
      return { ...state, updatesResumed: action.value === true };
    case "note.set":
      return { ...state, note: action.value.slice(0, MAX_NOTE) };
    case "ticket.submit":
      return state.completedAt || !project.tasks.every((task) => task.check(state)) ? state : { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
  }
}

/** The services the learner has left enabled even though the image does not need them. */
export function unneededServicesStillOn(state: ImageState) {
  return SERVICES.filter((service) => !service.needed && state.services[service.id] !== "disabled").map((service) => service.name);
}

/** The needed services the learner has disabled, which would cause an outage. */
export function neededServicesDisabled(state: ImageState) {
  return SERVICES.filter((service) => service.needed && state.services[service.id] === "disabled").map((service) => service.name);
}
