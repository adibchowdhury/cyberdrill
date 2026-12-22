import { removeLocal, writeLocal } from "../../../progress/account";
import { ownerId, storageKey } from "../persistence";
import { SEGMENT_STATE_VERSION } from "./types";
import type { SegmentState } from "./types";

export interface SegmentStore {
  load(project: string): SegmentState | null;
  save(project: string, state: SegmentState): void;
  clear(project: string): void;
}

export function acceptSaved(value: unknown, project: string): SegmentState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as SegmentState;
  if (state.version !== SEGMENT_STATE_VERSION || state.project !== project) return null;
  if (!state.zones || typeof state.zones !== "object" || Array.isArray(state.zones)) return null;
  for (const list of [state.ran, state.rules, state.viewed, state.console]) {
    if (!Array.isArray(list)) return null;
  }
  if (!state.remote || typeof state.remote !== "object" || !Array.isArray(state.remote.apps) || typeof state.nextRuleId !== "number") return null;
  return state;
}

function key(owner: string, project: string) {
  return storageKey(owner, project, SEGMENT_STATE_VERSION);
}

export function createMemoryStore(): SegmentStore {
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

export function createBrowserStore(): SegmentStore {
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
