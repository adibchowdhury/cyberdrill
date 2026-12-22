import { removeLocal, writeLocal } from "../../../progress/account";
import { ownerId, storageKey } from "../persistence";
import { DRIFT_STATE_VERSION } from "./types";
import type { DriftState } from "./types";

export interface DriftStore {
  load(project: string): DriftState | null;
  save(project: string, state: DriftState): void;
  clear(project: string): void;
}

export function acceptSaved(value: unknown, project: string): DriftState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as DriftState;
  if (state.version !== DRIFT_STATE_VERSION || state.project !== project) return null;
  for (const record of [state.baseline, state.servers]) {
    if (!record || typeof record !== "object" || Array.isArray(record)) return null;
  }
  for (const list of [state.ran, state.exceptions, state.escalated, state.scope, state.viewed, state.console]) {
    if (!Array.isArray(list)) return null;
  }
  if (typeof state.frequency !== "string" || typeof state.legacyDown !== "boolean") return null;
  return state;
}

function key(owner: string, project: string) {
  return storageKey(owner, project, DRIFT_STATE_VERSION);
}

export function createMemoryStore(): DriftStore {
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

export function createBrowserStore(): DriftStore {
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
