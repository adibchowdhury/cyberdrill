import { removeLocal, writeLocal } from "../../../progress/account";
import { ownerId, storageKey } from "../persistence";
import { HELPDESK_STATE_VERSION } from "./types";
import type { HelpdeskState } from "./types";

export interface HelpdeskStore {
  load(project: string): HelpdeskState | null;
  save(project: string, state: HelpdeskState): void;
  clear(project: string): void;
}

export function acceptSaved(value: unknown, project: string): HelpdeskState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as HelpdeskState;
  if (state.version !== HELPDESK_STATE_VERSION || state.project !== project) return null;
  for (const list of [state.viewed, state.events, state.phone, state.chat, state.sentAlerts, state.techniques, state.pressures]) if (!Array.isArray(list)) return null;
  for (const object of [state.accounts, state.note]) if (!object || typeof object !== "object") return null;
  if (typeof state.alertText !== "string" || typeof state.alertAudience !== "string" || typeof state.insider !== "string") return null;
  return state;
}

function key(owner: string, project: string) {
  return storageKey(owner, project, HELPDESK_STATE_VERSION);
}

export function createMemoryStore(): HelpdeskStore {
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

export function createBrowserStore(): HelpdeskStore {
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
