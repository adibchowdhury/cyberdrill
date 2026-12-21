import { removeLocal, writeLocal } from "../../../progress/account";
import { ownerId, storageKey } from "../persistence";
import { HARDEN_STATE_VERSION } from "./types";
import type { HardenState } from "./types";

export interface HardenStore {
  load(project: string): HardenState | null;
  save(project: string, state: HardenState): void;
  clear(project: string): void;
}

export function acceptSaved(value: unknown, project: string): HardenState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as HardenState;
  if (state.version !== HARDEN_STATE_VERSION || state.project !== project) return null;
  const m = state.machine;
  if (!m || typeof m !== "object" || !Array.isArray(m.admins) || !Array.isArray(m.users) || !Array.isArray(m.firewall) || !m.audit || !m.password || !m.bitlocker || !m.defender) return null;
  if (!Array.isArray(state.console) || !Array.isArray(state.verified) || !Array.isArray(state.viewed)) return null;
  if (!state.record || typeof state.record !== "object" || !state.summary || typeof state.summary !== "object") return null;
  if (typeof state.recoveryKey !== "string" || typeof state.exceptionOwner !== "string") return null;
  return state;
}

function key(owner: string, project: string) {
  return storageKey(owner, project, HARDEN_STATE_VERSION);
}

export function createMemoryStore(): HardenStore {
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

export function createBrowserStore(): HardenStore {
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
