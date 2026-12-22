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
    console.error(`FAIL sigma project: ${name}`);
    throw error;
  }
}

const project = findSocProject("cybersecurity", "monitoring-and-detection", "detection-engineering-as-code", "convert-a-sigma-rule-and-prove-it-fires") as SocProject;
assert.ok(project, "module 37 project is registered");

const run = (actions: SocAction[], from: SocState = project.initial()) => actions.reduce((state, action) => applyAction(project, state, action), from);
const done = (state: SocState) => project.tasks.map((task) => task.check(state, project.scenario));
const search = (query: string): SocAction => ({ type: "search.run", query });
const set = (field: "ip" | "failures" | "control" | "zero", value: string): SocAction => ({ type: "finding.set", field, value });

const PS = "source=windows_security event_id=4688 process=*\\powershell.exe";
const PS_ENC = `${PS} command_line=*-enc*`;
const PS_FINAL = `${PS_ENC} parent!=*ManageAgent.exe`;
const PWSH = "source=windows_security event_id=4688 process=*\\pwsh.exe command_line=*/enc*";
const DRAFT = "source=windows_security event_id=4688 process=*powershell* command_line=*enc*";

const actions: SocAction[] = [
  search(DRAFT),
  set("failures", "6"),
  search(PS_ENC),
  search(PWSH),
  search(PS_FINAL),
  set("zero", "3"),
  set("ip", "20"),
  set("control", "pr"),
];

test("a learner completing the project passes every task and can submit", () => {
  const state = run(actions);
  assert.deepEqual(done(state), [true, true, true, true, true, true, true]);
  assert.equal(run([{ type: "ticket.submit", at: "2026-12-22T00:00:00Z" }], state).completedAt, "2026-12-22T00:00:00Z");
  assert.equal(run([{ type: "ticket.submit", at: "x" }], run(actions.slice(0, -1))).completedAt, null);
});

test("a fresh ticket has nothing done and opens on the SIEM", () => {
  assert.deepEqual(done(project.initial()), [false, false, false, false, false, false, false]);
  assert.equal(project.initial().tab, "siem");
});

test("mistake: 'contains powershell' still catches the look-alike in Downloads", () => {
  const state = run([search("source=windows_security event_id=4688 process=*powershell* command_line=*-enc*")]);
  assert.equal(done(state)[0], false);
});

test("mistake: matching 'enc' anywhere in the command line catches the backup script", () => {
  const state = run([search(`${PS} command_line=*enc*`), search("source=windows_security event_id=4688 process=*\\pwsh.exe command_line=*enc*")]);
  assert.equal(done(state)[0], false);
  assert.equal(done(state)[1], true, "pwsh alone has no look-alike with enc in this search");
});

test("mistake: the PowerShell search alone misses pwsh and the slash style", () => {
  assert.equal(done(run([search(PS_ENC)]))[1], false);
});

test("mistake: no exclusion keeps the deployment tool in the alerts", () => {
  assert.equal(done(run([search(PS_ENC)]))[2], false);
  assert.equal(done(run([search(`${PS_ENC} user!=svc.deploy`)]))[2], false, "excluding by user is not the parent program");
});

test("mistake: excluding too much hides the real attack", () => {
  assert.equal(done(run([search(`${PS_ENC} parent!=*.exe`)]))[2], false);
});

test("mistake: wrong counts and the wrong shipping route are not accepted", () => {
  assert.equal(done(run([search(DRAFT), set("failures", "5")]))[3], false);
  assert.equal(done(run([set("failures", "6")]))[3], false, "no search run");
  assert.equal(done(run([search(PS_ENC), search(PWSH), search(PS_FINAL), set("zero", "4")]))[4], false);
  assert.equal(done(run([set("zero", "3")]))[4], false);
  assert.equal(done(run([set("ip", "80")]))[5], false);
  assert.equal(done(run([set("ip", "5")]))[5], false);
  for (const choice of ["console", "prod", "off", ""]) assert.equal(done(run([set("control", choice)]))[6], false);
});

test("a percent sign on the precision is accepted", () => {
  assert.equal(done(run([set("ip", "20%")]))[5], true);
});

test("state survives a reload", () => {
  const state = run(actions);
  const store = createMemoryStore();
  store.save(project.slug, state);
  assert.deepEqual(store.load(project.slug), JSON.parse(JSON.stringify(state)));
  assert.deepEqual(done(store.load(project.slug)!), [true, true, true, true, true, true, true]);
});

test("start over returns to the beginning", () => {
  assert.deepEqual(run([...actions, { type: "reset" }]), project.initial());
});

console.log(`sigma project: ${passed} tests passed`);
