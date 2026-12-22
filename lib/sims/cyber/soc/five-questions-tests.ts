import assert from "node:assert/strict";
import { applyAction } from "./engine";
import { createMemoryStore } from "./persistence";
import { runQuery } from "./query";
import { findSocProject } from "../projects";
import { SPIKE_HOUR, TOP_DENIED_IP, TOP_DEPARTMENT, TOP_USER } from "./scenarios/five-questions";
import type { SocAction, SocProject, SocState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL five questions project: ${name}`);
    throw error;
  }
}

const project = findSocProject("cybersecurity", "monitoring-and-detection", "query-languages-in-depth-kql-and-spl", "answer-five-questions-from-the-logs") as SocProject;
assert.ok(project, "module 35 project is registered");

const run = (actions: SocAction[], from: SocState = project.initial()) => actions.reduce((state, action) => applyAction(project, state, action), from);
const done = (state: SocState) => project.tasks.map((task) => task.check(state, project.scenario));
const search = (query: string): SocAction => ({ type: "search.run", query });
const set = (field: "ip" | "account" | "failures" | "control" | "zero", value: string): SocAction => ({ type: "finding.set", field, value });
const table = (query: string) => {
  const result = runQuery(project.scenario, query);
  assert.ok(result.ok && result.kind === "table", `${query}: ${result.ok ? "" : result.error}`);
  return result.ok && result.kind === "table" ? Object.fromEntries(result.rows.map((row) => [row[0], Number(row[1])])) : {};
};

const actions: SocAction[] = [
  search("source=windows_security event_id=4625 | stats count by user | sort -count"),
  set("account", TOP_USER),
  search("source=windows_security event_id=4624 | lookup hr_users user | stats count by department | sort -count"),
  set("zero", TOP_DEPARTMENT),
  search("source=firewall action=deny dst_port=3389 | stats count by src_ip | sort -count"),
  set("ip", TOP_DENIED_IP),
  search("source=proxy day=today | stats count by hour | sort -count | head 3"),
  search("source=proxy day=lastweek | stats count by hour | sort -count | head 3"),
  set("failures", SPIKE_HOUR),
  set("control", "case"),
];

test("the logs give one clear answer to each question, and the shortcuts give a different one", () => {
  const failed = table("source=windows_security event_id=4625 | stats count by user");
  assert.equal(Object.entries(failed).sort((a, b) => b[1] - a[1])[0][0], TOP_USER);
  const sales = table("source=windows_security event_id=4624 | lookup hr_users user | stats count by department");
  assert.equal(Object.entries(sales).filter(([name]) => name !== "(none)").sort((a, b) => b[1] - a[1])[0][0], TOP_DEPARTMENT);
  assert.equal(Object.entries(sales).sort((a, b) => b[1] - a[1])[0][0], "(none)", "the service accounts out-count every department, so the learner must read past them");
  assert.ok(sales["(none)"] > 0, "service accounts are not in the table");
  assert.ok(Object.entries(sales).filter(([name]) => name !== "(none)").every(([name, n]) => name === TOP_DEPARTMENT || n < sales[TOP_DEPARTMENT]));
  const rdp = table("source=firewall action=deny dst_port=3389 | stats count by src_ip");
  assert.equal(Object.entries(rdp).sort((a, b) => b[1] - a[1])[0][0], TOP_DENIED_IP);
  const allDenies = table("source=firewall action=deny | stats count by src_ip");
  assert.notEqual(Object.entries(allDenies).sort((a, b) => b[1] - a[1])[0][0], TOP_DENIED_IP, "without the port filter another address is busiest");
  const today = table("source=proxy day=today | stats count by hour");
  const lastWeek = table("source=proxy day=lastweek | stats count by hour");
  assert.equal(Object.entries(today).sort((a, b) => b[1] - a[1])[0][0], SPIKE_HOUR);
  assert.ok(today[SPIKE_HOUR] > 2 * Math.max(...Object.values(lastWeek)), "the spike is far above last week's busiest hour");
});

test("lookup errors explain what to type", () => {
  const unknown = runQuery(project.scenario, "source=windows_security | lookup nothing user");
  assert.ok(!unknown.ok && /Tables: hr_users/.test(unknown.error));
  const missing = runQuery(project.scenario, "source=windows_security | lookup hr_users");
  assert.ok(!missing.ok && /Use: lookup/.test(missing.error));
  const after = runQuery(project.scenario, "source=windows_security | stats count by user | lookup hr_users user");
  assert.ok(!after.ok);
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

test("mistake: answering without searching, or searching for the wrong thing, does not count", () => {
  assert.equal(done(run([set("account", TOP_USER)]))[0], false);
  assert.equal(done(run([search("source=windows_security event_id=4624 | stats count by user | sort -count"), set("account", TOP_USER)]))[0], false, "successful logons are not failed ones");
  assert.equal(done(run([search("source=windows_security event_id=4625 | stats count by user | sort -count"), set("account", "svc.backup")]))[0], false);
});

test("mistake: counting without the lookup, or with it but reading the wrong row", () => {
  assert.equal(done(run([search("source=windows_security event_id=4624 | stats count by user"), set("zero", TOP_DEPARTMENT)]))[1], false);
  assert.equal(done(run([search("source=windows_security event_id=4624 | lookup hr_users user | stats count by department"), set("zero", "Finance")]))[1], false);
  assert.equal(done(run([search("source=windows_security event_id=4624 | lookup hr_users user | stats count by department"), set("zero", "(none)")]))[1], false, "service accounts are not a department");
});

test("mistake: forgetting the port filter gives the wrong address", () => {
  assert.equal(done(run([search("source=firewall action=deny | stats count by src_ip | sort -count"), set("ip", "198.51.100.7")]))[2], false);
  assert.equal(done(run([search("source=firewall action=deny dst_port=3389 | stats count by src_ip"), set("ip", "198.51.100.7")]))[2], false);
});

test("mistake: with no baseline from last week, or a wrong hour, today's traffic is not shown to be higher", () => {
  const todayOnly = run([search("source=proxy day=today | stats count by hour | sort -count"), set("failures", SPIKE_HOUR)]);
  assert.equal(done(todayOnly)[3], false);
  const wrongHour = run([search("source=proxy day=today | stats count by hour"), search("source=proxy day=lastweek | stats count by hour"), set("failures", "09")]);
  assert.equal(done(wrongHour)[3], false);
});

test("mistake: the wrong explanation of the empty query is not accepted", () => {
  for (const choice of ["none", "leftanti", "range", ""]) assert.equal(done(run([set("control", choice)]))[4], false);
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

console.log(`five questions project: ${passed} tests passed`);
