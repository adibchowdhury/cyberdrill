/**
 * Pure rules for saving browser progress to the account. No browser or network access here,
 * so every rule is covered by lib/progress/run-sync-tests.ts.
 *
 * Saved state lives in the browser under keys that contain the owner ("guest" or the user id),
 * for example `cyberdrill:sims:linux-administration:<owner>:<project>:v3`. On the server the
 * owner is replaced by "~" and the store is named in front, so one row ("slot") follows the
 * learner to every device: `ls:cyberdrill:sims:linux-administration:~:<project>:v3`.
 */

export type StorageArea = "ls" | "idb";

export const GUEST = "guest";
const OWNER_MARK = ":~:";

/** Browser keys with no owner in them that still follow the learner (the Interview Academy role). */
export const GLOBAL_SYNCED_KEYS = ["cyberdrill:academy-role:v1"] as const;

/** Simulator and scenario lab saves in localStorage, plus Windows Server machines in IndexedDB. */
function isStateKey(area: StorageArea, key: string) {
  if (area === "idb") return key.startsWith("cyberdrill:sim:");
  return key.startsWith("cyberdrill:sim:") || key.startsWith("cyberdrill:sims:");
}

function validOwner(owner: string) {
  return Boolean(owner) && !owner.includes(":") && owner !== "~";
}

/** The account slot for a browser key that belongs to `owner`, or null when the key is not synced. */
export function slotFor(area: StorageArea, key: string, owner: string): string | null {
  if (area === "ls" && (GLOBAL_SYNCED_KEYS as readonly string[]).includes(key)) return `ls:${key}`;
  if (!validOwner(owner) || !isStateKey(area, key)) return null;
  const mark = `:${owner}:`;
  const at = key.indexOf(mark);
  if (at < 0 || key.indexOf(mark, at + 1) >= 0) return null;
  return `${area}:${key.slice(0, at)}${OWNER_MARK}${key.slice(at + mark.length)}`;
}

/** The browser key for an account slot, for `owner`. */
export function keyForSlot(slot: string, owner: string): { area: StorageArea; key: string } | null {
  const area = slot.startsWith("ls:") ? "ls" : slot.startsWith("idb:") ? "idb" : null;
  if (!area) return null;
  const rest = slot.slice(area.length + 1);
  if (area === "ls" && (GLOBAL_SYNCED_KEYS as readonly string[]).includes(rest)) return { area, key: rest };
  if (!validOwner(owner) || !isStateKey(area, rest)) return null;
  const at = rest.indexOf(OWNER_MARK);
  if (at < 0 || rest.indexOf(OWNER_MARK, at + 1) >= 0) return null;
  return { area, key: `${rest.slice(0, at)}:${owner}:${rest.slice(at + OWNER_MARK.length)}` };
}

/** Where a browser key saved by a signed-out visitor moves when that visitor's work is adopted by an account. */
export function adoptedKey(area: StorageArea, guestKey: string, userId: string): string | null {
  const slot = slotFor(area, guestKey, GUEST);
  if (!slot || (GLOBAL_SYNCED_KEYS as readonly string[]).includes(guestKey)) return null;
  return keyForSlot(slot, userId)?.key ?? null;
}

export type SlotMeta = { at: string; dirty: boolean };
export type SyncMeta = Record<string, SlotMeta>;

export type LocalSlot = { present: boolean; meta?: SlotMeta };

function time(value: string) {
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Decide, slot by slot, whether this browser takes the account's copy or sends its own.
 * The most recently changed copy wins. A browser that never synced a slot takes the account's copy,
 * because it cannot tell how old its own copy is.
 */
export function planSlots(local: Record<string, LocalSlot>, remote: Record<string, string>) {
  const download: string[] = [];
  const upload: string[] = [];
  for (const slot of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const mine = local[slot] ?? { present: false };
    const theirs = remote[slot];
    const meta = mine.meta;
    if (theirs === undefined) {
      // A dirty slot that is no longer present was reset: send the reset so other devices drop it too.
      if (mine.present || meta?.dirty) upload.push(slot);
      continue;
    }
    if (!meta) {
      download.push(slot);
      continue;
    }
    if (meta.dirty) {
      if (time(theirs) > time(meta.at)) download.push(slot);
      else upload.push(slot);
      continue;
    }
    if (time(theirs) > time(meta.at) || !mine.present) download.push(slot);
  }
  return { download: download.sort(), upload: upload.sort() };
}

/** Group rows to send so no single request is too large. */
export function batchRows<T extends { value: string | null }>(rows: T[], maxBytes = 900_000, maxRows = 20): T[][] {
  const batches: T[][] = [];
  let current: T[] = [];
  let size = 0;
  for (const row of rows) {
    const bytes = row.value?.length ?? 0;
    if (current.length && (size + bytes > maxBytes || current.length >= maxRows)) {
      batches.push(current);
      current = [];
      size = 0;
    }
    current.push(row);
    size += bytes;
  }
  if (current.length) batches.push(current);
  return batches;
}

/** Parse saved sync bookkeeping, dropping anything malformed. */
export function parseMeta(raw: string | null): SyncMeta {
  if (!raw) return {};
  try {
    const value = JSON.parse(raw) as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const meta: SyncMeta = {};
    for (const [slot, entry] of Object.entries(value as Record<string, unknown>)) {
      const item = entry as Partial<SlotMeta> | null;
      if (item && typeof item.at === "string" && typeof item.dirty === "boolean") meta[slot] = { at: item.at, dirty: item.dirty };
    }
    return meta;
  } catch {
    return {};
  }
}
