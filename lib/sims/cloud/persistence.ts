import { currentOwner, removeLocal, writeLocal } from "../../progress/account";
import { CLOUD_STATE_VERSION } from "./types";
import type { CloudState } from "./types";

export function cloudStorageKey(owner: string, path: string, project: string, version = CLOUD_STATE_VERSION) {
  return `cyberdrill:sim:${owner}:${path}:${project}:v${version}`;
}

/** Accept a saved state only when it has the current shape. */
export function acceptSavedCloud(value: unknown): CloudState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as CloudState;
  if (state.version !== CLOUD_STATE_VERSION) return null;
  if (!Array.isArray(state.subscriptions) || !Array.isArray(state.resources) || !Array.isArray(state.resourceGroups)) return null;
  if (!state.cli || !state.powershell || !state.files || !Array.isArray(state.history) || !Array.isArray(state.exports)) return null;
  if (!Array.isArray(state.notifications)) state.notifications = [];
  if (!Array.isArray(state.locks)) state.locks = [];
  if (!Array.isArray(state.managementGroups)) {
    state.managementGroups = [{ name: state.subscriptions[0]?.tenantId ?? "", displayName: "Tenant Root Group", parent: null, subscriptions: state.subscriptions.map((sub) => sub.id) }];
  }
  for (const key of ["vnets", "nsgs", "vms", "storage", "roleAssignments", "policies", "alerts", "activity"] as const) {
    if (!Array.isArray(state[key])) (state as unknown as Record<string, unknown[]>)[key] = [];
  }
  return state;
}

/** The signed-in learner's id, or "guest" (from the account session, see lib/progress/account.ts). */
function ownerId() {
  return currentOwner();
}

export function loadCloudState(path: string, project: string): CloudState | null {
  try {
    const raw = localStorage.getItem(cloudStorageKey(ownerId(), path, project));
    return raw ? acceptSavedCloud(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveCloudState(path: string, project: string, state: CloudState): boolean {
  try {
    return writeLocal(cloudStorageKey(ownerId(), path, project), JSON.stringify(state));
  } catch {
    return false;
  }
}

export function clearCloudState(path: string, project: string) {
  try {
    removeLocal(cloudStorageKey(ownerId(), path, project));
  } catch {
    return;
  }
}
