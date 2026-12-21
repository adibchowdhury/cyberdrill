import { removeLocal, writeLocal } from "../../../progress/account";
import { ownerId, storageKey } from "../persistence";
import { PHISH_STATE_VERSION } from "./types";
import type { PhishState } from "./types";

export interface PhishStore {
  load(project: string): PhishState | null;
  save(project: string, state: PhishState): void;
  clear(project: string): void;
}

export function acceptSaved(value: unknown, project: string): PhishState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as PhishState;
  if (state.version !== PHISH_STATE_VERSION || state.project !== project) return null;
  for (const list of [state.viewed, state.signs, state.ran, state.console, state.accountActions, state.searched, state.purged, state.blocks]) if (!Array.isArray(list)) return null;
  for (const object of [state.header, state.auth, state.handling]) if (!object || typeof object !== "object") return null;
  if (typeof state.note !== "string") return null;
  return state;
}

function key(owner: string, project: string) {
  return storageKey(owner, project, PHISH_STATE_VERSION);
}

export function createMemoryStore(): PhishStore {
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

export function createBrowserStore(): PhishStore {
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
