import { removeLocal, writeLocal } from "../../../progress/account";
import { ownerId, storageKey } from "../persistence";
import { OFFICE_STATE_VERSION } from "./types";
import type { OfficeState } from "./types";

export interface OfficeStore {
  load(project: string): OfficeState | null;
  save(project: string, state: OfficeState): void;
  clear(project: string): void;
}

const isRecord = (value: unknown) => !!value && typeof value === "object" && !Array.isArray(value);

export function acceptSaved(value: unknown, project: string): OfficeState | null {
  if (!isRecord(value)) return null;
  const state = value as OfficeState;
  if (state.version !== OFFICE_STATE_VERSION || state.project !== project) return null;
  if (!isRecord(state.placements) || !isRecord(state.logged) || !Array.isArray(state.inspected)) return null;
  if (typeof state.reportDownloaded !== "boolean") return null;
  return state;
}

const key = (owner: string, project: string) => storageKey(owner, project, OFFICE_STATE_VERSION);

export function createMemoryStore(): OfficeStore {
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

export function createBrowserStore(): OfficeStore {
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
