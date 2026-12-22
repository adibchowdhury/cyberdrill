import assert from "node:assert/strict";
import { acceptSaved, createMemoryStore } from "./persistence";
import { applyAction, effectsOf, notes } from "./engine";
import { explainSecurityToANewHire as project } from "./project";
import { buildReport } from "./report";
import { OFFICE_SCENE } from "./scenario";
import { placeItem } from "../../../scenes/iso";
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

test("a fresh project has nothing done", () => assert.deepEqual(done(project.initial()), [false, false, false, false, false]));

test("a learner completing every task, then downloading the report", () => {
  const state = run(all);
  assert.deepEqual(done(state), [true, true, true, true, false]);
  const finished = run([{ type: "report.download", at: "2026-12-22T06:00:00Z" }], state);
  assert.deepEqual(done(finished), [true, true, true, true, true]);
  assert.ok(finished.completedAt);
});

test("the report cannot be downloaded before the work is done", () => {
  const state = run([...assets, ...tags, { type: "report.download", at: "x" }]);
  assert.equal(state.reportDownloaded, false);
});

test("tags need the assets to be read first, and the right tags", () => {
  assert.equal(done(run(tags))[0], false);
  const wrong = run([...assets, { type: "place", item: "tag-availability", slot: "tag-cabinet" }, { type: "place", item: "tag-integrity", slot: "tag-pc" }, { type: "place", item: "tag-confidentiality", slot: "tag-rack" }]);
  assert.equal(done(wrong)[0], false);
  assert.ok(notes(wrong).some((note) => note.id === "tag-payroll-cabinet"));
  assert.ok(!notes(wrong).some((note) => note.text.includes("confidentiality") && note.text.toLowerCase().includes("answer")));
});

test("a finding can only be logged on something the learner has read", () => {
  assert.deepEqual(run([{ type: "log", id: "sticky-note", kind: "vulnerability" }]).logged, {});
});

test("logging furniture or an asset as a weakness does not pass and explains why", () => {
  const state = run([...assets, ...findings, ...read(["plant", "finance-pc"]), { type: "log", id: "plant", kind: "vulnerability" }, { type: "log", id: "finance-pc", kind: "vulnerability" }]);
  assert.equal(done(state)[1], false);
  const ids = notes(state).map((note) => note.id);
  assert.ok(ids.includes("log-plant") && ids.includes("log-finance-pc"));
  assert.equal(done(run([{ type: "unlog", id: "plant" }, { type: "unlog", id: "finance-pc" }], state))[1], true);
});

test("the visitor is a threat, not a weakness", () => {
  const state = run([...assets, ...findings, { type: "log", id: "visitor", kind: "vulnerability" }]);
  assert.equal(done(state)[1], false);
});

test("a control in the wrong place does not count and gets a note", () => {
  const state = run([...assets, ...tags, { type: "place", item: "cabinet-lock", slot: "c-router" }]);
  assert.equal(done(state)[2], false);
  assert.ok(notes(state).some((note) => note.id === "ctl-cabinet-lock"));
});

test("only stopping controls, or one layer, does not pass the layers task", () => {
  const preventiveOnly = run([{ type: "place", item: "cabinet-lock", slot: "c-cabinet" }, { type: "place", item: "mfa-token", slot: "c-pc" }, { type: "place", item: "ups", slot: "c-rack" }, { type: "place", item: "training", slot: "c-board" }, { type: "place", item: "firewall", slot: "c-router" }]);
  assert.equal(done(preventiveOnly)[2], true);
  assert.equal(done(preventiveOnly)[3], false);
  assert.ok(notes(preventiveOnly).some((note) => note.id === "no-detective"));
  const oneLayer = run([{ type: "place", item: "mfa-token", slot: "c-pc" }, { type: "place", item: "integrity-check", slot: "c-pc" }, { type: "place", item: "backup-drive", slot: "c-rack" }, { type: "place", item: "ups", slot: "c-rack" }, { type: "place", item: "firewall", slot: "c-router" }]);
  assert.equal(done(oneLayer)[3], false);
  assert.ok(notes(oneLayer).some((note) => note.id === "one-layer"));
});

test("placing respects slot kind and capacity, and moving an item frees its old slot", () => {
  const slot = (id: string) => OFFICE_SCENE.slots.find((entry) => entry.id === id);
  assert.equal(placeItem({}, { id: "camera", kind: "control" }, slot("tag-pc")).error, "wrong-kind");
  assert.equal(placeItem({ "tag-integrity": "tag-pc" }, { id: "tag-availability", kind: "tag" }, slot("tag-pc")).error, "full");
  assert.equal(placeItem({}, { id: "x", kind: "tag" }, undefined).error, "unknown-slot");
  const moved = run([{ type: "place", item: "camera", slot: "c-lobby" }, { type: "place", item: "camera", slot: "c-door" }]);
  assert.equal(moved.placements.camera, "c-door");
  assert.deepEqual(run([{ type: "place", item: "camera", slot: "c-lobby" }, { type: "unplace", item: "camera" }]).placements, {});
  assert.equal(Object.keys(run([{ type: "place", item: "camera", slot: "tag-pc" }]).placements).length, 0);
});

test("placed controls show their effect in the scene log", () => {
  const state = run([{ type: "place", item: "camera", slot: "c-lobby" }]);
  assert.equal(effectsOf(state).length, 1);
});

test("the report is built from the state, not typed in", () => {
  const state = run([...all, { type: "report.download", at: "2026-12-22T06:00:00Z" }]);
  const html = buildReport(project, state, { beforeSvg: "<svg id=\"b\"></svg>", afterSvg: "<svg id=\"a\"></svg>" }, state.completedAt!);
  assert.ok(html.includes("Payroll cabinet") && html.includes("confidentiality") && html.includes("Cabinet lock") && html.includes("Yellow note"));
  assert.ok(html.includes("Before: no controls") && html.includes("id=\"a\""));
  const empty = buildReport(project, project.initial(), { beforeSvg: "", afterSvg: "" }, "2026-12-22T00:00:00Z");
  assert.ok(empty.includes("Nothing logged") && empty.includes("not tagged"));
});

test("state survives a reload and stays serializable", () => {
  const state = run([...all, { type: "report.download", at: "2026-12-22T06:00:00Z" }]);
  const store = createMemoryStore();
  store.save(project.slug, state);
  const loaded = store.load(project.slug);
  assert.deepEqual(loaded, JSON.parse(JSON.stringify(state)));
  assert.deepEqual(done(loaded!), [true, true, true, true, true]);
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

console.log(`office: ${passed} tests passed`);
