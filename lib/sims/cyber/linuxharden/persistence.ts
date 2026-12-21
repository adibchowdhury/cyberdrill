import { removeLocal, writeLocal } from "../../../progress/account";
import { ownerId, storageKey } from "../persistence";
import { LINUXHARDEN_STATE_VERSION } from "./types";
import type { LinuxHardenState } from "./types";

export interface LinuxHardenStore {
  load(project: string): LinuxHardenState | null;
  save(project: string, state: LinuxHardenState): void;
  clear(project: string): void;
}

export function acceptSaved(value: unknown, project: string): LinuxHardenState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as LinuxHardenState;
  if (state.version !== LINUXHARDEN_STATE_VERSION || state.project !== project) return null;
  if (!state.files || typeof state.files.sshd_config !== "string" || !state.sshLoaded || typeof state.sshLoaded !== "object") return null;
  if (!Array.isArray(state.console) || !Array.isArray(state.ran) || !Array.isArray(state.viewed) || !Array.isArray(state.sudoMembers)) return null;
  if (!state.ufw || !Array.isArray(state.ufw.rules) || !state.perms || typeof state.perms !== "object" || !state.checklist || typeof state.checklist !== "object") return null;
  return state;
}

function key(owner: string, project: string) {
  return storageKey(owner, project, LINUXHARDEN_STATE_VERSION);
}

export function createMemoryStore(): LinuxHardenStore {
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

export function createBrowserStore(): LinuxHardenStore {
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
