import { removeLocal, writeLocal } from "../../../progress/account";
import { ownerId, storageKey } from "../persistence";
import { LAB_STATE_VERSION } from "./types";
import type { LabState } from "./types";

export interface LabStore {
  load(project: string): LabState | null;
  save(project: string, state: LabState): void;
  clear(project: string): void;
}

const isRecord = (value: unknown) => !!value && typeof value === "object" && !Array.isArray(value);

export function acceptSaved(value: unknown, project: string): LabState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as LabState;
  if (state.version !== LAB_STATE_VERSION || state.project !== project) return null;
  if (!Array.isArray(state.networks) || !Array.isArray(state.vms) || !Array.isArray(state.console) || !Array.isArray(state.pings) || !Array.isArray(state.scans) || !Array.isArray(state.traffic) || !Array.isArray(state.rules) || !Array.isArray(state.viewed)) return null;
  if (!isRecord(state.pcaps) || typeof state.journal !== "string" || typeof state.target !== "string") return null;
  return state;
}

function key(owner: string, project: string) {
  return storageKey(owner, project, LAB_STATE_VERSION);
}

export function createMemoryStore(): LabStore {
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

export function createBrowserStore(): LabStore {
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
