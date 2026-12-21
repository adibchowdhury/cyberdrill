import assert from "node:assert/strict";
import {
  currentOwner,
  currentUserId,
  markProgressReady,
  readSyncMeta,
  removeLocal,
  resetAccountStateForTests,
  setCurrentUser,
  subscribeLocalChanges,
  subscribeUser,
  whenProgressReady,
  writeLocal,
} from "./account";
import { completeLesson, readLessonStore, subscribeLessons } from "./lessons";
import { adoptedKey, batchRows, keyForSlot, parseMeta, planSlots, slotFor } from "./state-plan";
import { isLegacyWindowsKey } from "../sim/persistence";

class MemoryStorage {
  private items = new Map<string, string>();
  get length() {
    return this.items.size;
  }
  key(index: number) {
    return [...this.items.keys()][index] ?? null;
  }
  getItem(key: string) {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.items.set(key, String(value));
  }
  removeItem(key: string) {
    this.items.delete(key);
  }
  clear() {
    this.items.clear();
  }
}

const storage = new MemoryStorage();
(globalThis as { localStorage?: unknown }).localStorage = storage;

const tests: { name: string; run: () => void | Promise<void> }[] = [];
function test(name: string, run: () => void | Promise<void>) {
  tests.push({ name, run });
}

function fresh() {
  storage.clear();
  resetAccountStateForTests();
}

const USER = "6f1c2a9e-1111-4222-8333-944455556666";
const OTHER = "0a0b0c0d-1111-4222-8333-944455556666";
const HINT = "cyberdrill:session-user:v1";

// User id store

test("signed-out visitors are guests", () => {
  fresh();
  assert.equal(currentUserId(), null);
  assert.equal(currentOwner(), "guest");
});

test("the remembered session user is used before the session is read", () => {
  fresh();
  storage.setItem(HINT, USER);
  assert.equal(currentUserId(), USER);
  assert.equal(currentOwner(), USER);
  markProgressReady(USER);
});

test("a malformed remembered id is ignored", () => {
  fresh();
  storage.setItem(HINT, "sb-x:../evil");
  assert.equal(currentUserId(), null);
});

test("setCurrentUser remembers the user, notifies once, and forgets on sign-out", () => {
  fresh();
  let calls = 0;
  subscribeUser(() => calls++);
  setCurrentUser(USER);
  setCurrentUser(USER);
  assert.equal(calls, 1);
  assert.equal(storage.getItem(HINT), USER);
  setCurrentUser(null);
  assert.equal(calls, 2);
  assert.equal(currentOwner(), "guest");
  assert.equal(storage.getItem(HINT), null);
});

test("setCurrentUser refuses ids that could break storage keys", () => {
  fresh();
  setCurrentUser("guest");
  assert.equal(currentUserId(), null);
  setCurrentUser("a:b");
  assert.equal(currentUserId(), null);
});

test("simulators wait for account sync, and only for the current user", async () => {
  fresh();
  await whenProgressReady();
  setCurrentUser(USER);
  let done = false;
  const waiting = whenProgressReady().then(() => {
    done = true;
  });
  await Promise.resolve();
  assert.equal(done, false);
  markProgressReady(OTHER);
  await Promise.resolve();
  assert.equal(done, false);
  markProgressReady(USER);
  await waiting;
  assert.equal(done, true);
});

test("signing out releases anything waiting for sync", async () => {
  fresh();
  setCurrentUser(USER);
  const waiting = whenProgressReady();
  setCurrentUser(null);
  await waiting;
});

// Local change tracking

test("writeLocal marks a signed-in learner's save for upload", () => {
  fresh();
  setCurrentUser(USER);
  markProgressReady(USER);
  const seen: string[] = [];
  subscribeLocalChanges((_area, key) => seen.push(key));
  const key = `cyberdrill:sims:linux-administration:${USER}:fix-perms:v3`;
  assert.equal(writeLocal(key, "{}"), true);
  const meta = readSyncMeta(USER);
  assert.equal(meta["ls:cyberdrill:sims:linux-administration:~:fix-perms:v3"]?.dirty, true);
  assert.deepEqual(seen, [key]);
  writeLocal(key, "{}");
  assert.equal(seen.length, 1, "writing the same value again is not a change");
  removeLocal(key);
  assert.equal(storage.getItem(key), null);
  assert.equal(seen.length, 2, "a reset is a change");
});

test("writeLocal for a guest or another user's key records nothing", () => {
  fresh();
  writeLocal("cyberdrill:sims:linux-administration:guest:p:v3", "{}");
  assert.equal(storage.getItem("cyberdrill:sync:guest:v1"), null);
  setCurrentUser(USER);
  markProgressReady(USER);
  writeLocal(`cyberdrill:sims:linux-administration:${OTHER}:p:v3`, "{}");
  assert.deepEqual(readSyncMeta(USER), {});
});

// Lesson store follows the signed-in user

test("lessons are saved per account and sign-out stops showing them", () => {
  fresh();
  setCurrentUser(USER);
  markProgressReady(USER);
  let notified = 0;
  subscribeLessons(() => notified++);
  completeLesson("windows-administration:1:1");
  assert.ok(storage.getItem(`cyberdrill:lessons:${USER}:v1`));
  assert.ok(readLessonStore().lessons["windows-administration:1:1"]?.completedAt);
  setCurrentUser(null);
  assert.equal(readLessonStore().lessons["windows-administration:1:1"], undefined);
  assert.ok(notified >= 2, "pages re-read progress when the user changes");
  setCurrentUser(OTHER);
  markProgressReady(OTHER);
  assert.equal(readLessonStore().lessons["windows-administration:1:1"], undefined, "another account never sees it");
});

// Slots

const keys: [area: "ls" | "idb", key: (owner: string) => string, slot: string][] = [
  ["idb", (o) => `cyberdrill:sim:${o}:windows-server-2025:v7`, "idb:cyberdrill:sim:~:windows-server-2025:v7"],
  ["ls", (o) => `cyberdrill:sim:${o}:cloud-administration:make-a-vm:v2`, "ls:cyberdrill:sim:~:cloud-administration:make-a-vm:v2"],
  ["ls", (o) => `cyberdrill:sims:cybersecurity:${o}:phish:v1`, "ls:cyberdrill:sims:cybersecurity:~:phish:v1"],
  ["ls", (o) => `cyberdrill:sims:linux-administration:${o}:users:v3`, "ls:cyberdrill:sims:linux-administration:~:users:v3"],
  ["ls", (o) => `cyberdrill:sims:network-engineering:${o}:vlans:v4`, "ls:cyberdrill:sims:network-engineering:~:vlans:v4"],
  ["ls", (o) => `cyberdrill:sims:scenario:network-engineering:${o}:wifi:v1`, "ls:cyberdrill:sims:scenario:network-engineering:~:wifi:v1"],
];

test("every save format maps to one account slot and back", () => {
  for (const [area, key, slot] of keys) {
    assert.equal(slotFor(area, key(USER), USER), slot);
    assert.deepEqual(keyForSlot(slot, OTHER), { area, key: key(OTHER) });
    assert.equal(adoptedKey(area, key("guest"), USER), key(USER));
  }
});

test("the Interview Academy role is synced under its own key", () => {
  assert.equal(slotFor("ls", "cyberdrill:academy-role:v1", USER), "ls:cyberdrill:academy-role:v1");
  assert.deepEqual(keyForSlot("ls:cyberdrill:academy-role:v1", USER), { area: "ls", key: "cyberdrill:academy-role:v1" });
  assert.equal(adoptedKey("ls", "cyberdrill:academy-role:v1", USER), null);
});

test("keys of other owners, lessons and unrelated keys are never synced", () => {
  assert.equal(slotFor("ls", `cyberdrill:sims:linux-administration:${OTHER}:users:v3`, USER), null);
  assert.equal(slotFor("ls", `cyberdrill:lessons:${USER}:v1`, USER), null);
  assert.equal(slotFor("ls", `cyberdrill:sync:${USER}:v1`, USER), null);
  assert.equal(slotFor("ls", "cyberdrill:workplace-hint:v1", USER), null);
  assert.equal(slotFor("ls", `sb-x-auth-token`, USER), null);
  assert.equal(keyForSlot("xx:cyberdrill:sim:~:a:v1", USER), null);
  assert.equal(keyForSlot("ls:cyberdrill:lessons:~:v1", USER), null);
  assert.equal(adoptedKey("ls", `cyberdrill:sims:linux-administration:${OTHER}:users:v3`, USER), null, "one account's saves never move to another");
});

// Merge plan

const T1 = "2026-12-01T10:00:00.000Z";
const T2 = "2026-12-02T10:00:00.000Z";

test("first sync on a device takes the account's copy", () => {
  assert.deepEqual(planSlots({ a: { present: true } }, { a: T1 }), { download: ["a"], upload: [] });
  assert.deepEqual(planSlots({}, { a: T1 }), { download: ["a"], upload: [] });
});

test("saves the account does not have yet are sent", () => {
  assert.deepEqual(planSlots({ a: { present: true } }, {}), { download: [], upload: ["a"] });
  assert.deepEqual(planSlots({ a: { present: false, meta: { at: T1, dirty: true } } }, {}), { download: [], upload: ["a"] }, "a reset is sent");
  assert.deepEqual(planSlots({ a: { present: false, meta: { at: T1, dirty: false } } }, {}), { download: [], upload: [] });
});

test("the most recently changed copy wins", () => {
  assert.deepEqual(planSlots({ a: { present: true, meta: { at: T2, dirty: true } } }, { a: T1 }), { download: [], upload: ["a"] });
  assert.deepEqual(planSlots({ a: { present: true, meta: { at: T1, dirty: true } } }, { a: T2 }), { download: ["a"], upload: [] });
  assert.deepEqual(planSlots({ a: { present: true, meta: { at: T1, dirty: false } } }, { a: T2 }), { download: ["a"], upload: [] });
  assert.deepEqual(planSlots({ a: { present: true, meta: { at: T2, dirty: false } } }, { a: T2 }), { download: [], upload: [] });
  assert.deepEqual(planSlots({ a: { present: true, meta: { at: T2, dirty: false } } }, { a: "2026-12-02T10:00:00+00:00" }), { download: [], upload: [] }, "server time format");
});

test("a save missing from this browser is restored from the account", () => {
  assert.deepEqual(planSlots({ a: { present: false, meta: { at: T2, dirty: false } } }, { a: T2 }), { download: ["a"], upload: [] });
});

test("large saves are sent in small batches", () => {
  const rows = [{ value: "x".repeat(600) }, { value: "x".repeat(600) }, { value: null }, { value: "x" }];
  assert.deepEqual(
    batchRows(rows, 1000).map((batch) => batch.length),
    [1, 3],
  );
  assert.equal(batchRows([], 1000).length, 0);
  assert.equal(batchRows(Array.from({ length: 45 }, () => ({ value: "x" }))).length, 3);
});

test("sync bookkeeping ignores malformed entries", () => {
  assert.deepEqual(parseMeta("nope"), {});
  assert.deepEqual(parseMeta('{"a":{"at":"x","dirty":true},"b":{"at":1},"c":null}'), { a: { at: "x", dirty: true } });
});

test("only old Windows Server saves are cleared from localStorage, not cloud saves", () => {
  assert.equal(isLegacyWindowsKey("cyberdrill:sim:guest:windows-server-2025:v3"), true);
  assert.equal(isLegacyWindowsKey("cyberdrill:sim:guest:cloud-administration:make-a-vm:v2"), false);
  assert.equal(isLegacyWindowsKey("cyberdrill:sims:linux-administration:guest:p:v3"), false);
});

async function main() {
  let failed = 0;
  for (const { name, run } of tests) {
    try {
      await run();
    } catch (error) {
      failed++;
      console.error("failed:", name);
      console.error(error);
    }
  }
  resetAccountStateForTests();
  console.log(`${tests.length - failed}/${tests.length} progress sync tests passed`);
  if (failed) process.exit(1);
}

void main();
