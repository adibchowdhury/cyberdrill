import { removeLocal, writeLocal } from "../../../progress/account";
import { ownerId, storageKey } from "../persistence";
import { LOGGING_STATE_VERSION } from "./types";
import type { LoggingState } from "./types";

export interface LoggingStore {
  load(project: string): LoggingState | null;
  save(project: string, state: LoggingState): void;
  clear(project: string): void;
}

const isRecord = (value: unknown) => !!value && typeof value === "object" && !Array.isArray(value);

export function acceptSaved(value: unknown, project: string): LoggingState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as LoggingState;
  if (state.version !== LOGGING_STATE_VERSION || state.project !== project) return null;
  if (!isRecord(state.audit) || !isRecord(state.sysmon) || !isRecord(state.rules) || !isRecord(state.tests)) return null;
  if (!Array.isArray(state.viewed) || !Array.isArray(state.categories) || typeof state.note !== "string") return null;
  if (typeof state.cmdLine !== "boolean" || typeof state.sysmonInstalled !== "boolean" || typeof state.securityLogBytes !== "number") return null;
  return state;
}

function key(owner: string, project: string) {
  return storageKey(owner, project, LOGGING_STATE_VERSION);
}

export function createMemoryStore(): LoggingStore {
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

export function createBrowserStore(): LoggingStore {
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
