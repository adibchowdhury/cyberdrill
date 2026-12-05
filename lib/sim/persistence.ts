import { defaultWorkspace, STATE_VERSION } from "./types";
import type { MachineState } from "./types";

export type SaveInfo = { bytes: number; ms: number };

export interface SimStore {
  load(id: string): Promise<MachineState | null>;
  save(id: string, state: MachineState): Promise<SaveInfo>;
  clear(id: string): Promise<void>;
}

export function storageKey(owner: string, machineId: string, version = STATE_VERSION) {
  return `cyberdrill:sim:${owner}:${machineId}:v${version}`;
}

export function acceptSaved(value: unknown, version = STATE_VERSION): MachineState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as MachineState;
  if (state.version !== version) return null;
  if (typeof state.hostname !== "string" || !state.fs?.nodes || !state.fs.volumes?.length || !state.desktop) return null;
  if (!state.workspace?.ticket) state.workspace = defaultWorkspace();
  return state;
}

function measure(state: MachineState, write: (json: string) => void): SaveInfo {
  const started = typeof performance === "undefined" ? Date.now() : performance.now();
  const json = JSON.stringify(state);
  write(json);
  const finished = typeof performance === "undefined" ? Date.now() : performance.now();
  return { bytes: new TextEncoder().encode(json).length, ms: finished - started };
}

export function createMemoryStore(): SimStore {
  const entries = new Map<string, string>();
  const owner = "guest";
  return {
    async load(id) {
      try {
        const raw = entries.get(storageKey(owner, id));
        return raw ? acceptSaved(JSON.parse(raw)) : null;
      } catch {
        return null;
      }
    },
    async save(id, state) {
      const key = storageKey(owner, id);
      return measure(state, (json) => entries.set(key, json));
    },
    async clear(id) {
      entries.delete(storageKey(owner, id));
    },
  };
}

function ownerId() {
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

function discardLocalStorage(machineId: string, owner: string) {
  const prefix = `cyberdrill:sim:${owner}:${machineId}:`;
  const stale: string[] = [];
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (key?.startsWith(prefix) || key?.startsWith("cyberdrill:sim:")) stale.push(key);
  }
  for (const key of stale) localStorage.removeItem(key);
}

const DB_NAME = "cyberdrill-sim";
const STORE = "machines";

function openDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function requestToPromise<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function createIndexedDbStore(): SimStore {
  return {
    async load(id) {
      try {
        const owner = ownerId();
        discardLocalStorage(id, owner);
        const db = await openDb();
        const raw = await requestToPromise(db.transaction(STORE).objectStore(STORE).get(storageKey(owner, id)));
        db.close();
        const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
        const saved = acceptSaved(parsed);
        if (raw && !saved) await this.clear(id);
        return saved;
      } catch {
        return null;
      }
    },
    async save(id, state) {
      const key = storageKey(ownerId(), id);
      const started = performance.now();
      const json = JSON.stringify(state);
      const db = await openDb();
      await requestToPromise(db.transaction(STORE, "readwrite").objectStore(STORE).put(json, key));
      db.close();
      return { bytes: new TextEncoder().encode(json).length, ms: performance.now() - started };
    },
    async clear(id) {
      try {
        const owner = ownerId();
        discardLocalStorage(id, owner);
        const db = await openDb();
        await requestToPromise(db.transaction(STORE, "readwrite").objectStore(STORE).delete(storageKey(owner, id)));
        db.close();
      } catch {
        return;
      }
    },
  };
}
