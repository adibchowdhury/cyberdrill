import assert from "node:assert/strict";
import { applyAction } from "./engine";
import { createMemoryStore } from "./persistence";
import { findSocProject } from "../projects";
import type { SocAction, SocProject, SocState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL threat hunt project: ${name}`);
    throw error;
  }
}

const project = findSocProject("cybersecurity", "monitoring-and-detection", "threat-hunting-basics", "run-a-small-threat-hunt") as SocProject;
assert.ok(project, "module 43 project is registered");

const run = (actions: SocAction[], from: SocState = project.initial()) => actions.reduce((state, action) => applyAction(project, state, action), from);
const done = (state: SocState) => project.tasks.map((task) => task.check(state, project.scenario));
const search = (query: string): SocAction => ({ type: "search.run", query });
const set = (field: "ip" | "account" | "control" | "zero", value: string): SocAction => ({ type: "finding.set", field, value });
const pick = (id: string, value: string): SocAction => ({ type: "choice.set", id, value });

const actions: SocAction[] = [
  search("source=windows_security event_id=4698 | stats count by task | sort -count"),
  search("source=windows_security event_id=4698 task=OneDriveSyncHelper"),
  set("account", "jlee"),
  set("zero", "APP-07"),
  search("source=windows_security event_id=4688 host=APP-07 | table time,parent,process,user"),
  set("ip", "net.exe"),
  search("source=windows_security event_id=4698 task=Cleanup_Temp_Files"),
  pick("v-backup", "expected"),
  pick("v-onedrive", "suspicious"),
  pick("v-cleanup", "explained"),
  pick("gap", "nothing"),
  set("control", "escalate"),
];

test("the stack shows common tasks and two rare ones", () => {
  const state = run(actions);
  assert.equal(state.searches[0].matched, 24, "8 + 8 + 6 + 1 + 1 tasks created");
  assert.equal(state.searches[1].matched, 1, "one OneDriveSyncHelper task");
  assert.equal(state.searches[2].matched, 3, "three process starts on APP-07: PowerShell, whoami, net");
});

test("a learner completing the project passes every task and can submit", () => {
  const state = run(actions);
  assert.deepEqual(done(state), [true, true, true, true, true, true]);
  assert.equal(run([{ type: "ticket.submit", at: "2026-12-22T00:00:00Z" }], state).completedAt, "2026-12-22T00:00:00Z");
  assert.equal(run([{ type: "ticket.submit", at: "x" }], run(actions.slice(0, -1))).completedAt, null);
});

test("a fresh ticket has nothing done and opens on the SIEM", () => {
  assert.deepEqual(done(project.initial()), [false, false, false, false, false, false]);
  assert.equal(project.initial().tab, "siem");
});

test("mistake: naming the suspect without searching does not count", () => {
  assert.equal(done(run([set("account", "jlee"), set("zero", "APP-07")]))[1], false);
});

test("mistake: the admin who owns the other task, or the wrong host, is wrong", () => {
  const find = search("source=windows_security event_id=4698 task=OneDriveSyncHelper");
  assert.equal(done(run([find, set("account", "jordan.admin"), set("zero", "APP-07")]))[1], false);
  assert.equal(done(run([find, set("account", "jlee"), set("zero", "HR-APP-01")]))[1], false);
});

test("mistake: stacking on process creation is not the task stack", () => {
  assert.equal(done(run([search("source=windows_security event_id=4688 | stats count by host")]))[0], false);
});

test("mistake: a rare task is not a verdict, and deleting is not a verdict", () => {
  const find = search("source=windows_security event_id=4698 task=Cleanup_Temp_Files");
  assert.equal(done(run([find, pick("v-backup", "expected"), pick("v-onedrive", "delete"), pick("v-cleanup", "explained")]))[3], false);
  assert.equal(done(run([find, pick("v-backup", "suspicious"), pick("v-onedrive", "suspicious"), pick("v-cleanup", "suspicious")]))[3], false);
  assert.equal(done(run([pick("v-backup", "expected"), pick("v-onedrive", "suspicious"), pick("v-cleanup", "explained")]))[3], false, "the second rare task was never checked");
});

test("mistake: an empty result is not proof of a clean server", () => {
  for (const choice of ["clean", "safe", ""]) assert.equal(done(run([pick("gap", choice)]))[4], false);
});

test("mistake: the wrong next step", () => {
  for (const choice of ["delete", "nothing", "report", ""]) assert.equal(done(run([set("control", choice)]))[5], false);
});

test("state survives a reload", () => {
  const state = run(actions);
  const store = createMemoryStore();
  store.save(project.slug, state);
  assert.deepEqual(store.load(project.slug), JSON.parse(JSON.stringify(state)));
  assert.deepEqual(done(store.load(project.slug)!), [true, true, true, true, true, true]);
});

test("start over returns to the beginning", () => {
  assert.deepEqual(run([...actions, { type: "reset" }]), project.initial());
});

console.log(`threat hunt project: ${passed} tests passed`);
