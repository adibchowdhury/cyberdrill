import { removeLocal, writeLocal } from "../../../progress/account";
import { ownerId, storageKey } from "../persistence";
import { PROGRAMME_STATE_VERSION } from "./types";
import type { ProgrammeState } from "./types";

export interface ProgrammeStore {
  load(project: string): ProgrammeState | null;
  save(project: string, state: ProgrammeState): void;
  clear(project: string): void;
}

export function acceptSaved(value: unknown, project: string): ProgrammeState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as ProgrammeState;
  if (state.version !== PROGRAMME_STATE_VERSION || state.project !== project) return null;
  for (const record of [state.kinds, state.mapping, state.statuses, state.gaps, state.drafts, state.layers]) {
    if (!record || typeof record !== "object" || Array.isArray(record)) return null;
  }
  if (!Array.isArray(state.reasons) || !Array.isArray(state.chosen) || !Array.isArray(state.viewed) || typeof state.pick !== "string") return null;
  return state;
}

function key(owner: string, project: string) {
  return storageKey(owner, project, PROGRAMME_STATE_VERSION);
}

export function createMemoryStore(): ProgrammeStore {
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

export function createBrowserStore(): ProgrammeStore {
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
