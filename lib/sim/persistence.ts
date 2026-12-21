import { currentOwner, noteLocalChange, whenProgressReady } from "../progress/account";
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
  return currentOwner();
}

/**
 * Old Windows Server saves in localStorage (`cyberdrill:sim:<owner>:<machine>:v<n>`, five parts).
 * Cloud simulator saves share the prefix but have six parts, so they are left alone.
 */
export function isLegacyWindowsKey(key: string) {
  return key.startsWith("cyberdrill:sim:") && key.split(":").length === 5;
}

function discardLocalStorage(machineId: string, owner: string) {
  const prefix = `cyberdrill:sim:${owner}:${machineId}:`;
  const stale: string[] = [];
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (key && (key.startsWith(prefix) || isLegacyWindowsKey(key))) stale.push(key);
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

/** Raw access to saved machines, for account sync. Values are the saved JSON text. */
export async function listMachineKeys(): Promise<string[]> {
  const db = await openDb();
  try {
    const keys = await requestToPromise(db.transaction(STORE).objectStore(STORE).getAllKeys());
    return keys.filter((key): key is string => typeof key === "string");
  } finally {
    db.close();
  }
}

export async function readMachineRaw(key: string): Promise<string | null> {
  const db = await openDb();
  try {
    const raw = await requestToPromise(db.transaction(STORE).objectStore(STORE).get(key));
    if (typeof raw === "string") return raw;
    return raw ? JSON.stringify(raw) : null;
  } finally {
    db.close();
  }
}

/** Write or delete a saved machine without marking it as changed in this browser. */
export async function writeMachineRaw(key: string, json: string | null) {
  const db = await openDb();
  try {
    const store = db.transaction(STORE, "readwrite").objectStore(STORE);
    if (json === null) await requestToPromise(store.delete(key));
    else await requestToPromise(store.put(json, key));
  } finally {
    db.close();
  }
}

export function createIndexedDbStore(): SimStore {
  return {
    async load(id) {
      try {
        // Let account sync bring in this learner's latest machine first.
        await whenProgressReady();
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
      const objects = db.transaction(STORE, "readwrite").objectStore(STORE);
      const previous = await requestToPromise(objects.get(key));
      if (previous !== json) await requestToPromise(objects.put(json, key));
      db.close();
      if (previous !== json) noteLocalChange("idb", key);
      return { bytes: new TextEncoder().encode(json).length, ms: performance.now() - started };
    },
    async clear(id) {
      try {
        const owner = ownerId();
        discardLocalStorage(id, owner);
        const key = storageKey(owner, id);
        const db = await openDb();
        const objects = db.transaction(STORE, "readwrite").objectStore(STORE);
        const existed = (await requestToPromise(objects.count(key))) > 0;
        await requestToPromise(objects.delete(key));
        db.close();
        if (existed) noteLocalChange("idb", key);
      } catch {
        return;
      }
    },
  };
}
