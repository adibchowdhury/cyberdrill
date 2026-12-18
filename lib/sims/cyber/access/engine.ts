import { FINDINGS, MFA_SCENARIOS, PEOPLE, ROLES, SSO_STATEMENTS } from "./scenario";
import type { AccessAction, AccessProject, AccessState, AccessTool, PermissionId, Rating, RoleId } from "./types";

const MAX_NOTE = 4000;
export const ACCESS_TOOLS: AccessTool[] = ["audit", "log", "mfa", "roles", "sso"];
const RATINGS: Rating[] = ["", "high", "medium", "low"];
const PERMISSION_IDS: string[] = ["payroll.view", "payroll.edit", "invoices.view", "invoices.enter", "payments.request", "payments.approve", "users.reset", "users.admin", "servers.admin", "tickets.manage"];

export function isAccessTool(value: string): value is AccessTool {
  return (ACCESS_TOOLS as string[]).includes(value);
}

function sameSet(a: string[], b: string[]) {
  return a.length === b.length && a.every((item) => b.includes(item));
}

export function applyAction(project: AccessProject, state: AccessState, action: AccessAction): AccessState {
  switch (action.type) {
    case "tool.open":
      if (!isAccessTool(action.tool)) return state;
      return { ...state, tool: action.tool, viewed: state.viewed.includes(action.tool) ? state.viewed : [...state.viewed, action.tool] };
    case "rating.set":
      if (!FINDINGS.some((finding) => finding.id === action.finding) || !RATINGS.includes(action.value)) return state;
      return { ...state, ratings: { ...state.ratings, [action.finding]: action.value } };
    case "mfa.set": {
      const scenario = MFA_SCENARIOS.find((item) => item.id === action.scenario);
      if (!scenario || (action.method !== "" && !scenario.options.some((option) => option.id === action.method))) return state;
      return { ...state, mfa: { ...state.mfa, [action.scenario]: action.method } };
    }
    case "grant.toggle": {
      if (!ROLES.some((role) => role.id === action.role) || !PERMISSION_IDS.includes(action.permission)) return state;
      const current = state.grants[action.role];
      const next: PermissionId[] = current.includes(action.permission) ? current.filter((id) => id !== action.permission) : [...current, action.permission];
      return { ...state, grants: { ...state.grants, [action.role]: next } };
    }
    case "assign.set": {
      if (!PEOPLE.some((person) => person.id === action.person)) return state;
      if (action.role !== "" && action.role !== "shared" && !ROLES.some((role) => role.id === action.role)) return state;
      return { ...state, assignments: { ...state.assignments, [action.person]: action.role } };
    }
    case "shared.disable":
      return { ...state, sharedDisabled: action.value === true };
    case "admin.separate":
      return { ...state, adminSeparate: action.value === true };
    case "sso.toggle": {
      if (!SSO_STATEMENTS.some((item) => item.id === action.id)) return state;
      const ssoStatements = state.ssoStatements.includes(action.id) ? state.ssoStatements.filter((id) => id !== action.id) : [...state.ssoStatements, action.id];
      return { ...state, ssoStatements };
    }
    case "note.set":
      return { ...state, note: action.value.slice(0, MAX_NOTE) };
    case "ticket.submit":
      return state.completedAt || !project.tasks.every((task) => task.check(state)) ? state : { ...state, completedAt: action.at };
    case "reset":
      return project.initial();
  }
}

/** True when every role holds exactly the permissions its job needs. */
export function rolesAreLeastPrivilege(grants: Record<RoleId, PermissionId[]>) {
  return ROLES.every((role) => sameSet(grants[role.id] ?? [], role.needs));
}

/** Permissions a role holds that its job does not need. */
export function extraPermissions(role: RoleId, grants: Record<RoleId, PermissionId[]>) {
  const needs = ROLES.find((item) => item.id === role)?.needs ?? [];
  return (grants[role] ?? []).filter((id) => !needs.includes(id));
}

/** True when one role can both request and approve a payment. */
export function breaksSeparationOfDuties(grants: Record<RoleId, PermissionId[]>) {
  return ROLES.some((role) => (grants[role.id] ?? []).includes("payments.request") && (grants[role.id] ?? []).includes("payments.approve"));
}
