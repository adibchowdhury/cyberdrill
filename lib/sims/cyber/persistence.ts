import { CYBER_STATE_VERSION } from "./types";
import type { CyberState } from "./types";

export interface CyberStore {
  load(project: string): CyberState | null;
  save(project: string, state: CyberState): void;
  clear(project: string): void;
}

/** The key includes the path, so no path's saved state is ever read by another path. */
export function storageKey(owner: string, project: string, version = CYBER_STATE_VERSION) {
  return `cyberdrill:sims:cybersecurity:${owner}:${project}:v${version}`;
}

export function acceptSaved(value: unknown, project: string): CyberState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as CyberState;
  if (state.version !== CYBER_STATE_VERSION || state.project !== project) return null;
  if (!state.answers || !Array.isArray(state.ran) || !Array.isArray(state.evidence) || !Array.isArray(state.console) || !Array.isArray(state.lookups) || !Array.isArray(state.viewed)) return null;
  if (typeof state.note !== "string" || typeof state.dnsName !== "string") return null;
  return state;
}

export function createMemoryStore(): CyberStore {
  const entries = new Map<string, string>();
  return {
    load(project) {
      const raw = entries.get(storageKey("guest", project));
      try {
        return raw ? acceptSaved(JSON.parse(raw), project) : null;
      } catch {
        return null;
      }
    },
    save(project, state) {
      entries.set(storageKey("guest", project), JSON.stringify(state));
    },
    clear(project) {
      entries.delete(storageKey("guest", project));
    },
  };
}

export function ownerId() {
  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index) ?? "";
      if (!/^sb-.+-auth-token$/.test(key)) continue;
      const parsed = JSON.parse(localStorage.getItem(key) || "null") as { user?: { id?: string } };
      if (typeof parsed?.user?.id === "string" && parsed.user.id) return parsed.user.id;
    }
  } catch {
    return "guest";
  }
  return "guest";
}

/** Browser store, keyed by the signed-in user id like the Windows simulator's. */
export function createBrowserStore(): CyberStore {
  return {
    load(project) {
      try {
        const raw = localStorage.getItem(storageKey(ownerId(), project));
        return raw ? acceptSaved(JSON.parse(raw), project) : null;
      } catch {
        return null;
      }
    },
    save(project, state) {
      try {
        localStorage.setItem(storageKey(ownerId(), project), JSON.stringify(state));
      } catch {
        return;
      }
    },
    clear(project) {
      try {
        localStorage.removeItem(storageKey(ownerId(), project));
      } catch {
        return;
      }
    },
  };
}
