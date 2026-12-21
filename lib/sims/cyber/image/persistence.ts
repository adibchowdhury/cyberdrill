import { removeLocal, writeLocal } from "../../../progress/account";
import { ownerId, storageKey } from "../persistence";
import { IMAGE_STATE_VERSION } from "./types";
import type { ImageState } from "./types";

export interface ImageStore {
  load(project: string): ImageState | null;
  save(project: string, state: ImageState): void;
  clear(project: string): void;
}

const isRecord = (value: unknown) => !!value && typeof value === "object" && !Array.isArray(value);

export function acceptSaved(value: unknown, project: string): ImageState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as ImageState;
  if (state.version !== IMAGE_STATE_VERSION || state.project !== project) return null;
  if (!isRecord(state.accounts) || !isRecord(state.acl) || !isRecord(state.services) || !isRecord(state.patches)) return null;
  if (!Array.isArray(state.viewed) || typeof state.note !== "string" || typeof state.updatesResumed !== "boolean") return null;
  return state;
}

function key(owner: string, project: string) {
  return storageKey(owner, project, IMAGE_STATE_VERSION);
}

export function createMemoryStore(): ImageStore {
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

export function createBrowserStore(): ImageStore {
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
