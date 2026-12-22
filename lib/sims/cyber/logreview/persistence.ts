import { removeLocal, writeLocal } from "../../../progress/account";
import { ownerId, storageKey } from "../persistence";
import { LOGREVIEW_STATE_VERSION } from "./types";
import type { LogReviewState } from "./types";

export interface LogReviewStore {
  load(project: string): LogReviewState | null;
  save(project: string, state: LogReviewState): void;
  clear(project: string): void;
}

export function acceptSaved(value: unknown, project: string): LogReviewState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as LogReviewState;
  if (state.version !== LOGREVIEW_STATE_VERSION || state.project !== project) return null;
  for (const record of [state.sources, state.time, state.retention, state.integrity, state.answers]) {
    if (!record || typeof record !== "object" || Array.isArray(record)) return null;
  }
  if (!Array.isArray(state.viewed) || !Array.isArray(state.identityEvents) || !Array.isArray(state.alerts)) return null;
  return state;
}

const key = (owner: string, project: string) => storageKey(owner, project, LOGREVIEW_STATE_VERSION);

export function createMemoryStore(): LogReviewStore {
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

export function createBrowserStore(): LogReviewStore {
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
