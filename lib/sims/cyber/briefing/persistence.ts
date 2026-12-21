import { removeLocal, writeLocal } from "../../../progress/account";
import { ownerId, storageKey } from "../persistence";
import { BRIEFING_STATE_VERSION } from "./types";
import type { BriefingState } from "./types";

export interface BriefingStore {
  load(project: string): BriefingState | null;
  save(project: string, state: BriefingState): void;
  clear(project: string): void;
}

export function acceptSaved(value: unknown, project: string): BriefingState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as BriefingState;
  if (state.version !== BRIEFING_STATE_VERSION || state.project !== project) return null;
  if (!state.assetProperty || typeof state.assetProperty !== "object" || !state.classified || typeof state.classified !== "object") return null;
  if (!Array.isArray(state.recommended) || !Array.isArray(state.viewed) || typeof state.note !== "string") return null;
  return state;
}

function key(owner: string, project: string) {
  return storageKey(owner, project, BRIEFING_STATE_VERSION);
}

export function createMemoryStore(): BriefingStore {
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

export function createBrowserStore(): BriefingStore {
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
