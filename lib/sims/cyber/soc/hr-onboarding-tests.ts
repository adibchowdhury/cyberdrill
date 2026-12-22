import assert from "node:assert/strict";
import { applyAction } from "./engine";
import { createMemoryStore } from "./persistence";
import { runQuery } from "./query";
import { findSocProject } from "../projects";
import { BULK_EXPORT_USER, TOP_FAILED_USER, UNPARSED } from "./scenarios/hr-onboarding";
import type { SocAction, SocProject, SocState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL log source onboarding project: ${name}`);
    throw error;
  }
}

const project = findSocProject("cybersecurity", "monitoring-and-detection", "siem-fundamentals", "onboard-a-log-source-to-the-siem") as SocProject;
assert.ok(project, "module 34 project is registered");

const run = (actions: SocAction[], from: SocState = project.initial()) => actions.reduce((state, action) => applyAction(project, state, action), from);
const done = (state: SocState) => project.tasks.map((task) => task.check(state, project.scenario));
const search = (query: string): SocAction => ({ type: "search.run", query });
const set = (field: "ip" | "account" | "failures" | "control" | "zero", value: string): SocAction => ({ type: "finding.set", field, value });
const table = (query: string) => {
  const result = runQuery(project.scenario, query);
  assert.ok(result.ok && result.kind === "table", query);
  return result.ok && result.kind === "table" ? Object.fromEntries(result.rows.map((row) => [row[0], Number(row[1])])) : {};
};

const actions: SocAction[] = [
  search("source=hr_app"),
  search("source=hr_app | stats count by outcome"),
  set("failures", String(UNPARSED)),
  search("source=hr_app action=logon outcome=failure | stats count by user | sort -count"),
  set("account", TOP_FAILED_USER),
  search("source=hr_app action=export | stats count by user | sort -count"),
  set("zero", BULK_EXPORT_USER),
  set("control", "agent"),
];

test("the new source has one clear answer to each question", () => {
  const outcome = table("source=hr_app | stats count by outcome");
  assert.equal(outcome["(none)"], UNPARSED);
  assert.ok(outcome.success > 0 && outcome.failure > 0);
  const failed = Object.entries(table("source=hr_app action=logon outcome=failure | stats count by user")).sort((a, b) => b[1] - a[1]);
  assert.equal(failed[0][0], TOP_FAILED_USER);
  const exports = Object.entries(table("source=hr_app action=export | stats count by user")).sort((a, b) => b[1] - a[1]);
  assert.equal(exports[0][0], BULK_EXPORT_USER);
  assert.ok(exports[0][1] > exports[1][1]);
});

test("the unparsed events still show their raw line, so the cause can be read", () => {
  const raw = runQuery(project.scenario, "source=hr_app result");
  assert.ok(raw.ok && raw.kind === "events" && raw.matched === UNPARSED);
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
  assert.deepEqual(done(run([set("failures", String(UNPARSED)), set("account", TOP_FAILED_USER), set("zero", BULK_EXPORT_USER)])), [false, false, false, false, false]);
});

test("mistake: trusting the feed without checking the parsing", () => {
  assert.equal(done(run([search("source=hr_app"), set("failures", "0")]))[1], false);
  assert.equal(done(run([search("source=hr_app | stats count by user"), set("failures", String(UNPARSED))]))[1], false);
});

test("mistake: a panel that counts every action or the wrong user is not the failed-logon panel", () => {
  assert.equal(done(run([search("source=hr_app | stats count by user | sort -count"), set("account", TOP_FAILED_USER)]))[2], false);
  assert.equal(done(run([search("source=hr_app action=logon outcome=failure | stats count by user"), set("account", "mia.chen")]))[2], false);
  assert.equal(done(run([search("source=hr_app action=export | stats count by user"), set("zero", "priya.nair")]))[3], false);
});

test("mistake: an unsafe collection method is not accepted", () => {
  for (const choice of ["email", "share", "plain", ""]) assert.equal(done(run([set("control", choice)]))[4], false);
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

console.log(`log source onboarding project: ${passed} tests passed`);
