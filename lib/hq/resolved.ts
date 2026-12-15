"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * To-dos the owner marked resolved, saved in this browser: key → when it was resolved.
 * Keys change when the underlying thing happens again (a new missed shift, a new report),
 * so a resolved item only stays hidden for the occurrence it was resolved for.
 */
const STORAGE_KEY = "hq-resolved-todos";
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;
const EMPTY: ReadonlySet<string> = new Set();

let cache: { raw: string | null; keys: ReadonlySet<string> } | null = null;
const listeners = new Set<() => void>();

function read(): Record<string, number> {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}");
    return parsed && typeof parsed === "object" ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function write(entries: Record<string, number>) {
  const cutoff = Date.now() - KEEP_MS;
  const kept = Object.fromEntries(Object.entries(entries).filter(([, at]) => typeof at === "number" && at > cutoff));
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(kept));
  } catch {
    // Storage full or blocked: the item just comes back on reload.
  }
  listeners.forEach((listener) => listener());
}

function snapshot(): ReadonlySet<string> {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!cache || cache.raw !== raw) cache = { raw, keys: new Set(Object.keys(read())) };
  return cache.keys;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The resolved to-do keys, plus functions to resolve one and to bring them all back. */
export function useResolvedTodos() {
  const resolved = useSyncExternalStore(subscribe, snapshot, () => EMPTY);
  const resolve = useCallback((key: string) => write({ ...read(), [key]: Date.now() }), []);
  const restore = useCallback((keys: string[]) => {
    const entries = read();
    for (const key of keys) delete entries[key];
    write(entries);
  }, []);
  return { resolved, resolve, restore };
}
