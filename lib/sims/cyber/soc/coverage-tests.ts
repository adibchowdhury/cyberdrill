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
    console.error(`FAIL coverage project: ${name}`);
    throw error;
  }
}

const project = findSocProject("cybersecurity", "monitoring-and-detection", "mitre-attandck-for-defenders", "measure-our-detection-coverage") as SocProject;
assert.ok(project, "module 40 project is registered");

const run = (actions: SocAction[], from: SocState = project.initial()) => actions.reduce((state, action) => applyAction(project, state, action), from);
const done = (state: SocState) => project.tasks.map((task) => task.check(state, project.scenario));
const search = (query: string): SocAction => ({ type: "search.run", query });
const pick = (id: string, value: string): SocAction => ({ type: "choice.set", id, value });

const actions: SocAction[] = [
  search("source=windows_security event_id=4625 | stats count by user"),
  search("source=windows_security event_id=4698"),
  search("source=windows_security event_id=10"),
  search("source=windows_security event_id=4688 process=*powershell.exe | table time,host,parent,user"),
  { type: "finding.set", field: "account", value: "wmiprvse.exe" },
  pick("r-spray", "untested"),
  pick("r-lsass", "none"),
  pick("r-task", "none"),
  pick("r-ps", "partial"),
  pick("first", "spray"),
  pick("second", "task"),
  pick("third", "ps"),
  { type: "finding.set", field: "control", value: "evidence" },
];

test("the replay holds what each task needs", () => {
  const state = run(actions);
  const last = state.searches.map((s) => [s.query, s.matched]);
  assert.ok((last[0][1] as number) > 0, "logons are collected");
  assert.equal(last[1][1], 0, "no scheduled task audit events");
  assert.equal(last[2][1], 0, "no process access events");
  assert.equal(last[3][1], 3, "three PowerShell starts");
});

test("a learner completing the project passes every task and can submit", () => {
  const state = run(actions);
  assert.deepEqual(done(state), [true, true, true, true, true]);
  assert.equal(run([{ type: "ticket.submit", at: "2026-12-22T00:00:00Z" }], state).completedAt, "2026-12-22T00:00:00Z");
  assert.equal(run([{ type: "ticket.submit", at: "x" }], run(actions.slice(0, -1))).completedAt, null);
});

test("a fresh ticket has nothing done and opens on the SIEM", () => {
  assert.deepEqual(done(project.initial()), [false, false, false, false, false]);
  assert.equal(project.initial().tab, "siem");
});

test("mistake: answering without searching does not count", () => {
  assert.equal(done(run([{ type: "finding.set", field: "account", value: "wmiprvse.exe" }]))[1], false);
  assert.equal(done(run([search("source=windows_security event_id=4625")]))[0], false, "one search is not the whole data check");
});

test("mistake: the Office parent and the admin's window are not the missed start", () => {
  const base = [search("source=windows_security event_id=4688 process=*powershell.exe")];
  for (const parent of ["WINWORD.EXE", "explorer.exe"]) assert.equal(done(run([...base, { type: "finding.set", field: "account", value: parent }]))[1], false);
});

test("mistake: crediting the vendor's green dashboard", () => {
  assert.equal(done(run([pick("r-spray", "good"), pick("r-lsass", "none"), pick("r-task", "none"), pick("r-ps", "partial")]))[2], false, "never tested is not good");
  assert.equal(done(run([pick("r-spray", "untested"), pick("r-lsass", "untested"), pick("r-task", "none"), pick("r-ps", "partial")]))[2], false, "a rule with no data cannot fire");
  assert.equal(done(run([pick("r-spray", "untested"), pick("r-lsass", "none"), pick("r-task", "none"), pick("r-ps", "good")]))[2], false, "partial, not good, without workstation logging");
});

test("mistake: the wrong gaps first", () => {
  const ranks = (a: string, b: string, c: string) => run([pick("first", a), pick("second", b), pick("third", c)]);
  assert.equal(done(ranks("spray", "task", "lsass"))[3], false, "LSASS needs a tested Sysmon change on every host");
  assert.equal(done(ranks("spray", "task", "firmware"))[3], false);
  assert.equal(done(ranks("spray", "spray", "task"))[3], false, "the same gap twice");
  assert.equal(done(ranks("ps", "spray", "task"))[3], true, "the order of the three does not matter");
});

test("mistake: the wrong way to present the map", () => {
  for (const choice of ["green", "public", "once", ""]) assert.equal(done(run([{ type: "finding.set", field: "control", value: choice }]))[4], false);
});

test("a choice that is not on the form is ignored", () => {
  assert.deepEqual(run([pick("nope", "none"), pick("r-ps", "bogus")]).choices, undefined);
});

test("state survives a reload", () => {
  const state = run(actions);
  const store = createMemoryStore();
  store.save(project.slug, state);
  assert.deepEqual(store.load(project.slug), JSON.parse(JSON.stringify(state)));
  assert.deepEqual(done(store.load(project.slug)!), [true, true, true, true, true]);
});

test("start over returns to the beginning", () => {
  assert.deepEqual(run([...actions, { type: "reset" }]), project.initial());
});

console.log(`coverage project: ${passed} tests passed`);
