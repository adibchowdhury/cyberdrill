import assert from "node:assert/strict";
import { acceptSaved, createMemoryStore } from "./persistence";
import { applyAction, currentTask, effectsOf, gate, notes } from "./engine";
import { explainSecurityToANewHire as project } from "./project";
import { ASSET_IDS, ASSET_TAG_SLOTS, CONTROLS, INSPECT, OBJECTS, OFFICE_SCENE } from "./scenario";
import { placeItem } from "../../../scenes/place";
import { storageKey } from "../persistence";
import type { OfficeAction, OfficeState } from "./types";

let passed = 0;
function test(name: string, run: () => void) {
  run();
  passed += 1;
  console.log(`ok - office: ${name}`);
}

const run = (actions: OfficeAction[], from: OfficeState = project.initial()) => actions.reduce((state, action) => applyAction(project, state, action), from);
const done = (state: OfficeState) => project.tasks.map((task) => task.check(state));

const read = (ids: string[]): OfficeAction[] => ids.map((id) => ({ type: "inspect", id }));
const assets = read(["payroll-cabinet", "finance-pc", "server-rack"]);
const tags: OfficeAction[] = [
  { type: "place", item: "tag-confidentiality", slot: "tag-cabinet" },
  { type: "place", item: "tag-integrity", slot: "tag-pc" },
  { type: "place", item: "tag-availability", slot: "tag-rack" },
];
const findings: OfficeAction[] = [
  ...read(["sticky-note", "visitor"]),
  { type: "log", id: "sticky-note", kind: "vulnerability" },
  { type: "log", id: "payroll-cabinet", kind: "vulnerability" },
  { type: "log", id: "server-rack", kind: "vulnerability" },
  { type: "log", id: "visitor", kind: "threat" },
];
const controls: OfficeAction[] = [
  { type: "place", item: "cabinet-lock", slot: "c-cabinet" },
  { type: "place", item: "mfa-token", slot: "c-pc" },
  { type: "place", item: "integrity-check", slot: "c-pc" },
  { type: "place", item: "backup-drive", slot: "c-rack" },
  { type: "place", item: "training", slot: "c-board" },
];
const all: OfficeAction[] = [...assets, ...tags, ...findings, ...controls];

test("a fresh project has nothing done", () => assert.deepEqual(done(project.initial()), [false, false, false, false]));

test("a learner completing every task, one after the other", () => {
  let state = project.initial();
  assert.equal(currentTask(project, state), 0);
  state = run([...assets, ...tags], state);
  assert.deepEqual(done(state), [true, false, false, false]);
  assert.equal(currentTask(project, state), 1);
  state = run(findings, state);
  assert.equal(currentTask(project, state), 2);
  state = run(controls, state);
  assert.deepEqual(done(state), [true, true, true, true]);
  assert.equal(currentTask(project, state), -1);
});

test("tasks unlock one at a time: later work is refused with a reason", () => {
  const fresh = project.initial();
  assert.ok(gate(project, fresh, { type: "inspect", id: "sticky-note" }));
  assert.ok(gate(project, fresh, { type: "place", item: "camera", slot: "c-lobby" }));
  assert.ok(gate(project, fresh, { type: "log", id: "visitor", kind: "threat" }));
  assert.equal(gate(project, fresh, { type: "inspect", id: "payroll-cabinet" }), null);
  assert.equal(gate(project, fresh, { type: "place", item: "tag-integrity", slot: "tag-pc" }), null);
  assert.deepEqual(run([{ type: "inspect", id: "visitor" }, { type: "place", item: "camera", slot: "c-lobby" }]), fresh);
  const afterTags = run([...assets, ...tags]);
  assert.equal(gate(project, afterTags, { type: "inspect", id: "visitor" }), null);
  assert.ok(gate(project, afterTags, { type: "place", item: "camera", slot: "c-lobby" }));
  assert.ok(gate(project, afterTags, { type: "place", item: "tag-integrity", slot: "tag-pc" }));
  const afterFindings = run(findings, afterTags);
  assert.equal(gate(project, afterFindings, { type: "place", item: "camera", slot: "c-lobby" }), null);
  assert.ok(gate(project, afterFindings, { type: "log", id: "plant", kind: "vulnerability" }));
});

test("tags need the assets to be read first, and the right tags", () => {
  assert.equal(done(run(tags))[0], false);
  const wrong = run([...assets, { type: "place", item: "tag-availability", slot: "tag-cabinet" }, { type: "place", item: "tag-integrity", slot: "tag-pc" }, { type: "place", item: "tag-confidentiality", slot: "tag-rack" }]);
  assert.equal(done(wrong)[0], false);
  assert.ok(notes(wrong).some((note) => note.id === "tag-payroll-cabinet"));
  assert.ok(!notes(wrong).some((note) => note.text.includes("confidentiality") && note.text.toLowerCase().includes("answer")));
});

test("a finding can only be logged on something the learner has read", () => {
  assert.deepEqual(run([...assets, ...tags, { type: "log", id: "sticky-note", kind: "vulnerability" }]).logged, {});
});

test("logging furniture or an asset as a weakness does not pass and explains why", () => {
  const state = run([...assets, ...tags, ...read(["plant"]), { type: "log", id: "plant", kind: "vulnerability" }, { type: "log", id: "finance-pc", kind: "vulnerability" }, ...findings]);
  assert.equal(done(state)[1], false);
  const ids = notes(state).map((note) => note.id);
  assert.ok(ids.includes("log-plant") && ids.includes("log-finance-pc"));
  assert.equal(done(run([{ type: "unlog", id: "plant" }, { type: "unlog", id: "finance-pc" }], state))[1], true);
});

test("the visitor is a threat, not a weakness", () => {
  const state = run([...assets, ...tags, ...read(["sticky-note", "visitor"]), { type: "log", id: "sticky-note", kind: "vulnerability" }, { type: "log", id: "payroll-cabinet", kind: "vulnerability" }, { type: "log", id: "server-rack", kind: "vulnerability" }, { type: "log", id: "visitor", kind: "vulnerability" }]);
  assert.equal(done(state)[1], false);
});

test("a control in the wrong place does not count and gets a note", () => {
  const state = run([...assets, ...tags, ...findings, { type: "place", item: "cabinet-lock", slot: "c-router" }]);
  assert.equal(done(state)[2], false);
  assert.ok(notes(state).some((note) => note.id === "ctl-cabinet-lock"));
});

test("only stopping controls, or one layer, does not pass the layers task", () => {
  const preventiveOnly = run([...assets, ...tags, ...findings, { type: "place", item: "cabinet-lock", slot: "c-cabinet" }, { type: "place", item: "mfa-token", slot: "c-pc" }, { type: "place", item: "ups", slot: "c-rack" }, { type: "place", item: "training", slot: "c-board" }, { type: "place", item: "firewall", slot: "c-router" }]);
  assert.equal(done(preventiveOnly)[2], true);
  assert.equal(done(preventiveOnly)[3], false);
  assert.ok(notes(preventiveOnly).some((note) => note.id === "no-detective"));
  const oneLayer = run([...assets, ...tags, ...findings, { type: "place", item: "mfa-token", slot: "c-pc" }, { type: "place", item: "integrity-check", slot: "c-pc" }, { type: "place", item: "backup-drive", slot: "c-rack" }, { type: "place", item: "ups", slot: "c-rack" }, { type: "place", item: "firewall", slot: "c-router" }]);
  assert.equal(done(oneLayer)[3], false);
  assert.ok(notes(oneLayer).some((note) => note.id === "one-layer"));
});

test("placing respects slot kind and capacity, and moving an item frees its old slot", () => {
  const slot = (id: string) => OFFICE_SCENE.slots.find((entry) => entry.id === id);
  assert.equal(placeItem({}, { id: "camera", kind: "control" }, slot("tag-pc")).error, "wrong-kind");
  assert.equal(placeItem({ "tag-integrity": "tag-pc" }, { id: "tag-availability", kind: "tag" }, slot("tag-pc")).error, "full");
  assert.equal(placeItem({}, { id: "x", kind: "tag" }, undefined).error, "unknown-slot");
  const moved = run([...assets, ...tags, ...findings, { type: "place", item: "camera", slot: "c-lobby" }, { type: "place", item: "camera", slot: "c-door" }]);
  assert.equal(moved.placements.camera, "c-door");
  assert.equal(run([...assets, ...tags, ...findings, { type: "place", item: "camera", slot: "c-lobby" }, { type: "unplace", item: "camera" }]).placements.camera, undefined);
  assert.equal(run([...assets, ...tags, ...findings, { type: "place", item: "camera", slot: "tag-pc" }]).placements.camera, undefined);
});

test("placed controls show their effect in the scene log", () => {
  const state = run([...assets, ...tags, ...findings, { type: "place", item: "camera", slot: "c-lobby" }]);
  assert.equal(effectsOf(state).length, 1);
});

test("state survives a reload and stays serializable", () => {
  const state = run(all);
  const store = createMemoryStore();
  store.save(project.slug, state);
  const loaded = store.load(project.slug);
  assert.deepEqual(loaded, JSON.parse(JSON.stringify(state)));
  assert.deepEqual(done(loaded!), [true, true, true, true]);
  store.clear(project.slug);
  assert.equal(store.load(project.slug), null);
});

test("saved state of another version, project or shape is rejected", () => {
  const good = JSON.parse(JSON.stringify(project.initial()));
  assert.ok(acceptSaved(good, project.slug));
  assert.equal(acceptSaved({ ...good, version: 1 }, project.slug), null);
  assert.equal(acceptSaved({ ...good, project: "other" }, project.slug), null);
  assert.equal(acceptSaved({ ...good, placements: [] }, project.slug), null);
  assert.equal(acceptSaved(null, project.slug), null);
  assert.notEqual(storageKey("user-1", project.slug), storageKey("user-2", project.slug));
});

test("reset returns the project to its start", () => assert.deepEqual(run([...all, { type: "reset" }]), project.initial()));

test("every safeguard works in a real slot, and every slot and object is inside the office", () => {
  for (const control of CONTROLS) for (const slotId of control.slots) assert.ok(OFFICE_SCENE.slots.some((slot) => slot.id === slotId && slot.accepts.includes("control")), `${control.id} -> ${slotId}`);
  for (const slot of OFFICE_SCENE.slots) assert.ok(slot.x >= 0 && slot.x <= 14 && slot.z >= 0 && slot.z <= 10 && slot.y >= 0 && slot.y <= 3, slot.id);
  for (const id of ASSET_IDS) assert.ok(OFFICE_SCENE.slots.some((slot) => slot.id === ASSET_TAG_SLOTS[id]));
  for (const object of OBJECTS) assert.ok(INSPECT[object.id], object.id);
  for (const { id, at: [x, y, z] } of OBJECTS) assert.ok(x >= 0 && x <= 14 && z >= 0 && z <= 10 && y >= 0 && y <= 3, id);
});

test("a half-finished project comes back on the same task after a reload", () => {
  const store = createMemoryStore();
  const state = run([...assets, ...tags, ...read(["sticky-note"])]);
  store.save(project.slug, state);
  const loaded = store.load(project.slug)!;
  assert.equal(currentTask(project, loaded), 1);
  assert.ok(gate(project, loaded, { type: "place", item: "camera", slot: "c-lobby" }));
});

console.log(`office: ${passed} tests passed`);
