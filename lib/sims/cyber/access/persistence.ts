import { removeLocal, writeLocal } from "../../../progress/account";
import { ownerId, storageKey } from "../persistence";
import { ACCESS_STATE_VERSION } from "./types";
import type { AccessState } from "./types";

export interface AccessStore {
  load(project: string): AccessState | null;
  save(project: string, state: AccessState): void;
  clear(project: string): void;
}

export function acceptSaved(value: unknown, project: string): AccessState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as AccessState;
  if (state.version !== ACCESS_STATE_VERSION || state.project !== project) return null;
  if (!state.ratings || typeof state.ratings !== "object" || !state.mfa || typeof state.mfa !== "object") return null;
  if (!state.grants || typeof state.grants !== "object" || !state.assignments || typeof state.assignments !== "object") return null;
  if (!Array.isArray(state.viewed) || !Array.isArray(state.ssoStatements) || typeof state.note !== "string") return null;
  if (!Object.values(state.grants).every(Array.isArray)) return null;
  return state;
}

function key(owner: string, project: string) {
  return storageKey(owner, project, ACCESS_STATE_VERSION);
}

export function createMemoryStore(): AccessStore {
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

export function createBrowserStore(): AccessStore {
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
