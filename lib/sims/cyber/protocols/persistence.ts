import { removeLocal, writeLocal } from "../../../progress/account";
import { ownerId, storageKey } from "../persistence";
import { PROTOCOLS_STATE_VERSION } from "./types";
import type { ProtocolsState } from "./types";

export interface ProtocolsStore {
  load(project: string): ProtocolsState | null;
  save(project: string, state: ProtocolsState): void;
  clear(project: string): void;
}

export function acceptSaved(value: unknown, project: string): ProtocolsState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as ProtocolsState;
  if (state.version !== PROTOCOLS_STATE_VERSION || state.project !== project) return null;
  for (const record of [state.inventory, state.opsgw, state.files01, state.fsold, state.web, state.dns, state.answers]) {
    if (!record || typeof record !== "object" || Array.isArray(record)) return null;
  }
  if (!Array.isArray(state.viewed) || !state.dns.flagged || typeof state.dns.flagged !== "object") return null;
  return state;
}

const key = (owner: string, project: string) => storageKey(owner, project, PROTOCOLS_STATE_VERSION);

export function createMemoryStore(): ProtocolsStore {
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

export function createBrowserStore(): ProtocolsStore {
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
