import { removeLocal, writeLocal } from "../../../progress/account";
import { ownerId, storageKey } from "../persistence";
import { SOC_STATE_VERSION } from "./types";
import type { SocState } from "./types";

export interface SocStore {
  load(project: string): SocState | null;
  save(project: string, state: SocState): void;
  clear(project: string): void;
}

const isRecord = (value: unknown) => !!value && typeof value === "object" && !Array.isArray(value);

export function acceptSaved(value: unknown, project: string): SocState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as SocState;
  if (state.version !== SOC_STATE_VERSION || state.project !== project) return null;
  if (!Array.isArray(state.viewed) || !Array.isArray(state.searches) || !Array.isArray(state.rules)) return null;
  if (!isRecord(state.verdicts) || !isRecord(state.findings)) return null;
  if (typeof state.lastQuery !== "string" || typeof state.note !== "string" || typeof state.nextRuleId !== "number" || typeof state.pcapFilter !== "string") return null;
  return { ...state, findings: { ...state.findings, zero: typeof state.findings.zero === "string" ? state.findings.zero : "" } };
}

const key = (owner: string, project: string) => `${storageKey(owner, project, SOC_STATE_VERSION)}:soc`;

export function createMemoryStore(): SocStore {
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

export function createBrowserStore(): SocStore {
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
