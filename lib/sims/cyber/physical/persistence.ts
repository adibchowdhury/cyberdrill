import { removeLocal, writeLocal } from "../../../progress/account";
import { ownerId, storageKey } from "../persistence";
import { PHYSICAL_STATE_VERSION } from "./types";
import type { PhysicalState } from "./types";

export interface PhysicalStore {
  load(project: string): PhysicalState | null;
  save(project: string, state: PhysicalState): void;
  clear(project: string): void;
}

const isRecord = (value: unknown) => !!value && typeof value === "object" && !Array.isArray(value);

export function acceptSaved(value: unknown, project: string): PhysicalState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as PhysicalState;
  if (state.version !== PHYSICAL_STATE_VERSION || state.project !== project) return null;
  if (!Array.isArray(state.inspected) || !isRecord(state.settings) || !isRecord(state.answers) || typeof state.spot !== "string" || typeof state.tab !== "string") return null;
  return state;
}

const key = (owner: string, project: string) => storageKey(owner, project, PHYSICAL_STATE_VERSION);

export function createMemoryStore(): PhysicalStore {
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

export function createBrowserStore(): PhysicalStore {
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
