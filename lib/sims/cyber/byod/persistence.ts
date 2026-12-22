import { removeLocal, writeLocal } from "../../../progress/account";
import { ownerId, storageKey } from "../persistence";
import { BYOD_STATE_VERSION } from "./types";
import type { ByodState } from "./types";

export interface ByodStore {
  load(project: string): ByodState | null;
  save(project: string, state: ByodState): void;
  clear(project: string): void;
}

export function acceptSaved(value: unknown, project: string): ByodState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as ByodState;
  if (state.version !== BYOD_STATE_VERSION || state.project !== project) return null;
  for (const record of [state.enrol, state.answers, state.compliance, state.access, state.lost, state.usb, state.policy]) {
    if (!record || typeof record !== "object" || Array.isArray(record)) return null;
  }
  if (!Array.isArray(state.viewed) || !Array.isArray(state.access.apps) || !Array.isArray(state.usb.approved)) return null;
  return state;
}

function key(owner: string, project: string) {
  return storageKey(owner, project, BYOD_STATE_VERSION);
}

export function createMemoryStore(): ByodStore {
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

export function createBrowserStore(): ByodStore {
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
