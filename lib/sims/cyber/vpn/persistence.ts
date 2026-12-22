import { removeLocal, writeLocal } from "../../../progress/account";
import { ownerId, storageKey } from "../persistence";
import { VPN_STATE_VERSION } from "./types";
import type { VpnState } from "./types";

export interface VpnStore {
  load(project: string): VpnState | null;
  save(project: string, state: VpnState): void;
  clear(project: string): void;
}

export function acceptSaved(value: unknown, project: string): VpnState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as VpnState;
  if (state.version !== VPN_STATE_VERSION || state.project !== project) return null;
  for (const list of [state.ran, state.viewed, state.console, state.blocked, state.log]) {
    if (!Array.isArray(list)) return null;
  }
  for (const record of [state.gw, state.scope, state.logging, state.results, state.answers, state.scans]) {
    if (!record || typeof record !== "object" || Array.isArray(record)) return null;
  }
  return state;
}

function key(owner: string, project: string) {
  return storageKey(owner, project, VPN_STATE_VERSION);
}

export function createMemoryStore(): VpnStore {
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

export function createBrowserStore(): VpnStore {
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
