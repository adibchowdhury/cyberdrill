import { createClient } from "@/lib/supabase/client";
import { currentUserId, markProgressReady, readSyncMeta, subscribeLocalChanges, writeSyncMeta } from "@/lib/progress/account";
import { clearLessonStore, isEmptyLessonStore, readLessonStore, replaceLessonStore, subscribeLessons } from "@/lib/progress/lessons";
import { mergeProgress, sameProgress, type ProgressData } from "@/lib/progress/merge";
import { adoptedKey, batchRows, GUEST, keyForSlot, planSlots, slotFor, type LocalSlot, type StorageArea } from "@/lib/progress/state-plan";
import { listMachineKeys, readMachineRaw, writeMachineRaw } from "@/lib/sim/persistence";

type Client = ReturnType<typeof createClient>;

const LESSON_DELAY_MS = 2000;
const STATE_DELAY_MS = 5000;
const DOWNLOAD_CHUNK = 10;

function isObject(value: unknown): value is Record<string, never> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function hasIndexedDb() {
  return typeof indexedDB !== "undefined";
}

function localKeys(): string[] {
  const keys: string[] = [];
  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key) keys.push(key);
    }
  } catch {
    return keys;
  }
  return keys;
}

async function machineKeys(): Promise<string[]> {
  if (!hasIndexedDb()) return [];
  try {
    return await listMachineKeys();
  } catch {
    return [];
  }
}

async function readLocal(area: StorageArea, key: string): Promise<string | null> {
  if (area === "idb") return hasIndexedDb() ? readMachineRaw(key) : null;
  return localStorage.getItem(key);
}

async function applyLocal(area: StorageArea, key: string, value: string | null) {
  if (area === "idb") {
    if (hasIndexedDb()) await writeMachineRaw(key, value);
    return;
  }
  if (value === null) localStorage.removeItem(key);
  else localStorage.setItem(key, value);
}

/**
 * The signed-out visitor's work moves into this account, once, when the account has nothing saved yet.
 * Before this fix every learner's progress was saved as "guest", so this is how existing work is kept.
 * Afterwards the guest copies are removed, so the work can never be adopted by a second account.
 */
async function adoptGuestWork(userId: string) {
  const guestLessons = readLessonStore(GUEST);
  if (!isEmptyLessonStore(guestLessons)) {
    replaceLessonStore(mergeProgress(readLessonStore(userId), guestLessons), userId);
    clearLessonStore(GUEST);
  }

  const meta = readSyncMeta(userId);
  const now = new Date().toISOString();
  const move = async (area: StorageArea, from: string) => {
    const to = adoptedKey(area, from, userId);
    if (!to) return;
    const value = await readLocal(area, from);
    // Never overwrite work this account already has in this browser.
    if (value !== null && (await readLocal(area, to)) === null) {
      await applyLocal(area, to, value);
      const slot = slotFor(area, to, userId);
      if (slot) meta[slot] = { at: now, dirty: true };
    }
    await applyLocal(area, from, null);
  };

  for (const key of localKeys()) {
    if (key.includes(`:${GUEST}:`)) await move("ls", key);
  }
  for (const key of await machineKeys()) {
    if (key.includes(`:${GUEST}:`)) await move("idb", key);
  }
  writeSyncMeta(userId, meta);
}

/** Every synced slot this browser holds for the user, with whether a value is present. */
async function localSlots(userId: string): Promise<Record<string, LocalSlot>> {
  const meta = readSyncMeta(userId);
  const slots: Record<string, LocalSlot> = {};
  for (const [slot, entry] of Object.entries(meta)) slots[slot] = { present: false, meta: entry };
  const mark = (slot: string | null) => {
    if (slot) slots[slot] = { present: true, meta: meta[slot] };
  };
  for (const key of localKeys()) mark(slotFor("ls", key, userId));
  for (const key of await machineKeys()) mark(slotFor("idb", key, userId));
  return slots;
}

/**
 * Merge the account's saved progress into this browser, then keep saving changes.
 * Lessons, project starts and the last visit live in `learner_progress` and merge as a union.
 * Simulator, scenario lab and Interview Academy saves live in `learner_state`, one row per save;
 * the most recently changed copy wins.
 * Rows are protected by row level security. Returns a function that stops syncing.
 */
export function startProgressSync(userId: string): () => void {
  let stopped = false;
  let lessonTimer: ReturnType<typeof setTimeout> | undefined;
  let stateTimer: ReturnType<typeof setTimeout> | undefined;
  const cleanups: (() => void)[] = [];
  const active = () => !stopped && currentUserId() === userId;

  async function saveLessons(supabase: Client) {
    // Never write one account's progress into another's row (sign-out, account switch).
    if (!active()) return;
    const current = readLessonStore(userId);
    await supabase.from("learner_progress").upsert({
      user_id: userId,
      lessons: current.lessons,
      projects: current.projects,
      last_visited: current.lastVisited,
      updated_at: new Date().toISOString(),
    });
  }

  let flushing: Promise<void> | null = null;
  async function uploadSlots(supabase: Client, slots: string[]) {
    const meta = readSyncMeta(userId);
    const rows: { user_id: string; key: string; value: string | null; updated_at: string }[] = [];
    for (const slot of slots) {
      const target = keyForSlot(slot, userId);
      if (!target) continue;
      const value = await readLocal(target.area, target.key);
      const entry = meta[slot] ?? { at: new Date().toISOString(), dirty: true };
      meta[slot] = entry;
      rows.push({ user_id: userId, key: slot, value, updated_at: entry.at });
    }
    writeSyncMeta(userId, meta);
    for (const batch of batchRows(rows)) {
      if (!active()) return;
      const { error } = await supabase.from("learner_state").upsert(batch);
      if (error) return;
      const latest = readSyncMeta(userId);
      // A save that changed again while sending stays dirty and goes out next time.
      for (const row of batch) {
        if (latest[row.key]?.at === row.updated_at) latest[row.key] = { at: row.updated_at, dirty: false };
      }
      writeSyncMeta(userId, latest);
    }
  }

  function flushState(supabase: Client) {
    if (flushing || !active()) return;
    const dirty = Object.entries(readSyncMeta(userId))
      .filter(([, entry]) => entry.dirty)
      .map(([slot]) => slot);
    if (!dirty.length) return;
    flushing = uploadSlots(supabase, dirty)
      .catch(() => undefined)
      .finally(() => {
        flushing = null;
      });
  }

  async function downloadSlots(supabase: Client, slots: string[]) {
    for (let start = 0; start < slots.length; start += DOWNLOAD_CHUNK) {
      const chunk = slots.slice(start, start + DOWNLOAD_CHUNK);
      const { data, error } = await supabase.from("learner_state").select("key, value, updated_at").eq("user_id", userId).in("key", chunk);
      if (error || !active()) return;
      const meta = readSyncMeta(userId);
      for (const row of data ?? []) {
        const target = keyForSlot(row.key, userId);
        if (!target) continue;
        await applyLocal(target.area, target.key, typeof row.value === "string" ? row.value : null);
        meta[row.key] = { at: row.updated_at, dirty: false };
      }
      writeSyncMeta(userId, meta);
    }
  }

  async function run() {
    const supabase = createClient();
    const [progress, state] = await Promise.all([
      supabase.from("learner_progress").select("lessons, projects, last_visited").eq("user_id", userId).maybeSingle(),
      supabase.from("learner_state").select("key, updated_at").eq("user_id", userId),
    ]);
    if (progress.error || !active()) return;
    const data = progress.data;
    // Without the saves table (not reachable right now), lessons still sync; saves wait for next time.
    const stateOk = !state.error;
    const remoteState: Record<string, string> = {};
    for (const row of state.data ?? []) remoteState[row.key] = row.updated_at;

    if (!data && !Object.keys(remoteState).length) await adoptGuestWork(userId);
    if (!active()) return;

    const local = readLessonStore(userId);
    const remote: ProgressData = {
      lessons: isObject(data?.lessons) ? (data.lessons as ProgressData["lessons"]) : {},
      projects: isObject(data?.projects) ? (data.projects as ProgressData["projects"]) : {},
      lastVisited: isObject(data?.last_visited) ? (data.last_visited as unknown as ProgressData["lastVisited"]) : null,
    };
    const merged = mergeProgress(local, remote);
    if (!sameProgress(merged, local)) replaceLessonStore(merged, userId);

    const plan = stateOk ? planSlots(await localSlots(userId), remoteState) : { download: [], upload: [] };
    await downloadSlots(supabase, plan.download);
    if (!active()) return;
    // Simulators may load now: this browser holds the account's latest saves.
    markProgressReady(userId);

    if (!data || !sameProgress(merged, remote)) await saveLessons(supabase).catch(() => undefined);
    if (plan.upload.length) await uploadSlots(supabase, plan.upload).catch(() => undefined);
    if (!active()) return;

    cleanups.push(
      subscribeLessons(() => {
        clearTimeout(lessonTimer);
        lessonTimer = setTimeout(() => void saveLessons(supabase).catch(() => undefined), LESSON_DELAY_MS);
      }),
      subscribeLocalChanges(() => {
        if (!stateOk) return;
        clearTimeout(stateTimer);
        stateTimer = setTimeout(() => flushState(supabase), STATE_DELAY_MS);
      }),
    );
    // Send anything still waiting when the learner leaves the tab.
    const onHide = () => {
      if (!stateOk || document.visibilityState !== "hidden") return;
      clearTimeout(stateTimer);
      flushState(supabase);
    };
    document.addEventListener("visibilitychange", onHide);
    cleanups.push(() => document.removeEventListener("visibilitychange", onHide));
    if (stateOk) flushState(supabase);
  }

  // Offline or a failed request: progress stays in this browser and goes out on the next visit.
  void run()
    .catch(() => undefined)
    .finally(() => markProgressReady(userId));
  return () => {
    stopped = true;
    clearTimeout(lessonTimer);
    clearTimeout(stateTimer);
    for (const cleanup of cleanups) cleanup();
  };
}
