import assert from "node:assert/strict";
import { applyAction } from "./engine";
import { createMemoryStore } from "./persistence";
import { runQuery } from "./query";
import { findSocProject } from "../projects";
import { ATTACKER_FAILURES, ATTACKER_IP, COMPROMISED_ACCOUNT } from "./scenarios/failed-logons";
import type { SocAction, SocProject, SocState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL failed logons project: ${name}`);
    throw error;
  }
}

const project = findSocProject("cybersecurity", "monitoring-and-detection", "windows-security-logs", "investigate-failed-logons") as SocProject;
assert.ok(project, "module 31 project is registered");

const run = (actions: SocAction[], from: SocState = project.initial()) => actions.reduce((state, action) => applyAction(project, state, action), from);
const done = (state: SocState) => project.tasks.map((task) => task.check(state, project.scenario));
const search = (query: string): SocAction => ({ type: "search.run", query });
const set = (field: "ip" | "account" | "failures" | "control" | "zero", value: string): SocAction => ({ type: "finding.set", field, value });

const actions: SocAction[] = [
  search("source=windows_security event_id=4625 | stats count by src_ip | sort -count"),
  set("ip", ATTACKER_IP),
  search(`source=windows_security event_id=4625 src_ip=${ATTACKER_IP}`),
  set("failures", String(ATTACKER_FAILURES)),
  search(`source=windows_security event_id=4624 src_ip=${ATTACKER_IP}`),
  set("account", COMPROMISED_ACCOUNT),
  search(`source=windows_security event_id=4624 src_ip=${ATTACKER_IP} logon_type=10`),
  set("zero", "10"),
  set("control", "contain"),
];

test("the log gives one clear answer to each question", () => {
  const by = runQuery(project.scenario, "source=windows_security event_id=4625 | stats count by src_ip | sort -count");
  assert.ok(by.ok && by.kind === "table" && by.rows[0][0] === ATTACKER_IP);
  assert.equal(ATTACKER_FAILURES, 12);
  const success = runQuery(project.scenario, `source=windows_security event_id=4624 src_ip=${ATTACKER_IP}`);
  assert.ok(success.ok && success.kind === "events" && success.matched === 2 && success.events.every((e) => e.fields.user === COMPROMISED_ACCOUNT));
  const rdp = runQuery(project.scenario, `source=windows_security event_id=4624 src_ip=${ATTACKER_IP} logon_type=10`);
  assert.ok(rdp.ok && rdp.matched === 1);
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
  assert.deepEqual(done(run([set("ip", ATTACKER_IP), set("failures", "12"), set("account", COMPROMISED_ACCOUNT), set("zero", "10")])).slice(0, 4), [false, false, false, false]);
});

test("mistake: counting successes, or naming an inside address, is wrong", () => {
  assert.equal(done(run([search("source=windows_security event_id=4624 | stats count by src_ip | sort -count"), set("ip", ATTACKER_IP)]))[0], false);
  assert.equal(done(run([search("source=windows_security event_id=4625 | stats count by src_ip"), set("ip", "10.20.60.14")]))[0], false);
});

test("mistake: counting all failures, or a wrong total, is wrong", () => {
  assert.equal(done(run([search("source=windows_security event_id=4625"), set("failures", "12")]))[1], false, "the search is not limited to the address");
  assert.equal(done(run([search(`source=windows_security event_id=4625 src_ip=${ATTACKER_IP}`), set("failures", "9")]))[1], false);
});

test("mistake: the wrong account, or the network logon type, is wrong", () => {
  assert.equal(done(run([search(`source=windows_security event_id=4624 src_ip=${ATTACKER_IP}`), set("account", "m.rossi")]))[2], false, "m.rossi was only guessed at");
  assert.equal(done(run([search(`source=windows_security event_id=4624 src_ip=${ATTACKER_IP}`), set("zero", "3")]))[3], false);
});

test("mistake: the wrong response is not accepted", () => {
  for (const choice of ["ignore", "clear", "lockout", ""]) assert.equal(done(run([set("control", choice)]))[4], false);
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

console.log(`failed logons project: ${passed} tests passed`);
