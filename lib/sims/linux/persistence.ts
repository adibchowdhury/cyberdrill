import { CLOCK } from "./fs";
import { DEFAULT_SUDOERS, SUDOERS_README } from "./sudoers";
import { LINUX_STATE_VERSION } from "./types";
import type { MachineState } from "./types";

/** Key under which a learner's machine is saved. The path is in the key so paths never share state. */
export function linuxStorageKey(owner: string, project: string) {
  return `cyberdrill:sims:linux-administration:${owner}:${project}:v${LINUX_STATE_VERSION}`;
}

export function acceptSavedLinux(value: unknown): MachineState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as MachineState;
  if (state.version !== LINUX_STATE_VERSION) return null;
  if (typeof state.hostname !== "string" || typeof state.cwd !== "string") return null;
  if (!state.nodes || !state.vars || !Array.isArray(state.history) || !Array.isArray(state.log) || !state.ticket) return null;
  // Machines saved before the sudo module have no sudoers policy: give them the stock one so sudo keeps working.
  if (!state.nodes["/etc/sudoers"]) {
    const mtime = CLOCK.toISOString();
    state.nodes["/etc/sudoers"] = { type: "file", owner: "root", group: "root", mode: 0o440, mtime, content: DEFAULT_SUDOERS };
    state.nodes["/etc/sudoers.d"] ??= { type: "dir", owner: "root", group: "root", mode: 0o750, mtime };
    state.nodes["/etc/sudoers.d/README"] ??= { type: "file", owner: "root", group: "root", mode: 0o440, mtime, content: SUDOERS_README };
  }
  return state;
}

export function serializeLinux(state: MachineState) {
  return JSON.stringify(state);
}

export function parseLinux(raw: string | null) {
  if (!raw) return null;
  try {
    return acceptSavedLinux(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** The signed-in learner's id, read from the Supabase session in the browser, or "guest". */
export function linuxOwnerId() {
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
