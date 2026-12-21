import { removeLocal, writeLocal } from "../../../progress/account";
import { ownerId, storageKey } from "../persistence";
import { INITIAL_ORDER } from "./scenario";
import { FIREWALL_STATE_VERSION } from "./types";
import type { FirewallState } from "./types";

export interface FirewallStore {
  load(project: string): FirewallState | null;
  save(project: string, state: FirewallState): void;
  clear(project: string): void;
}

export function acceptSaved(value: unknown, project: string): FirewallState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as FirewallState;
  if (state.version !== FIREWALL_STATE_VERSION || state.project !== project) return null;
  if (!state.classified || typeof state.classified !== "object" || !state.stateAnswers || typeof state.stateAnswers !== "object") return null;
  if (!state.enabled || typeof state.enabled !== "object" || !Array.isArray(state.order) || !Array.isArray(state.steps) || !Array.isArray(state.viewed) || typeof state.note !== "string") return null;
  if (state.order.length !== INITIAL_ORDER.length || !INITIAL_ORDER.every((id) => state.order.includes(id))) return null;
  return state;
}

function key(owner: string, project: string) {
  return storageKey(owner, project, FIREWALL_STATE_VERSION);
}

export function createMemoryStore(): FirewallStore {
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

export function createBrowserStore(): FirewallStore {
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
