import { removeLocal, writeLocal } from "../../../progress/account";
import { ownerId, storageKey } from "../persistence";
import { EDR_STATE_VERSION } from "./types";
import type { EdrState } from "./types";

export interface EdrStore {
  load(project: string): EdrState | null;
  save(project: string, state: EdrState): void;
  clear(project: string): void;
}

export function acceptSaved(value: unknown, project: string): EdrState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as EdrState;
  if (state.version !== EDR_STATE_VERSION || state.project !== project) return null;
  if (!Array.isArray(state.hosts) || !Array.isArray(state.exclusions) || !Array.isArray(state.analysts) || !Array.isArray(state.lrLog) || !Array.isArray(state.console) || !Array.isArray(state.fixLog) || !Array.isArray(state.hunts) || !Array.isArray(state.viewed) || !Array.isArray(state.collected)) return null;
  if (!state.checks || typeof state.checks !== "object" || typeof state.evidenceNote !== "string") return null;
  return state;
}

const key = (owner: string, project: string) => storageKey(owner, project, EDR_STATE_VERSION);

export function createMemoryStore(): EdrStore {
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

export function createBrowserStore(): EdrStore {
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
