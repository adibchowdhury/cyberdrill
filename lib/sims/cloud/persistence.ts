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
  return state;
}

function ownerId() {
  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index) ?? "";
      if (!/^sb-.+-auth-token$/.test(key)) continue;
      const parsed = JSON.parse(localStorage.getItem(key) || "null") as { user?: { id?: string } };
      if (typeof parsed?.user?.id === "string" && parsed.user.id) return parsed.user.id;
    }
  } catch {
    return "guest";
  }
  return "guest";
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
    localStorage.setItem(cloudStorageKey(ownerId(), path, project), JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearCloudState(path: string, project: string) {
  try {
    localStorage.removeItem(cloudStorageKey(ownerId(), path, project));
  } catch {
    return;
  }
}
