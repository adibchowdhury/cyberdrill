import { removeLocal, writeLocal } from "../../../progress/account";
import { ownerId, storageKey } from "../persistence";
import { DOWNLOAD_STATE_VERSION } from "./types";
import type { DownloadState } from "./types";

export interface DownloadStore {
  load(project: string): DownloadState | null;
  save(project: string, state: DownloadState): void;
  clear(project: string): void;
}

export function acceptSaved(value: unknown, project: string): DownloadState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as DownloadState;
  if (state.version !== DOWNLOAD_STATE_VERSION || state.project !== project) return null;
  if (!state.chain || typeof state.chain !== "object" || !Array.isArray(state.ran) || !Array.isArray(state.tlsRisks) || !Array.isArray(state.console) || !Array.isArray(state.viewed)) return null;
  if (typeof state.note !== "string" || typeof state.computedHash !== "string") return null;
  return state;
}

function key(owner: string, project: string) {
  return storageKey(owner, project, DOWNLOAD_STATE_VERSION);
}

export function createMemoryStore(): DownloadStore {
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

export function createBrowserStore(): DownloadStore {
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
