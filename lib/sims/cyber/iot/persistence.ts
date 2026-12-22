import { removeLocal, writeLocal } from "../../../progress/account";
import { ownerId, storageKey } from "../persistence";
import { DEVICES } from "./scenario";
import { IOT_STATE_VERSION } from "./types";
import type { IotState } from "./types";

export interface IotStore {
  load(project: string): IotState | null;
  save(project: string, state: IotState): void;
  clear(project: string): void;
}

export function acceptSaved(value: unknown, project: string): IotState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as IotState;
  if (state.version !== IOT_STATE_VERSION || state.project !== project) return null;
  if (!state.devices || typeof state.devices !== "object" || Array.isArray(state.devices)) return null;
  const complete = DEVICES.every((item) => {
    const dev = state.devices[item.id];
    return !!dev && typeof dev === "object" && !!dev.services && !!dev.cred && !!dev.fw && !!dev.inv;
  });
  if (!complete) return null;
  for (const list of [state.ran, state.rules, state.viewed, state.console]) {
    if (!Array.isArray(list)) return null;
  }
  if (!state.answers || typeof state.answers !== "object" || typeof state.nextRuleId !== "number") return null;
  return state;
}

function key(owner: string, project: string) {
  return storageKey(owner, project, IOT_STATE_VERSION);
}

export function createMemoryStore(): IotStore {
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

export function createBrowserStore(): IotStore {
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
