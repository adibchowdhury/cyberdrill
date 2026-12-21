import { GUEST, parseMeta, slotFor, type StorageArea, type SyncMeta } from "./state-plan";

/**
 * Who is signed in, for the browser storage code.
 *
 * The Supabase browser client keeps the session in cookies, so storage code cannot find the user by
 * itself. ProgressSync (components/auth/progress-sync.tsx) reads the session and calls setCurrentUser.
 * The last known user id is remembered so the first paint of a reload already reads the right saves;
 * ProgressSync corrects it as soon as the session is read.
 */

const HINT_KEY = "cyberdrill:session-user:v1";
const READY_TIMEOUT_MS = 4000;

let userId: string | null | undefined;
const userListeners = new Set<() => void>();
const changeListeners = new Set<(area: StorageArea, key: string) => void>();

let ready = true;
let readyWaiters: (() => void)[] = [];
let readyTimer: ReturnType<typeof setTimeout> | undefined;

function storage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function validId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9-]{1,64}$/.test(value) && value !== GUEST;
}

function init() {
  if (userId !== undefined) return;
  let hint: string | null = null;
  try {
    hint = storage()?.getItem(HINT_KEY) ?? null;
  } catch {
    hint = null;
  }
  userId = validId(hint) ? hint : null;
  if (userId) waitForSync();
}

function settle() {
  ready = true;
  clearTimeout(readyTimer);
  const waiters = readyWaiters;
  readyWaiters = [];
  for (const resolve of waiters) resolve();
}

function waitForSync() {
  ready = false;
  clearTimeout(readyTimer);
  // Offline or slow: never hold the simulators back for long.
  readyTimer = setTimeout(settle, READY_TIMEOUT_MS);
}

/** The signed-in user's id, or null for a signed-out visitor. */
export function currentUserId(): string | null {
  init();
  return userId ?? null;
}

/** The owner segment used in browser storage keys: the user id, or "guest". */
export function currentOwner(): string {
  return currentUserId() ?? GUEST;
}

/** Called by ProgressSync whenever the session is read or changes. */
export function setCurrentUser(id: string | null) {
  init();
  const next = validId(id) ? id : null;
  const store = storage();
  try {
    if (next) store?.setItem(HINT_KEY, next);
    else store?.removeItem(HINT_KEY);
  } catch {
    // Without the hint the next reload starts as a guest until the session is read.
  }
  if (next === userId) return;
  userId = next;
  if (next) waitForSync();
  else settle();
  for (const listener of userListeners) listener();
}

export function subscribeUser(listener: () => void) {
  userListeners.add(listener);
  return () => {
    userListeners.delete(listener);
  };
}

/** Account sync finished its first pass for this user (or gave up). Simulators may load now. */
export function markProgressReady(id: string) {
  if (id === currentUserId()) settle();
}

/**
 * Resolves once this browser holds the account's latest saves, so a simulator never loads a stale
 * copy and then saves it over newer work. Resolves at once for signed-out visitors.
 */
export function whenProgressReady(): Promise<void> {
  init();
  if (ready) return Promise.resolve();
  return new Promise((resolve) => readyWaiters.push(resolve));
}

function metaKey(owner: string) {
  return `cyberdrill:sync:${owner}:v1`;
}

export function readSyncMeta(owner: string): SyncMeta {
  try {
    return parseMeta(storage()?.getItem(metaKey(owner)) ?? null);
  } catch {
    return {};
  }
}

export function writeSyncMeta(owner: string, meta: SyncMeta) {
  try {
    storage()?.setItem(metaKey(owner), JSON.stringify(meta));
  } catch {
    return;
  }
}

/** Record that a saved key changed in this browser, so account sync sends it. */
export function noteLocalChange(area: StorageArea, key: string) {
  const owner = currentUserId();
  if (owner) {
    const slot = slotFor(area, key, owner);
    if (slot) {
      const meta = readSyncMeta(owner);
      meta[slot] = { at: new Date().toISOString(), dirty: true };
      writeSyncMeta(owner, meta);
    }
  }
  for (const listener of changeListeners) listener(area, key);
}

export function subscribeLocalChanges(listener: (area: StorageArea, key: string) => void) {
  changeListeners.add(listener);
  return () => {
    changeListeners.delete(listener);
  };
}

/** localStorage.setItem that account sync knows about. Returns false when the browser refused. */
export function writeLocal(key: string, value: string): boolean {
  const store = storage();
  if (!store) return false;
  try {
    if (store.getItem(key) === value) return true;
    store.setItem(key, value);
  } catch {
    return false;
  }
  noteLocalChange("ls", key);
  return true;
}

/** localStorage.removeItem that account sync knows about, so a reset reaches other devices. */
export function removeLocal(key: string) {
  const store = storage();
  if (!store) return;
  try {
    if (store.getItem(key) === null) return;
    store.removeItem(key);
  } catch {
    return;
  }
  noteLocalChange("ls", key);
}

/** For tests: forget the current user and readiness. */
export function resetAccountStateForTests() {
  userId = undefined;
  ready = true;
  clearTimeout(readyTimer);
  readyWaiters = [];
  userListeners.clear();
  changeListeners.clear();
}
