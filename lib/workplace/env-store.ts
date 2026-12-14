import { environmentProblem } from "@/lib/workplace/edit";
import type { EnvironmentConfig } from "@/lib/workplace/types";

const DB_NAME = "cyberdrill-workplace";
const STORE = "environments";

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

export function workplaceEnvKey(owner = ownerId()) {
  return `workplace-env:${owner}:v1`;
}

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

function asConfig(value: unknown): EnvironmentConfig | null {
  if (!value || typeof value !== "object") return null;
  const config = value as EnvironmentConfig;
  if (!Array.isArray(config.rooms) || !Array.isArray(config.racks) || !Array.isArray(config.devices) || !Array.isArray(config.links) || !config.building) return null;
  if (environmentProblem(config)) return null;
  return config;
}

export async function loadWorkplaceEnv() {
  try {
    const db = await openDb();
    const raw = await requestToPromise(db.transaction(STORE).objectStore(STORE).get(workplaceEnvKey()));
    db.close();
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    return asConfig(parsed);
  } catch {
    return null;
  }
}

export async function saveWorkplaceEnv(config: EnvironmentConfig) {
  if (environmentProblem(config)) return;
  const db = await openDb();
  await requestToPromise(db.transaction(STORE, "readwrite").objectStore(STORE).put(JSON.stringify(config), workplaceEnvKey()));
  db.close();
}
