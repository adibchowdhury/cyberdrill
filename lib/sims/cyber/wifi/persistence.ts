import { removeLocal, writeLocal } from "../../../progress/account";
import { ownerId, storageKey } from "../persistence";
import { WIFI_STATE_VERSION } from "./types";
import type { WifiState } from "./types";

export interface WifiStore {
  load(project: string): WifiState | null;
  save(project: string, state: WifiState): void;
  clear(project: string): void;
}

export function acceptSaved(value: unknown, project: string): WifiState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as WifiState;
  if (state.version !== WIFI_STATE_VERSION || state.project !== project) return null;
  for (const record of [state.staff, state.radius, state.classes, state.response, state.guest, state.alerts, state.answers]) {
    if (!record || typeof record !== "object" || Array.isArray(record)) return null;
  }
  if (!Array.isArray(state.viewed) || !Array.isArray(state.radius.servers) || !Array.isArray(state.response.shut) || !Array.isArray(state.response.reset) || !Array.isArray(state.alerts.alerts)) return null;
  return state;
}

function key(owner: string, project: string) {
  return storageKey(owner, project, WIFI_STATE_VERSION);
}

export function createMemoryStore(): WifiStore {
  const entries = new Map<string, string>();
  return {
    load(project) {
      const raw = entries.get(key("guest", project));
      try {
        return raw ? acceptSaved(JSON.parse(raw), project) : null;
      } catch {
        return null;
      }
    },
    save(project, state) {
      entries.set(key("guest", project), JSON.stringify(state));
    },
    clear(project) {
      entries.delete(key("guest", project));
    },
  };
}

export function createBrowserStore(): WifiStore {
  return {
    load(project) {
      try {
        const raw = localStorage.getItem(key(ownerId(), project));
        return raw ? acceptSaved(JSON.parse(raw), project) : null;
      } catch {
        return null;
      }
    },
    save(project, state) {
      try {
        writeLocal(key(ownerId(), project), JSON.stringify(state));
      } catch {
        return;
      }
    },
    clear(project) {
      try {
        removeLocal(key(ownerId(), project));
      } catch {
        return;
      }
    },
  };
}
